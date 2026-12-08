import { apiClient, ApiClientError } from '../../services/apiClient';
import { enqueuePendingOperation, hasPendingOperation, resolvePendingOperation, setOperationResolvedHandler } from './pendingOperations';
import {
  createMockMedicationSchedule,
  getMockMedicationSchedule,
  listMockMedicationSchedules,
  stopMockMedicationSchedule,
  updateMockMedicationSchedule,
} from './medicationMockRepository';

export type Recurrence = { type: 'DAILY' | 'WEEKDAYS' | 'ONE_TIME'; local_times: string[]; start_date: string; end_date?: string; days_of_week?: number[] };
export type MedicationSchedule = { schedule_id: string; profile_id: string; status: 'ACTIVE' | 'STOPPED'; version: number; medication_name: string; instructions?: string; recurrence: Recurrence; timezone: string; created_at?: string; updated_at?: string };
export type ScheduleList = { items: MedicationSchedule[]; pagination: { page: number; limit: number; total_items: number; total_pages: number; has_more: boolean } };
export type SaveScheduleInput = { medication_name: string; instructions?: string; recurrence: Recurrence; timezone: string };

const base = (profileId: string) => `/profiles/${encodeURIComponent(profileId)}/medication-schedules`;
const pendingKeys = new Map<string, string>();
let mockModeActive = false;
export const isMedicationMockModeActive = () => mockModeActive;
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

function isSafeMockFallback(error: unknown) {
  return __DEV__ && error instanceof ApiClientError && error.code === 'AUTH_REQUIRED';
}

async function write<T>(accountId: string, key: string, path: string, method: 'POST' | 'PATCH', body: unknown): Promise<T> {
  if (await hasPendingOperation(accountId, path, method, body)) throw new PendingOperationQueuedError();
  const idempotencyKey = pendingKeys.get(key) ?? createIdempotencyKey();
  pendingKeys.set(key, idempotencyKey);
  try {
    const result = await apiClient.request<T>(path, { method, requiresAuth: true, headers: { 'Idempotency-Key': idempotencyKey }, body });
    pendingKeys.delete(key);
    await resolvePendingOperation(idempotencyKey);
    mockModeActive = false;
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
  async list(profileId: string, status?: 'ACTIVE' | 'STOPPED') {
    try {
      const result = await apiClient.request<ScheduleList>(`${base(profileId)}?page=1&limit=100${status ? `&status=${status}` : ''}`, { requiresAuth: true });
      mockModeActive = false;
      return result;
    } catch (error) {
      if (isSafeMockFallback(error)) {
        mockModeActive = true;
        return listMockMedicationSchedules(profileId, status);
      }
      throw error;
    }
  },
  async detail(profileId: string, scheduleId: string) {
    try {
      const result = await apiClient.request<MedicationSchedule>(`${base(profileId)}/${encodeURIComponent(scheduleId)}`, { requiresAuth: true });
      mockModeActive = false;
      return result;
    } catch (error) {
      if (isSafeMockFallback(error)) {
        mockModeActive = true;
        return getMockMedicationSchedule(profileId, scheduleId);
      }
      throw error;
    }
  },
  async create(profileId: string, input: SaveScheduleInput) {
    try {
      return await write<{ schedule_id: string; version: number; status: string }>(profileId, `create:${profileId}:${JSON.stringify(input)}`, base(profileId), 'POST', input);
    } catch (error) {
      if (isSafeMockFallback(error)) {
        mockModeActive = true;
        return createMockMedicationSchedule(profileId, input);
      }
      throw error;
    }
  },
  async update(profileId: string, scheduleId: string, version: number, input: SaveScheduleInput) {
    try {
      return await write<{ schedule_id: string; version: number; status: string }>(profileId, `update:${profileId}:${scheduleId}:${version}:${JSON.stringify(input)}`, `${base(profileId)}/${encodeURIComponent(scheduleId)}`, 'PATCH', { expected_version: version, ...input });
    } catch (error) {
      if (isSafeMockFallback(error)) {
        mockModeActive = true;
        return updateMockMedicationSchedule(profileId, scheduleId, version, input);
      }
      throw error;
    }
  },
  async stop(profileId: string, scheduleId: string, version: number) {
    try {
      return await write<{ schedule_id: string; version: number; status: string }>(profileId, `stop:${profileId}:${scheduleId}:${version}`, `${base(profileId)}/${encodeURIComponent(scheduleId)}/stop`, 'POST', { expected_version: version });
    } catch (error) {
      if (isSafeMockFallback(error)) {
        mockModeActive = true;
        return stopMockMedicationSchedule(profileId, scheduleId, version);
      }
      throw error;
    }
  },
};
