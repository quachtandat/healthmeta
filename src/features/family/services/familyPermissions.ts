import * as SecureStore from 'expo-secure-store';

const FAMILY_INVITE_STORAGE_KEY = 'HEALMATA_FAMILY_SHARED_INVITE';

export type FamilyResourcePermission = {
  read: boolean;
  write: boolean;
  edit: boolean;
};

export type FamilyPermissions = {
  healthRecords: FamilyResourcePermission;
  medicationRecords: FamilyResourcePermission;
  medicationSchedules: Pick<FamilyResourcePermission, 'read' | 'write'>;
};

const NO_PERMISSION: FamilyPermissions = {
  healthRecords: { read: false, write: false, edit: false },
  medicationRecords: { read: false, write: false, edit: false },
  medicationSchedules: { read: false, write: false },
};

/**
 * Reads the active invitation and resolves its scopes in one place.
 * Missing or malformed local data always fails closed (no access).
 */
export async function getFamilyPermissions(): Promise<FamilyPermissions> {
  const rawInvite = await SecureStore.getItemAsync(FAMILY_INVITE_STORAGE_KEY);
  if (!rawInvite) return NO_PERMISSION;

  let invite: { status?: string; scopes?: unknown };
  try {
    invite = JSON.parse(rawInvite) as { status?: string; scopes?: unknown };
  } catch {
    return NO_PERMISSION;
  }

  if (invite.status !== 'active' || !Array.isArray(invite.scopes)) {
    return NO_PERMISSION;
  }

  const scopes = invite.scopes
    .filter((scope): scope is string => typeof scope === 'string')
    .map((scope) => scope.toLocaleLowerCase());
  const hasScope = (...terms: string[]) =>
    scopes.some((scope) => terms.some((term) => scope.includes(term)));

  const canEnterOnBehalf = hasScope('nhập hộ', 'on your behalf');
  const canAmend = hasScope('hiệu chỉnh', 'amend');

  const healthRead = hasScope('dữ liệu sức khỏe', 'health records');
  const medicationRead = hasScope('ghi nhận thuốc', 'medication records');
  const scheduleRead = hasScope('lịch thuốc', 'medication schedules');

  return {
    healthRecords: {
      read: healthRead,
      write: healthRead && canEnterOnBehalf,
      edit: healthRead && canAmend,
    },
    medicationRecords: {
      read: medicationRead,
      write: medicationRead && canEnterOnBehalf,
      edit: medicationRead && canAmend,
    },
    medicationSchedules: {
      read: scheduleRead,
      write: scheduleRead && canEnterOnBehalf,
    },
  };
}
