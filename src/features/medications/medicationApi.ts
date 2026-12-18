import { deleteStoredValue, readStoredValue, writeStoredValue } from '../../utils/secureStorage';
import * as Crypto from 'expo-crypto';
import { ApiClientError, apiClient } from '../../services/apiClient';
import { enqueuePendingOperation } from './pendingOperations';

export type Recurrence = {
  type: 'DAILY' | 'WEEKDAYS' | 'ONE_TIME';
  local_times: string[];
  start_date: string;
  end_date?: string;
  days_of_week?: number[];
};
export type MedicationSchedule = {
  schedule_id: string;
  profile_id: string;
  status: 'ACTIVE' | 'STOPPED';
  version: number;
  medication_name: string;
  instructions?: string;
  recurrence: Recurrence;
  timezone: string;
  created_at?: string;
  updated_at?: string;
  effective_at?: string;
  effective_period?: { start_date: string; end_date?: string };
  reminder_status?: { enabled: boolean; updated_at?: string };
};
export type ScheduleList = {
  items: MedicationSchedule[];
  pagination: { page: number; limit: number; total_items: number; total_pages: number; has_more: boolean };
};
export type SaveScheduleInput = {
  medication_name: string;
  instructions?: string;
  recurrence: Recurrence;
  timezone?: string;
};
export type MedicationOperationResult = {
  operation_id: string;
  operation_status: 'SUCCEEDED' | 'PENDING' | 'FAILED';
  profile_id: string;
  schedule_id: string;
  version: number;
  status: 'ACTIVE' | 'STOPPED';
  effective_at?: string;
  occurrences_count?: number;
  reminder_status?: { enabled: boolean; updated_at?: string };
};

function createUuidV4(): string {
  return Crypto.randomUUID();
}

function hashKey(value: string) {
  // Four independent 32-bit FNV-1a lanes reduce accidental key collisions
  // when persisting idempotency keys for different write payloads.
  const seeds = [2166136261, 2246822519, 3266489917, 668265263];
  return seeds.map((seed) => {
    let hash = seed;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }).join('');
}

export class PendingOperationQueuedError extends Error {
  readonly code = 'PENDING_SYNC';
  constructor() {
    super('Thao tác đã được lưu an toàn trên thiết bị và đang chờ đồng bộ.');
    this.name = 'PendingOperationQueuedError';
  }
}

function isRetryableWriteFailure(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) return false;
  return error.code === 'NETWORK_ERROR'
    || error.code === 'TIMEOUT_ERROR'
    || (typeof error.httpStatus === 'number' && error.httpStatus >= 500);
}

/**
 * Persists an idempotency key per exact write payload. Transient failures are
 * stored in the account-scoped queue and replayed with the same key.
 */
async function writeWithIdempotency<T>(
  accountId: string,
  path: string,
  method: 'POST' | 'PATCH',
  body: unknown,
): Promise<T> {
  const normalizedAccountId = accountId.trim();
  if (!normalizedAccountId) {
    throw new Error('Thiếu Account ID. Không thể lưu thao tác chờ đồng bộ cho tài khoản.');
  }
  const fingerprint = hashKey(`${normalizedAccountId}:${method}:${path}:${JSON.stringify(body)}`);
  const storageKey = `HM_IDEMPOTENCY_${fingerprint}`;
  let idempotencyKey = await readStoredValue(storageKey);
  if (!idempotencyKey) {
    idempotencyKey = createUuidV4();
    await writeStoredValue(storageKey, idempotencyKey);
  }

  try {
    const result = await apiClient.request<T>(path, {
      method,
      body,
      requiresAuth: true,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    await deleteStoredValue(storageKey).catch(() => undefined);
    return result;
  } catch (error) {
    if (isRetryableWriteFailure(error) && normalizedAccountId) {
      try {
        await enqueuePendingOperation({
          id: idempotencyKey,
          accountId: normalizedAccountId,
          path,
          method,
          body,
          createdAt: new Date().toISOString(),
          state: 'pending',
          idempotencyStorageKey: storageKey,
        });
      } catch {
        // Do not report a queued operation unless the queue was persisted.
        throw error;
      }
      throw new PendingOperationQueuedError();
    }

    const status = error && typeof error === 'object' && 'httpStatus' in error
      ? Number((error as { httpStatus?: number }).httpStatus)
      : undefined;
    // Keep the key for ambiguous network/timeout/5xx outcomes. A definitive
    // client error can be corrected and submitted with a new idempotency key.
    if (status && status >= 400 && status < 500 && status !== 429) {
      await deleteStoredValue(storageKey).catch(() => undefined);
    }
    throw error;
  }
}

function profilePath(profileId: string) {
  const normalizedProfileId = profileId.trim();
  if (!normalizedProfileId) {
    throw new Error('Thiếu Profile ID. Không thể gọi API lịch thuốc khi chưa xác định hồ sơ.');
  }
  return `/profiles/${encodeURIComponent(normalizedProfileId)}/medication-schedules`;
}

export const isMedicationMockModeActive = () => false;

export const medicationApi = {
  async list(profileId: string, status?: 'ACTIVE' | 'STOPPED', page = 1, limit = 20): Promise<ScheduleList> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) query.set('status', status);
    return apiClient.request<ScheduleList>(`${profilePath(profileId)}?${query.toString()}`, { requiresAuth: true });
  },

  async detail(profileId: string, scheduleId: string): Promise<MedicationSchedule> {
    return apiClient.request<MedicationSchedule>(
      `${profilePath(profileId)}/${encodeURIComponent(scheduleId)}`,
      { requiresAuth: true },
    );
  },

  async create(accountId: string, profileId: string, input: SaveScheduleInput): Promise<MedicationOperationResult> {
    return writeWithIdempotency(accountId, profilePath(profileId), 'POST', input);
  },

  async update(accountId: string, profileId: string, scheduleId: string, version: number, input: SaveScheduleInput): Promise<MedicationOperationResult> {
    const body = { expected_version: version, ...input };
    return writeWithIdempotency(
      accountId,
      `${profilePath(profileId)}/${encodeURIComponent(scheduleId)}`,
      'PATCH',
      body,
    );
  },

  async stop(accountId: string, profileId: string, scheduleId: string, version: number): Promise<MedicationOperationResult> {
    const body = { expected_version: version };
    return writeWithIdempotency(
      accountId,
      `${profilePath(profileId)}/${encodeURIComponent(scheduleId)}/stop`,
      'POST',
      body,
    );
  },
};
