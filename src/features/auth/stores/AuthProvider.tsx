import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { authStore, useAuthStore } from './authStore';

type NavigationAuthStatus = 'loading' | 'authenticating' | 'guest' | 'authenticated';

type AuthContextValue = {
  status: NavigationAuthStatus;
  requiresFirstSetup: boolean;
  expireSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const authState = useAuthStore((store) => store.authState);
  const currentUser = useAuthStore((store) => store.currentUser);

  useEffect(() => {
    // Validate the saved access token with GET /auth/session; rotate refresh token only when it is expired.
    void authStore.checkSession();
  }, []);

  const status: NavigationAuthStatus = authState === 'UNKNOWN' || authState === 'CHECKING_SESSION'
    ? 'loading'
    : authState === 'AUTHENTICATING' ? 'authenticating'
    : authState === 'AUTHENTICATED' ? 'authenticated' : 'guest';
  const requiresFirstSetup = Boolean(currentUser && !currentUser.firstSetupCompleted);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    requiresFirstSetup,
    expireSession: () => authStore.setSessionExpired(),
  }), [requiresFirstSetup, status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
