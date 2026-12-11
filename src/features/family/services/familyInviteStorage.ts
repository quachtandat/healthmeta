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

export async function getFamilyInvite(): Promise<FamilyInvite | null> {
  const raw = await SecureStore.getItemAsync(INVITE_STORAGE_KEY);
  if (!raw) return DEFAULT_FAMILY_INVITE;
  const saved = JSON.parse(raw) as Partial<FamilyInvite>;
  return {
    ownerName: saved.ownerName || 'Ngọc Mai',
    name: saved.name || 'Minh',
    email: saved.email || 'minh@example.com',
    code: saved.code || 'HM-INV-13',
    scopes: Array.isArray(saved.scopes) ? saved.scopes : DEFAULT_FAMILY_INVITE.scopes,
    status: saved.status || 'active',
  } as FamilyInvite;
}

export async function saveFamilyInvite(invite: FamilyInvite | null): Promise<void> {
  if (invite) await SecureStore.setItemAsync(INVITE_STORAGE_KEY, JSON.stringify(invite));
  else await SecureStore.deleteItemAsync(INVITE_STORAGE_KEY);
}
