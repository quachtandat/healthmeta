export type AuthUser = {
  userId: string;
  /** Backend profile identifier; resolved from the authenticated account's profile API response. */
  profileId?: string;
  role?: 'owner' | 'caregiver' | 'caregiver2';
  fullName: string;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  status: 'active' | 'disabled';
  firstSetupCompleted: boolean;
  /** Set by GET /auth/session to gate the email verification step. */
  emailVerified?: boolean;
};
