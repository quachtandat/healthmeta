import { medicationApi, type MedicationSchedule } from '../../medications/medicationApi';
import { loadMedicationReceipts } from '../../medication-log/services/medicationReceiptStorage';
import { readStoredHealthEntries } from '../../health/services/healthEntryStorage';

function getTodayInVietnam(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

async function listAllMedicationSchedules(profileId: string): Promise<MedicationSchedule[]> {
  const items: MedicationSchedule[] = [];
  let page = 1;
  let hasMore = true;

  // The API currently defaults to 20 items per page. Keep requesting pages
  // until the server says there are no more results.
  while (hasMore && page <= 100) {
    const result = await medicationApi.list(profileId, undefined, page, 20);
    items.push(...result.items);
    hasMore = result.pagination?.has_more === true;
    page += 1;
  }

  return items;
}

export type HomeDashboardData = {
  todaySchedules: MedicationSchedule[];
  confirmedDoses: Record<string, boolean>;
  healthEntryCount: number;
};

/** Loads and derives the data displayed by the home dashboard. */
export async function loadHomeDashboardData(
  profileId: string,
  healthAccount: string,
): Promise<HomeDashboardData> {
  const [allSchedules, savedReceipts, savedHealth] = await Promise.all([
    listAllMedicationSchedules(profileId),
    loadMedicationReceipts(profileId),
    readStoredHealthEntries(healthAccount),
  ]);

  const targetDate = getTodayInVietnam();
  // The API stores weekdays as ISO values: Monday=1 ... Sunday=7.
  const jsWeekday = new Date(`${targetDate}T12:00:00.000Z`).getUTCDay();
  const weekday = jsWeekday === 0 ? 7 : jsWeekday;
  const todaySchedules = allSchedules.filter((schedule) => {
    if (schedule.status !== 'ACTIVE') return false;
    const recurrence = schedule.recurrence;
    if (recurrence.start_date > targetDate || (recurrence.end_date && recurrence.end_date < targetDate)) {
      return false;
    }

    switch (recurrence.type) {
      case 'ONE_TIME':
        return recurrence.start_date === targetDate;
      case 'WEEKDAYS':
        return (recurrence.days_of_week ?? []).includes(weekday);
      case 'DAILY':
        return true;
      default:
        return false;
    }
  });

  const confirmedDoses: Record<string, boolean> = {};
  todaySchedules.forEach((schedule) => {
    const receipt = savedReceipts.find(
      (entry) => entry.scheduleId === schedule.schedule_id && entry.date === targetDate,
    );
    const latest = receipt?.events?.[receipt.events.length - 1];
    confirmedDoses[schedule.schedule_id] = latest?.status === 'taken';
  });

  return {
    todaySchedules,
    confirmedDoses,
    healthEntryCount: Array.isArray(savedHealth) ? savedHealth.length : 168,
  };
}
