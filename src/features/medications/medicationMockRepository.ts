import type { MedicationSchedule, Recurrence, SaveScheduleInput, ScheduleList } from './medicationApi';

const records = new Map<string, MedicationSchedule[]>();
let nextId = 1;

function seed(profileId: string): MedicationSchedule[] {
  const existing = records.get(profileId);
  if (existing) return existing;
  const initial: MedicationSchedule[] = [{
    schedule_id: `mock-schedule-${profileId}`,
    profile_id: profileId,
    status: 'ACTIVE',
    version: 1,
    medication_name: 'Thuốc A',
    instructions: 'Theo hướng dẫn bạn đã nhập',
    recurrence: {
      type: 'DAILY',
      local_times: ['08:00'],
      start_date: '2026-10-27',
    },
    timezone: 'Asia/Ho_Chi_Minh',
    created_at: '2026-10-27T01:00:00.000Z',
    updated_at: '2026-10-27T01:00:00.000Z',
  }];
  records.set(profileId, initial);
  return initial;
}

function copy(item: MedicationSchedule): MedicationSchedule {
  return { ...item, recurrence: { ...item.recurrence, local_times: [...item.recurrence.local_times], days_of_week: item.recurrence.days_of_week ? [...item.recurrence.days_of_week] : undefined } };
}

export function listMockMedicationSchedules(profileId: string, status?: 'ACTIVE' | 'STOPPED'): ScheduleList {
  const items = seed(profileId).filter((item) => !status || item.status === status).map(copy);
  return { items, pagination: { page: 1, limit: 100, total_items: items.length, total_pages: items.length ? 1 : 0, has_more: false } };
}

export function getMockMedicationSchedule(profileId: string, scheduleId: string): MedicationSchedule {
  const item = seed(profileId).find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  return copy(item);
}

export function createMockMedicationSchedule(profileId: string, input: SaveScheduleInput) {
  const item: MedicationSchedule = {
    schedule_id: `mock-schedule-${profileId}-${nextId++}`,
    profile_id: profileId,
    status: 'ACTIVE',
    version: 1,
    medication_name: input.medication_name,
    instructions: input.instructions,
    recurrence: { ...input.recurrence, local_times: [...input.recurrence.local_times] },
    timezone: input.timezone,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  seed(profileId).push(item);
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}

export function updateMockMedicationSchedule(profileId: string, scheduleId: string, version: number, input: SaveScheduleInput) {
  const item = seed(profileId).find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  if (item.version !== version) throw Object.assign(new Error('Lịch đã thay đổi. Vui lòng tải lại trước khi lưu.'), { code: 'VERSION_CONFLICT' });
  item.medication_name = input.medication_name;
  item.instructions = input.instructions;
  item.recurrence = { ...input.recurrence, local_times: [...input.recurrence.local_times] };
  item.timezone = input.timezone;
  item.version += 1;
  item.updated_at = new Date().toISOString();
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}

export function stopMockMedicationSchedule(profileId: string, scheduleId: string, version: number) {
  const item = seed(profileId).find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  if (item.version !== version) throw Object.assign(new Error('Lịch đã thay đổi. Vui lòng tải lại trước khi dừng.'), { code: 'VERSION_CONFLICT' });
  if (item.status === 'STOPPED') return { schedule_id: item.schedule_id, version: item.version, status: item.status };
  item.status = 'STOPPED';
  item.version += 1;
  item.updated_at = new Date().toISOString();
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}
