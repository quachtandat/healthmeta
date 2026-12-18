import { readStoredJson, writeStoredJson } from '../../../utils/secureStorage';
export { readStoredJson, writeStoredJson } from '../../../utils/secureStorage';

/** Storage keys used by the AI health-report flow. */
export const reportStorageKey = (profileId: string): string =>
  `HEALMATA_REPORTS_${profileId}`;

export const reportDemoSeedStorageKey = (profileId: string): string =>
  `HEALMATA_REPORT_DEMO_SEEDED_${profileId}`;
