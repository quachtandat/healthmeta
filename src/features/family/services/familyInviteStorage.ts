import * as SecureStore from 'expo-secure-store';
import type { FamilyInvite } from '../types/familyTypes';

const INVITE_STORAGE_KEY = 'HEALMATA_FAMILY_SHARED_INVITE';

export async function getFamilyInvite(): Promise<FamilyInvite | null> {
  const raw = await SecureStore.getItemAsync(INVITE_STORAGE_KEY);
  if (!raw) return null;
  const saved = JSON.parse(raw) as Partial<FamilyInvite>;
  return {
    ownerName: saved.ownerName || 'Ngọc Mai',
    name: saved.name || 'Minh',
    email: saved.email || 'minh@example.com',
    code: 'HM-INV-13',
    scopes: Array.isArray(saved.scopes) ? saved.scopes : [],
    status: saved.status || 'pending',
  } as FamilyInvite;
}

export async function saveFamilyInvite(invite: FamilyInvite | null): Promise<void> {
  if (invite) await SecureStore.setItemAsync(INVITE_STORAGE_KEY, JSON.stringify(invite));
  else await SecureStore.deleteItemAsync(INVITE_STORAGE_KEY);
}
