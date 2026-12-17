import * as SecureStore from 'expo-secure-store';

/** Storage keys used by the AI health-report flow. */
export const reportStorageKey = (profileId: string): string =>
  `HEALMATA_REPORTS_${profileId}`;

export const reportDemoSeedStorageKey = (profileId: string): string =>
  `HEALMATA_REPORT_DEMO_SEEDED_${profileId}`;

/**
 * Reads a JSON value without silently replacing malformed persisted data.
 * JSON parsing errors are intentionally allowed to reach the owning flow.
 */
export async function readStoredJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await SecureStore.getItemAsync(key);
  return raw === null || raw.length === 0 ? fallback : (JSON.parse(raw) as T);
}

/** Serializes and writes a JSON value using the shared storage convention. */
export async function writeStoredJson<T>(key: string, value: T): Promise<void> {
  await SecureStore.setItemAsync(key, JSON.stringify(value));
}
