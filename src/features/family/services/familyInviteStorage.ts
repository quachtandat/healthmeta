import * as SecureStore from 'expo-secure-store';
import type { FamilyInvite } from '../types/familyTypes';

const INVITE_STORAGE_KEY = 'HEALMATA_FAMILY_SHARED_INVITE';

const DEFAULT_FAMILY_INVITE: FamilyInvite = {
  ownerName: 'Ngọc Mai',
  name: 'Minh',
  email: 'minh@example.com',
  code: 'HM-INV-13',
  scopes: ['Lịch thuốc', 'Ghi nhận thuốc', 'Dữ liệu sức khỏe'],
  status: 'active',
};

/**
 * Returns only an invitation that is actually stored on this device.
 * Unlike getFamilyInvite, this does not supply the prototype default.
 */
export async function getStoredFamilyInvite(): Promise<FamilyInvite | null> {
  const raw = await SecureStore.getItemAsync(INVITE_STORAGE_KEY);
  if (!raw) return null;

  const saved = JSON.parse(raw) as Partial<FamilyInvite>;

  // One-time migration for the Flow 05 sample record.
  // Do not change pending invitations belonging to other records.
  if (saved.code === DEFAULT_FAMILY_INVITE.code && saved.status === 'pending') {
    const migrated: FamilyInvite = {
      ...DEFAULT_FAMILY_INVITE,
      ...saved,
      status: 'active',
      scopes: Array.isArray(saved.scopes) ? saved.scopes : DEFAULT_FAMILY_INVITE.scopes,
    } as FamilyInvite;
    await SecureStore.setItemAsync(INVITE_STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  }

  return {
    ownerName: saved.ownerName || 'Ngọc Mai',
    name: saved.name || 'Minh',
    email: saved.email || 'minh@example.com',
    code: saved.code || 'HM-INV-13',
    scopes: Array.isArray(saved.scopes) ? saved.scopes : DEFAULT_FAMILY_INVITE.scopes,
    status: saved.status || 'pending',
  } as FamilyInvite;
}

/** Returns the stored invitation or the prototype's default sample invitation. */
export async function getFamilyInvite(): Promise<FamilyInvite> {
  return (await getStoredFamilyInvite()) ?? DEFAULT_FAMILY_INVITE;
}

export async function saveFamilyInvite(invite: FamilyInvite | null): Promise<void> {
  if (invite) await SecureStore.setItemAsync(INVITE_STORAGE_KEY, JSON.stringify(invite));
  else await SecureStore.deleteItemAsync(INVITE_STORAGE_KEY);
}
