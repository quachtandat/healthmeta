import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../../services/apiClient';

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

function createUuidV4() {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) throw new Error('Secure random UUID generation is unavailable on this device.');
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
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

/**
 * Persist an idempotency key per exact write payload. If a request times out,
 * the same payload reuses the same key on the next attempt, including after restart.
 */
async function writeWithIdempotency<T>(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<T> {
  const fingerprint = hashKey(`${method}:${path}:${JSON.stringify(body)}`);
  const storageKey = `HM_IDEMPOTENCY_${fingerprint}`;
  let idempotencyKey = await SecureStore.getItemAsync(storageKey);
  if (!idempotencyKey) {
    idempotencyKey = createUuidV4();
    await SecureStore.setItemAsync(storageKey, idempotencyKey);
  }

  try {
    const result = await apiClient.request<T>(path, {
      method,
      body,
      requiresAuth: true,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    await SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
    return result;
  } catch (error) {
    const status = error && typeof error === 'object' && 'httpStatus' in error
      ? Number((error as { httpStatus?: number }).httpStatus)
      : undefined;
    // Keep the key for network/timeout/5xx outcomes because the server may
    // already have committed the operation. A definitive 4xx can be retried
    // with a corrected payload and therefore a new fingerprint.
    if (status && status >= 400 && status < 500 && status !== 429) {
      await SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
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
export function clearPendingWriteKeys() {
  // Idempotency keys are intentionally retained until the matching write succeeds
  // or the backend returns a definitive client error.
}

export class PendingOperationQueuedError extends Error {
  readonly code = 'PENDING_SYNC';
  constructor() { super('Không thể kết nối máy chủ để đồng bộ lịch thuốc.'); }
}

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

  async create(profileId: string, input: SaveScheduleInput): Promise<MedicationOperationResult> {
    return writeWithIdempotency<MedicationOperationResult>(profilePath(profileId), 'POST', input);
  },

  async update(profileId: string, scheduleId: string, version: number, input: SaveScheduleInput): Promise<MedicationOperationResult> {
    const body = { expected_version: version, ...input };
    return writeWithIdempotency<MedicationOperationResult>(
      `${profilePath(profileId)}/${encodeURIComponent(scheduleId)}`,
      'PATCH',
      body,
    );
  },

  async stop(profileId: string, scheduleId: string, version: number): Promise<MedicationOperationResult> {
    const body = { expected_version: version };
    return writeWithIdempotency<MedicationOperationResult>(
      `${profilePath(profileId)}/${encodeURIComponent(scheduleId)}/stop`,
      'POST',
      body,
    );
  },
};
