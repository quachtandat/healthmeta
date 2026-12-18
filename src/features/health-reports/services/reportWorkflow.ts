import type { ReportSnapshot } from '../types/reportTypes';

export const reportPeriods = [3, 7, 30, 60, 90] as const;

export type ReportRangeValidation = 'invalid-period' | 'invalid-range' | null;

/** Validates the same supported periods and inclusive date-span rule used by Flow 12. */
export function validateReportDateRange(
  periodDays: number,
  from: string,
  to: string,
): ReportRangeValidation {
  if (!reportPeriods.includes(periodDays as (typeof reportPeriods)[number])) {
    return 'invalid-period';
  }

  const span = (Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000 + 1;
  if (!Number.isFinite(span) || span !== periodDays || from > to) {
    return 'invalid-range';
  }

  return null;
}

/** Resolves locally simulated processing reports without changing any other status. */
export function markProcessingReportsReady(reports: ReportSnapshot[]): ReportSnapshot[] {
  return reports.map((report) =>
    report.status === 'processing' ? { ...report, status: 'ready' as const } : report,
  );
}
