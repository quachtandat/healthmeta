export type AuthStatus =
  | 'UNKNOWN'
  | 'CHECKING_SESSION'
  | 'UNAUTHENTICATED'
  | 'AUTHENTICATING'
  | 'AUTHENTICATED'
  | 'SESSION_EXPIRED';

export type AuthState = {
  status: AuthStatus;
  user: import('./userTypes').AuthUser | null;
  token: import('./tokenTypes').AuthToken | null;
};
