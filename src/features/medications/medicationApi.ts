import { apiClient, ApiClientError } from '../../services/apiClient';
import { enqueuePendingOperation, hasPendingOperation, resolvePendingOperation, setOperationResolvedHandler } from './pendingOperations';

export type Recurrence = { type: 'DAILY' | 'WEEKDAYS' | 'ONE_TIME'; local_times: string[]; start_date: string; end_date?: string; days_of_week?: number[] };
export type MedicationSchedule = { schedule_id: string; profile_id: string; status: 'ACTIVE' | 'STOPPED'; version: number; medication_name: string; instructions?: string; recurrence: Recurrence; timezone: string; created_at?: string; updated_at?: string };
export type ScheduleList = { items: MedicationSchedule[]; pagination: { page: number; limit: number; total_items: number; total_pages: number; has_more: boolean } };
export type SaveScheduleInput = { medication_name: string; instructions?: string; recurrence: Recurrence; timezone: string };

const base = (profileId: string) => `/profiles/${encodeURIComponent(profileId)}/medication-schedules`;
const pendingKeys = new Map<string, string>();
export function clearPendingWriteKeys() { pendingKeys.clear(); }
setOperationResolvedHandler((id) => {
  for (const [operationKey, key] of pendingKeys) if (key === id) pendingKeys.delete(operationKey);
});
const createIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
};
export class PendingOperationQueuedError extends Error {
  readonly code = 'PENDING_SYNC';
  constructor() { super('Đã lưu thao tác an toàn trên thiết bị và đang chờ đồng bộ.'); }
}

async function write<T>(accountId: string, key: string, path: string, method: 'POST' | 'PATCH', body: unknown): Promise<T> {
  if (await hasPendingOperation(accountId, path, method, body)) throw new PendingOperationQueuedError();
  const idempotencyKey = pendingKeys.get(key) ?? createIdempotencyKey();
  pendingKeys.set(key, idempotencyKey);
  try {
    const result = await apiClient.request<T>(path, { method, requiresAuth: true, headers: { 'Idempotency-Key': idempotencyKey }, body });
    pendingKeys.delete(key);
    await resolvePendingOperation(idempotencyKey);
    return result;
  } catch (error) {
    if (error instanceof ApiClientError && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT_ERROR')) {
      await enqueuePendingOperation({ id: idempotencyKey, accountId, path, method, body, createdAt: new Date().toISOString(), state: 'pending' });
      throw new PendingOperationQueuedError();
    }
    throw error;
  }
}

export const medicationApi = {
  list: (profileId: string, status?: 'ACTIVE' | 'STOPPED') => apiClient.request<ScheduleList>(`${base(profileId)}?page=1&limit=100${status ? `&status=${status}` : ''}`, { requiresAuth: true }),
  detail: (profileId: string, scheduleId: string) => apiClient.request<MedicationSchedule>(`${base(profileId)}/${encodeURIComponent(scheduleId)}`, { requiresAuth: true }),
  create: (profileId: string, input: SaveScheduleInput) => write<{ schedule_id: string; version: number; status: string }>(profileId, `create:${profileId}:${JSON.stringify(input)}`, base(profileId), 'POST', input),
  update: (profileId: string, scheduleId: string, version: number, input: SaveScheduleInput) => write<{ schedule_id: string; version: number; status: string }>(profileId, `update:${profileId}:${scheduleId}:${version}:${JSON.stringify(input)}`, `${base(profileId)}/${encodeURIComponent(scheduleId)}`, 'PATCH', { expected_version: version, ...input }),
  stop: (profileId: string, scheduleId: string, version: number) => write<{ schedule_id: string; version: number; status: string }>(profileId, `stop:${profileId}:${scheduleId}:${version}`, `${base(profileId)}/${encodeURIComponent(scheduleId)}/stop`, 'POST', { expected_version: version }),
};
