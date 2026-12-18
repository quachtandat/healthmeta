import { getStoredFamilyInvite } from './familyInviteStorage';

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

/** Matches localized permission labels against stored invitation scopes. */
export function hasFamilyScope(scopes: readonly string[], ...terms: string[]): boolean {
  const normalizedTerms = terms.map((term) => term.toLocaleLowerCase());
  return scopes.some((scope) => {
    const normalizedScope = scope.toLocaleLowerCase();
    return normalizedTerms.some((term) => normalizedScope.includes(term));
  });
}

/**
 * Resolves permissions from the stored invitation.
 * Missing or malformed invitation data always fails closed (no access).
 */
export async function getFamilyPermissions(): Promise<FamilyPermissions> {
  let invite: Awaited<ReturnType<typeof getStoredFamilyInvite>>;
  try {
    invite = await getStoredFamilyInvite();
  } catch {
    return NO_PERMISSION;
  }

  if (!invite || invite.status !== 'active') return NO_PERMISSION;

  const scopes = invite.scopes.filter((scope): scope is string => typeof scope === 'string');
  const canEnterOnBehalf = hasFamilyScope(scopes, 'nhập hộ', 'on your behalf');
  const canAmend = hasFamilyScope(scopes, 'hiệu chỉnh', 'amend');

  const healthRead = hasFamilyScope(scopes, 'dữ liệu sức khỏe', 'health records');
  const medicationRead = hasFamilyScope(scopes, 'ghi nhận thuốc', 'medication records');
  const scheduleRead = hasFamilyScope(scopes, 'lịch thuốc', 'medication schedules');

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
