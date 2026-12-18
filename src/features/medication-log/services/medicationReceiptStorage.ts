import * as SecureStore from 'expo-secure-store';
import type { MedicationReceipt } from '../types/medicationLogTypes';

const medicationReceiptStorageKey = (profileId: string) =>
  `HEALMATA_MEDICATION_RECEIPTS_${profileId}';

/** Reads the locally stored dose-confirmation history for one health profile. */
export async function loadMedicationReceipts(profileId: string): Promise<MedicationReceipt[]> {
  const raw = await SecureStore.getItemAsync(medicationReceiptStorageKey(profileId));
  return raw ? (JSON.parse(raw) as MedicationReceipt[]) : [];
}

/** Persists the dose-confirmation history for one health profile. */
export async function saveMedicationReceipts(
  profileId: string,
  receipts: MedicationReceipt[],
): Promise<void> {
  await SecureStore.setItemAsync(medicationReceiptStorageKey(profileId), JSON.stringify(receipts));
}
