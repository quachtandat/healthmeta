import { readStoredValue, writeStoredValue } from '../../utils/secureStorage';
import type { MedicationSchedule, SaveScheduleInput, ScheduleList } from './medicationApi';

const storageKey = (profileId: string) => `HEALMATA_MEDICATION_SCHEDULES_${profileId}`;

async function readRecords(profileId: string): Promise<MedicationSchedule[]> {
  const key = storageKey(profileId);
  const stored = await readStoredValue(key);
  if (stored !== null) {
    try {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed as MedicationSchedule[];
    } catch {
      throw Object.assign(new Error('Không đọc được dữ liệu lịch thuốc đã lưu trên thiết bị.'), { code: 'LOCAL_DATA_INVALID' });
    }
    throw Object.assign(new Error('Dữ liệu lịch thuốc đã lưu không đúng định dạng.'), { code: 'LOCAL_DATA_INVALID' });
  }

  // Match the prototype's initial fixture exactly. An existing empty array is
  // respected; it must not silently recreate the sample schedule.
  const initial: MedicationSchedule[] = [{
    schedule_id: 'MED-001',
    profile_id: profileId,
    status: 'ACTIVE',
    version: 1,
    medication_name: 'Thuốc A',
    instructions: 'Theo hướng dẫn bạn đã nhập',
    recurrence: { type: 'DAILY', local_times: ['08:00'], start_date: '2026-10-27' },
    timezone: 'Asia/Ho_Chi_Minh',
    created_at: '2026-10-27T01:00:00.000Z',
    updated_at: '2026-10-27T01:00:00.000Z',
  }];
  await writeRecords(profileId, initial);
  return initial;
}

async function writeRecords(profileId: string, records: MedicationSchedule[]) {
  await writeStoredValue(storageKey(profileId), JSON.stringify(records));
}

function copy(item: MedicationSchedule): MedicationSchedule {
  return {
    ...item,
    recurrence: {
      ...item.recurrence,
      local_times: [...item.recurrence.local_times],
      days_of_week: item.recurrence.days_of_week ? [...item.recurrence.days_of_week] : undefined,
    },
  };
}

export async function listMockMedicationSchedules(profileId: string, status?: 'ACTIVE' | 'STOPPED'): Promise<ScheduleList> {
  const records = await readRecords(profileId);
  const items = records.filter((item) => !status || item.status === status).map(copy);
  return { items, pagination: { page: 1, limit: 100, total_items: items.length, total_pages: items.length ? 1 : 0, has_more: false } };
}

export async function getMockMedicationSchedule(profileId: string, scheduleId: string): Promise<MedicationSchedule> {
  const item = (await readRecords(profileId)).find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  return copy(item);
}

export async function createMockMedicationSchedule(profileId: string, input: SaveScheduleInput) {
  const records = await readRecords(profileId);
  const now = new Date().toISOString();
  const item: MedicationSchedule = {
    schedule_id: `mock-schedule-${profileId}-${Date.now()}`,
    profile_id: profileId,
    status: 'ACTIVE',
    version: 1,
    medication_name: input.medication_name,
    instructions: input.instructions,
    recurrence: { ...input.recurrence, local_times: [...input.recurrence.local_times], days_of_week: input.recurrence.days_of_week ? [...input.recurrence.days_of_week] : undefined },
    timezone: input.timezone ?? 'Asia/Ho_Chi_Minh',
    created_at: now,
    updated_at: now,
  };
  records.push(item);
  await writeRecords(profileId, records);
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}

export async function updateMockMedicationSchedule(profileId: string, scheduleId: string, version: number, input: SaveScheduleInput) {
  const records = await readRecords(profileId);
  const item = records.find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  if (item.status !== 'ACTIVE') throw Object.assign(new Error('Lịch thuốc đã dừng và không thể chỉnh sửa.'), { code: 'SCHEDULE_STOPPED' });
  if (item.version !== version) throw Object.assign(new Error('Lịch đã thay đổi. Vui lòng tải lại trước khi lưu.'), { code: 'VERSION_CONFLICT' });
  item.medication_name = input.medication_name;
  item.instructions = input.instructions;
  item.recurrence = { ...input.recurrence, local_times: [...input.recurrence.local_times], days_of_week: input.recurrence.days_of_week ? [...input.recurrence.days_of_week] : undefined };
  item.timezone = input.timezone ?? 'Asia/Ho_Chi_Minh';
  item.version += 1;
  item.updated_at = new Date().toISOString();
  await writeRecords(profileId, records);
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}

export async function stopMockMedicationSchedule(profileId: string, scheduleId: string, version: number) {
  const records = await readRecords(profileId);
  const item = records.find((record) => record.schedule_id === scheduleId);
  if (!item) throw Object.assign(new Error('Không tìm thấy lịch thuốc mẫu.'), { code: 'NOT_FOUND' });
  if (item.version !== version) throw Object.assign(new Error('Lịch đã thay đổi. Vui lòng tải lại trước khi dừng.'), { code: 'VERSION_CONFLICT' });
  if (item.status === 'STOPPED') return { schedule_id: item.schedule_id, version: item.version, status: item.status };
  item.status = 'STOPPED';
  item.version += 1;
  item.updated_at = new Date().toISOString();
  await writeRecords(profileId, records);
  return { schedule_id: item.schedule_id, version: item.version, status: item.status };
}
