import * as SecureStore from 'expo-secure-store';

const TEXT_SCALE_STORAGE_KEY = 'healmata:text-scale';

/** Reads the saved text scale preference. */
export function loadTextScale(): Promise<string | null> {
  return SecureStore.getItemAsync(TEXT_SCALE_STORAGE_KEY);
}

/** Persists the selected text scale preference. */
export function saveTextScale(value: number): Promise<void> {
  return SecureStore.setItemAsync(TEXT_SCALE_STORAGE_KEY, String(value));
}
