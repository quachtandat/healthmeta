export type AuthUser = {
  userId: string;
  /** Backend profile identifier; only available when supplied by the profile API or test configuration. */
  profileId?: string;
  role?: 'owner' | 'caregiver' | 'caregiver2';
  fullName: string;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  status: 'active' | 'disabled';
  firstSetupCompleted: boolean;
};
