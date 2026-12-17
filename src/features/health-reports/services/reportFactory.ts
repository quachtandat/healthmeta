import { addCalendarDays } from '../../health/utils/healthDemoData';
import { aggregate } from './reportAnalytics';
import type { HealthEntry, ReportSnapshot } from '../types/reportTypes';

export type CreateReportSnapshotInput = {
  entries: HealthEntry[];
  account: string;
  subjectName: string;
  periodDays: number;
  from: string;
  to: string;
  includeHealth: boolean;
  includeMedication: boolean;
  english: boolean;
};

/** Builds the immutable report snapshot using the existing prototype rules. */
export function createReportSnapshot(input: CreateReportSnapshotInput): ReportSnapshot {
  const {
    entries,
    account,
    subjectName,
    periodDays,
    from,
    to,
    includeHealth,
    includeMedication,
    english,
  } = input;

  const rows = includeHealth
    ? entries.filter((row) => row.answers && row.date >= from && row.date <= to)
    : [];
  const previousStart = addCalendarDays(from, -periodDays);
  const previousRows = includeHealth
    ? entries.filter((row) => row.answers && row.date >= previousStart && row.date < from)
    : [];

  return {
    id: 'RPT-AI-' + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    subjectId: account,
    subjectName,
    periodDays,
    from,
    to,
    timezone: 'Asia/Ho_Chi_Minh',
    scope: { health: includeHealth, medication: includeMedication },
    snapshot: rows.map((row) => ({
      ...row,
      answers: row.answers ? { ...row.answers } : undefined,
    })),
    ai: aggregate(rows, from, to, periodDays),
    previous: aggregate(
      previousRows,
      previousStart,
      addCalendarDays(from, -1),
      periodDays,
    ),
    aiVersion: 'mock-1',
    status: 'processing',
    ...(includeMedication
      ? {
          medicineSnapshot: {
            schedules: [
              { name: english ? 'Morning medication' : 'Thuốc buổi sáng', time: '08:00' },
              { name: english ? 'Evening medication' : 'Thuốc buổi tối', time: '20:00' },
            ],
            history: [
              { date: from, status: english ? 'Taken' : 'Đã uống' },
              { date: to, status: english ? 'Self-reported' : 'Tự báo' },
            ],
          },
        }
      : {}),
  };
}
