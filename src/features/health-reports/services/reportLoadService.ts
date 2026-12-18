import { readStoredValue, writeStoredValue } from '../../../utils/secureStorage';
import { getFamilyPermissions } from '../../family/services/familyPermissions';
import { createHealthDemoRecords } from '../../health/utils/healthDemoData';
import { healthEntriesStorageKey } from '../../health/storageKeys';
import type { HealthEntry, ReportSnapshot } from '../types/reportTypes';
import { createInitialDemoReports } from './reportFactory';
import {
  readStoredJson,
  reportDemoSeedStorageKey,
  reportStorageKey,
  writeStoredJson,
} from './reportStorage';

const DEMO_DATE = '2026-10-28';

export type LoadedHealthReports = {
  canRead: boolean;
  entries: HealthEntry[];
  reports: ReportSnapshot[];
};

export type LoadHealthReportsParams = {
  account: string;
  isShared: boolean;
  subjectName: string;
};

/**
 * Loads the report profile after resolving shared-profile access.
 *
 * The existing seed marker and sample IDs are intentionally preserved:
 * deleting seeded records does not cause them to be recreated on later visits.
 * Storage parsing and I/O errors are allowed to reach the screen's error handler;
 * this service never clears or repairs malformed persisted JSON.
 */
export async function loadHealthReportsData({
  account,
  isShared,
  subjectName,
}: LoadHealthReportsParams): Promise<LoadedHealthReports> {
  let allowed = !isShared;

  if (isShared) {
    const permissions = await getFamilyPermissions();
    allowed = permissions.healthRecords.read;
  }

  if (!allowed) {
    return { canRead: false, entries: [], reports: [] };
  }

  const [parsedEntries, parsedReports, demoSeeded] = await Promise.all([
    readStoredJson<HealthEntry[]>(healthEntriesStorageKey(account), []),
    readStoredJson<ReportSnapshot[]>(reportStorageKey(account), []),
    readStoredValue(reportDemoSeedStorageKey(account)),
  ]);

  const existingEntries = Array.isArray(parsedEntries) ? parsedEntries : [];
  const existingDemo = existingEntries.filter((row) => row.id.startsWith('AI-DEMO-MAI-'));

  // Seed the prototype fixture once per profile. A later deletion must not silently recreate sample health records.
  const shouldSeedDemo = demoSeeded !== 'true' && existingDemo.length === 0 && !isShared;
  const demo = shouldSeedDemo
    ? createHealthDemoRecords(subjectName, DEMO_DATE)
    : existingDemo;
  const merged = [
    ...existingEntries.filter((row) => !row.id.startsWith('AI-DEMO-MAI-')),
    ...demo,
  ].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  if (shouldSeedDemo || existingDemo.length !== demo.length) {
    await writeStoredJson(healthEntriesStorageKey(account), merged);
  }

  if (demoSeeded !== 'true' && (demo.length > 0 || isShared)) {
    await writeStoredValue(reportDemoSeedStorageKey(account), 'true');
  }

  let savedReports = Array.isArray(parsedReports) ? parsedReports : [];
  if (!savedReports.length && merged.length && !isShared) {
    savedReports = createInitialDemoReports(merged, account, subjectName);
    await writeStoredJson(reportStorageKey(account), savedReports);
  }

  return { canRead: true, entries: merged, reports: savedReports };
}
