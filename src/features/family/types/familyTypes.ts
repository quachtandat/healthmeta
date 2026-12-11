export type FamilyInviteStatus = 'pending' | 'accepted' | 'active' | 'declined' | 'canceled' | 'revoked' | 'left';

export type FamilyInvite = {
  ownerName?: string;
  name: string;
  email: string;
  code: string;
  scopes: string[];
  status: FamilyInviteStatus;
};

export type FamilyScreenStep = 'home' | 'invite' | 'review' | 'share' | 'recipient' | 'confirm' | 'help';
