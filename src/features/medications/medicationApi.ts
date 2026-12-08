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

// The mentor prototype uses local fixture data; this frontend flow does not call a Backend API.
export const isMedicationMockModeActive = () => true;
export function clearPendingWriteKeys() {}

export class PendingOperationQueuedError extends Error {
  readonly code = 'PENDING_SYNC';
  constructor() { super('Đã lưu thao tác mẫu trên thiết bị.'); }
}

export const medicationApi = {
  async list(profileId: string, status?: 'ACTIVE' | 'STOPPED') {
    return listMockMedicationSchedules(profileId, status);
  },
  async detail(profileId: string, scheduleId: string) {
    return getMockMedicationSchedule(profileId, scheduleId);
  },
  async create(profileId: string, input: SaveScheduleInput) {
    return createMockMedicationSchedule(profileId, input);
  },
  async update(profileId: string, scheduleId: string, version: number, input: SaveScheduleInput) {
    return updateMockMedicationSchedule(profileId, scheduleId, version, input);
  },
  async stop(profileId: string, scheduleId: string, version: number) {
    return stopMockMedicationSchedule(profileId, scheduleId, version);
  },
};
