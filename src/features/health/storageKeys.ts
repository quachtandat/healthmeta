/**
 * Shared storage key for a profile's health entries.
 * Health and AI Reports intentionally read the same record collection.
 */
export const healthEntriesStorageKey = (profileId: string): string =>
  `HEALMATA_HEALTH_${profileId}`;
