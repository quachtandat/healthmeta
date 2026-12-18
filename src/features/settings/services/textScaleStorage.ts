import { readStoredValue, writeStoredValue } from '../../../utils/secureStorage';

const TEXT_SCALE_STORAGE_KEY = 'healmata:text-scale';

/** Reads the saved text scale preference. */
export function loadTextScale(): Promise<string | null> {
  return readStoredValue(TEXT_SCALE_STORAGE_KEY);
}

/** Persists the selected text scale preference. */
export function saveTextScale(value: number): Promise<void> {
  return writeStoredValue(TEXT_SCALE_STORAGE_KEY, String(value));
}
