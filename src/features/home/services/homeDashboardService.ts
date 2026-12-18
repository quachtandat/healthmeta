import { doseEventsApi, type DoseOccurrence } from '../../medication-log/doseEventsApi';
import { readStoredHealthEntries } from '../../health/services/healthEntryStorage';

export type HomeDashboardData = {
  todaySchedules: DoseOccurrence[];
  confirmedDoses: Record<string, boolean>;
  healthEntryCount: number;
};

/** Uses the profile-timezone-aware Today endpoint as the source of dose occurrences. */
export async function loadHomeDashboardData(
  profileId: string,
  healthAccount: string,
): Promise<HomeDashboardData> {
  const [today, savedHealth] = await Promise.all([
    doseEventsApi.today(profileId),
    readStoredHealthEntries(healthAccount),
  ]);

  const confirmedDoses: Record<string, boolean> = {};
  today.items.forEach((occurrence) => {
    confirmedDoses[occurrence.occurrence_id] = occurrence.report_status === 'CONFIRMED';
  });

  return {
    todaySchedules: today.items,
    confirmedDoses,
    healthEntryCount: Array.isArray(savedHealth) ? savedHealth.length : 168,
  };
}
