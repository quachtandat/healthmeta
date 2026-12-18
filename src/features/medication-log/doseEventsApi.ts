import * as Crypto from 'expo-crypto';
import { deleteStoredValue, readStoredValue, writeStoredValue } from '../../utils/secureStorage';
import { ApiClientError, apiClient } from '../../services/apiClient';

export type DoseAction = 'CONFIRM_TAKEN' | 'SKIP' | 'AMEND' | 'UNCONFIRM';
export type DoseEvent = {
  event_id: string;
  occurrence_id: string;
  operation_id: string;
  actor_account_id: string;
  type: DoseAction;
  reported_taken_at?: string | null;
  recorded_at: string;
  target_event_id?: string | null;
  note?: string | null;
};
export type DoseOccurrence = {
  occurrence_id: string;
  schedule_id: string;
  schedule_version: number;
  medication_name: string;
  instructions?: string | null;
  scheduled_at: string;
  timezone: string;
  status: string;
  report_status: 'UNCONFIRMED' | 'CONFIRMED' | 'SKIPPED' | string;
  version: number;
  allowed_actions: DoseAction[];
};
export type DoseOccurrenceDetail = DoseOccurrence & {
  profile_id: string;
  current_event: DoseEvent | null;
  events: DoseEvent[];
};
export type TodayResponse = {
  profile_id: string;
  date: string;
  timezone: string;
  summary: { total: number; confirmed: number; unconfirmed: number; skipped: number };
  items: DoseOccurrence[];
};
export type DoseHistoryResponse = {
  profile_id: string;
  from: string;
  to: string;
  timezone: string;
  items: DoseEvent[];
  pagination: { limit: number; next_cursor: string | null; has_more: boolean };
};
export type RecordDoseEventInput = {
  type: DoseAction;
  expected_version: number;
  reported_taken_at?: string;
  target_event_id?: string;
  note?: string;
};
export type OperationLookup = {
  operation_id: string;
  operation_status: 'SUCCEEDED' | 'PENDING' | 'FAILED';
  resource_scope: 'MEDICATION' | 'HEALTH' | 'REPORT';
  command_type: string;
  result?: Record<string, unknown>;
  created_at: string;
};

function profilePath(profileId: string) {
  const id = profileId.trim();
  if (!id) throw new Error('Thiếu Profile ID để tải dữ liệu lần dùng thuốc.');
  return `/profiles/${encodeURIComponent(id)}`;
}

function fingerprint(value: string) {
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

function isAmbiguousFailure(error: unknown) {
  return error instanceof ApiClientError && (
    error.code === 'NETWORK_ERROR'
    || error.code === 'TIMEOUT_ERROR'
    || (typeof error.httpStatus === 'number' && error.httpStatus >= 500)
  );
}

async function postDoseEvent<T>(profileId: string, occurrenceId: string, input: RecordDoseEventInput): Promise<T> {
  const path = `${profilePath(profileId)}/dose-occurrences/${encodeURIComponent(occurrenceId)}/events`;
  const storageKey = `HM_DOSE_EVENT_KEY_${fingerprint(`${profileId}:${occurrenceId}:${JSON.stringify(input)}`)}`;
  let key = await readStoredValue(storageKey);
  if (!key) {
    key = Crypto.randomUUID();
    await writeStoredValue(storageKey, key);
  }
  try {
    const result = await apiClient.request<T>(path, {
      method: 'POST',
      body: input,
      requiresAuth: true,
      headers: { 'Idempotency-Key': key },
    });
    await deleteStoredValue(storageKey).catch(() => undefined);
    return result;
  } catch (error) {
    if (!isAmbiguousFailure(error)) {
      await deleteStoredValue(storageKey).catch(() => undefined);
    }
    throw error;
  }
}

export const doseEventsApi = {
  today(profileId: string, date?: string) {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiClient.request<TodayResponse>(`${profilePath(profileId)}/today${query}`, { requiresAuth: true });
  },

  detail(profileId: string, occurrenceId: string) {
    if (!occurrenceId.trim()) throw new Error('Thiếu Occurrence ID.');
    return apiClient.request<DoseOccurrenceDetail>(
      `${profilePath(profileId)}/dose-occurrences/${encodeURIComponent(occurrenceId)}`,
      { requiresAuth: true },
    );
  },

  record(profileId: string, occurrenceId: string, input: RecordDoseEventInput) {
    if (input.expected_version < 1) throw new Error('Phiên bản lần dùng thuốc không hợp lệ.');
    if ((input.type === 'AMEND' || input.type === 'UNCONFIRM') && !input.target_event_id) {
      throw new Error('Thiếu sự kiện gốc cần hiệu chỉnh.');
    }
    if (input.type === 'AMEND' && !input.reported_taken_at) {
      throw new Error('AMEND bắt buộc có thời điểm uống thực tế.');
    }
    return postDoseEvent<{ operation_id: string; operation_status: string; profile_id: string; occurrence_id: string; event_id: string; occurrence_version: number; report_status: string }>(
      profileId, occurrenceId, input,
    );
  },

  history(profileId: string, options: { from?: string; to?: string; cursor?: string; limit?: number } = {}) {
    const query = new URLSearchParams();
    if (options.from) query.set('from', options.from);
    if (options.to) query.set('to', options.to);
    if (options.cursor) query.set('cursor', options.cursor);
    if (options.limit) query.set('limit', String(options.limit));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiClient.request<DoseHistoryResponse>(`${profilePath(profileId)}/dose-history${suffix}`, { requiresAuth: true });
  },

  operation(operationId: string) {
    if (!operationId.trim()) throw new Error('Thiếu Operation ID.');
    return apiClient.request<OperationLookup>(`/operations/${encodeURIComponent(operationId)}`, { requiresAuth: true });
  },
};
