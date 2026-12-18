import { readStoredJson, writeStoredJson } from '../../../utils/secureStorage';
import type { MedicationReceipt } from '../types/medicationLogTypes';

const medicationReceiptStorageKey = (profileId: string) =>
  `HEALMATA_MEDICATION_RECEIPTS_${profileId}`;

/** Reads the locally stored dose-confirmation history for one health profile. */
export async function loadMedicationReceipts(profileId: string): Promise<MedicationReceipt[]> {
  return readStoredJson(medicationReceiptStorageKey(profileId), [] as MedicationReceipt[]);
}

/** Persists the dose-confirmation history for one health profile. */
export async function saveMedicationReceipts(
  profileId: string,
  receipts: MedicationReceipt[],
): Promise<void> {
  await writeStoredJson(medicationReceiptStorageKey(profileId), receipts);
}
