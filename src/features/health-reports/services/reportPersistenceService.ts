import type { HealthEntry, ReportSnapshot } from '../types/reportTypes';
import { createReportSnapshot } from './reportFactory';
import { markProcessingReportsReady } from './reportWorkflow';
import { reportStorageKey, writeStoredJson } from './reportStorage';

export type SaveReportInput = {
  entries: HealthEntry[];
  existingReports: ReportSnapshot[];
  account: string;
  subjectName: string;
  periodDays: number;
  from: string;
  to: string;
  includeHealth: boolean;
  includeMedication: boolean;
  english: boolean;
};

/** Creates and persists a report snapshot, returning the updated collection. */
export async function createAndSaveReport(input: SaveReportInput): Promise<{
  report: ReportSnapshot;
  reports: ReportSnapshot[];
}> {
  const report = createReportSnapshot(input);
  const reports = [report, ...input.existingReports];
  await writeStoredJson(reportStorageKey(input.account), reports);
  return { report, reports };
}

/** Resolves locally simulated processing reports and persists the result. */
export async function resolveAndSaveProcessingReports(
  account: string,
  reports: ReportSnapshot[],
): Promise<ReportSnapshot[]> {
  const next = markProcessingReportsReady(reports);
  await writeStoredJson(reportStorageKey(account), next);
  return next;
}
