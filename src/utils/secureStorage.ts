import * as SecureStore from 'expo-secure-store';

/** Reads a string value from the device's secure storage. */
export function readStoredValue(key: string): Promise<string | null> {
  return SecureStore.getItemAsync(key);
}

/** Writes a string value to the device's secure storage. */
export function writeStoredValue(key: string, value: string): Promise<void> {
  return SecureStore.setItemAsync(key, value);
}

/** Removes a value from the device's secure storage. */
export function deleteStoredValue(key: string): Promise<void> {
  return SecureStore.deleteItemAsync(key);
}

/**
 * Reads JSON from secure storage, using the supplied fallback only when the
 * key is missing or contains an empty string. Malformed JSON still throws.
 */
export async function readStoredJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await readStoredValue(key);
  return raw === null || raw.length === 0 ? fallback : (JSON.parse(raw) as T);
}

/** Serializes and writes a JSON value to secure storage. */
export function writeStoredJson<T>(key: string, value: T): Promise<void> {
  return writeStoredValue(key, JSON.stringify(value));
}
