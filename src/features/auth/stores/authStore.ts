import { useSyncExternalStore } from 'react';
import type { AuthStatus } from '../types/authTypes';
import type { AuthUser } from '../types/userTypes';
import type { AuthToken } from '../types/tokenTypes';
import type { AuthApiError } from '../types/authErrorTypes';
import { authService, type AuthService, type LoginCredentials, type RegisterInput, getToken } from '../services/authService';
import { tokenStorageService, type TokenStorageService } from '../services/tokenStorageService';
import { setSessionExpiredHandler } from '../services/sessionEvents';
import { clearAccountDataCache } from '../services/accountDataCache';
import { authApi } from '../api/authApi';
import { profileApi } from '../api/profileApi';

export type AuthStoreState = {
  authState: AuthStatus; currentUser: AuthUser | null; accessToken: string | null;
  refreshToken: string | null; isAuthenticated: boolean; isLoading: boolean; error: AuthApiError | null;
};
export type AuthStoreActions = {
  checkSession: () => Promise<void>;
  login: (credentials: LoginCredentials) => Promise<void>;
  socialLogin: (provider: 'google', identityToken: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  createProfile: (displayName: string, timezone: string) => Promise<void>;
  logout: () => Promise<void>;
  setSessionExpired: () => Promise<void>;
  setCurrentUser: (user: AuthUser | null) => void;
  setAuthenticatedSession: (token: AuthToken, user: AuthUser) => void;
  clearAuthState: () => Promise<void>;
  clearError: () => void;
};
export type AuthStore = AuthStoreState & AuthStoreActions;
export type AuthStoreDependencies = { authService: AuthService; tokenStorage: TokenStorageService };

const initialState: AuthStoreState = {
  authState: 'UNKNOWN', currentUser: null, accessToken: null, refreshToken: null,
  isAuthenticated: false, isLoading: false, error: null,
};
let dependencies: AuthStoreDependencies = { authService, tokenStorage: tokenStorageService };
let checkSessionPromise: Promise<void> | null = null;
let state: AuthStore = { ...initialState } as AuthStore;
const listeners = new Set<() => void>();
function update(patch: Partial<AuthStoreState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}
function detailsFromError(error: unknown): AuthApiError {
  if (error && typeof error === 'object') {
    const candidate = error as Partial<AuthApiError>;
    if (typeof candidate.code === 'string' && typeof candidate.message === 'string') {
      return { code: candidate.code, message: candidate.message, httpStatus: candidate.httpStatus };
    }
  }
  return { code: 'UNKNOWN_ERROR', message: 'Đã xảy ra lỗi. Vui lòng thử lại.' };
}
async function clearPersistedToken() {
  try { await dependencies.tokenStorage.clearToken(); } catch { /* Keep in-memory auth state safe. */ }
}
async function resolveProfile(user: AuthUser): Promise<AuthUser> {
  try {
    const { items } = await profileApi.list();
    const profile = items[0];
    return profile ? { ...user, profileId: profile.profile_id, fullName: profile.display_name || user.fullName }
      : { ...user, profileId: undefined };
  } catch {
    // Authentication remains valid if the profile endpoint is temporarily unavailable.
    return user;
  }
}
function applyAuthenticated(token: AuthToken, user: AuthUser) {
  update({ authState: 'AUTHENTICATED', currentUser: user, accessToken: token.accessToken,
    refreshToken: token.refreshToken, isAuthenticated: true, isLoading: false, error: null });
}

const actions: AuthStoreActions = {
  checkSession() {
    if (checkSessionPromise) return checkSessionPromise;
    update({ authState: 'CHECKING_SESSION', isLoading: true, error: null });
    checkSessionPromise = (async () => {
      let accountId: string | undefined;
      try {
        const saved = await dependencies.tokenStorage.getToken();
        accountId = saved?.userId;
        if (!saved) { update({ ...initialState, authState: 'UNAUTHENTICATED' }); return; }
        let token = saved;
        let user: AuthUser;
        if (saved.accessToken) {
          const session = await authApi.checkSession();
          const latestToken = await dependencies.tokenStorage.getToken();
          if (!latestToken) throw { code: 'SESSION_EXPIRED', message: 'Phiên đăng nhập đã hết hạn.' };
          token = latestToken;
          user = {
            userId: session.user.id, email: session.user.email,
            fullName: session.user.email?.split('@')[0] ?? 'HealMata',
            status: session.user.account_status, firstSetupCompleted: session.user.first_setup_completed,
          };
        } else {
          const restored = await dependencies.authService.restore(saved.refreshToken);
          token = getToken(restored); user = restored.user;
          await dependencies.tokenStorage.saveToken(token);
        }
        if (saved.userId && saved.userId !== user.userId) await clearAccountDataCache(saved.userId);
        user = await resolveProfile(user);
        applyAuthenticated(token, user);
      } catch (error) {
        const details = detailsFromError(error);
        const invalid = details.code === 'SESSION_EXPIRED' || details.code === 'SESSION_REVOKED'
          || details.code === 'AUTH_UNAUTHORIZED' || details.httpStatus === 401;
        if (invalid) { await clearAccountDataCache(accountId).catch(() => undefined); await clearPersistedToken(); }
        update({ ...initialState, authState: 'UNAUTHENTICATED', error: details });
      }
    })().finally(() => { checkSessionPromise = null; });
    return checkSessionPromise;
  },
  async login(credentials) {
    update({ authState: 'AUTHENTICATING', isLoading: true, error: null });
    try {
      const oldToken = await dependencies.tokenStorage.getToken();
      const previousId = state.currentUser?.userId ?? oldToken?.userId;
      const result = await dependencies.authService.login(credentials);
      if (previousId && previousId !== result.user.userId) await clearAccountDataCache(previousId);
      await dependencies.tokenStorage.saveToken(getToken(result));
      applyAuthenticated(result.token, await resolveProfile(result.user));
    } catch (error) {
      update({ ...initialState, authState: 'UNAUTHENTICATED', error: detailsFromError(error) }); throw error;
    }
  },
  async socialLogin(provider, identityToken) {
    update({ authState: 'AUTHENTICATING', isLoading: true, error: null });
    try {
      const previousToken = await dependencies.tokenStorage.getToken();
      const previousAccountId = state.currentUser?.userId ?? previousToken?.userId;
      const result = await dependencies.authService.socialLogin(provider, identityToken);
      if (previousAccountId && previousAccountId !== result.user.userId) await clearAccountDataCache(previousAccountId);
      await dependencies.tokenStorage.saveToken(getToken(result));
      applyAuthenticated(result.token, await resolveProfile(result.user));
    } catch (error) {
      update({ ...initialState, authState: 'UNAUTHENTICATED', error: detailsFromError(error) }); throw error;
    }
  },
  async register(input) {
    update({ authState: 'UNAUTHENTICATED', isLoading: true, error: null });
    try {
      await dependencies.authService.register(input);
      update({ authState: 'UNAUTHENTICATED', currentUser: null, accessToken: null, refreshToken: null,
        isAuthenticated: false, isLoading: false, error: null });
    } catch (error) {
      update({ ...initialState, authState: 'UNAUTHENTICATED', error: detailsFromError(error) });
      throw error;
    }
  },
  async createProfile(displayName, timezone) {
    const profile = await profileApi.create({ display_name: displayName, timezone });
    const user = state.currentUser;
    if (!user) throw new Error('Phiên đăng nhập không còn hợp lệ.');
    update({ currentUser: { ...user, profileId: profile.profile_id, fullName: profile.display_name, firstSetupCompleted: true },
      authState: 'AUTHENTICATED', isAuthenticated: true, error: null });
  },
  async logout() {
    let accountId = state.currentUser?.userId;
    try {
      const saved = await dependencies.tokenStorage.getToken().catch(() => null);
      accountId = accountId ?? saved?.userId;
      const refreshToken = saved?.refreshToken ?? state.refreshToken;
      if ((saved?.accessToken || state.accessToken) && refreshToken) {
        await authApi.logout({ refresh_token: refreshToken, all_devices: false });
      }
    } catch {
      // Logout must still complete locally when the device is offline or the server is unavailable.
    } finally {
      await clearAccountDataCache(accountId).catch(() => undefined);
      try { await dependencies.tokenStorage.clearSession(); } catch { /* Clear in-memory state even if secure storage fails. */ }
      update({ ...initialState, authState: 'UNAUTHENTICATED' });
    }
  },
  async setSessionExpired() {
    try {
      await clearAccountDataCache(state.currentUser?.userId);
    } finally {
      try {
        await dependencies.tokenStorage.clearSession();
      } finally {
        update({ ...initialState, authState: 'SESSION_EXPIRED' });
      }
    }
  },
  setCurrentUser(user) {
    update({ currentUser: user, authState: user ? 'AUTHENTICATED' : 'UNAUTHENTICATED',
      isAuthenticated: Boolean(user), isLoading: false, error: null });
  },
  setAuthenticatedSession(token, user) { applyAuthenticated(token, user); },
  async clearAuthState() {
    try {
      await clearAccountDataCache(state.currentUser?.userId);
    } finally {
      try {
        await dependencies.tokenStorage.clearSession();
      } finally {
        update({ ...initialState, authState: 'UNAUTHENTICATED' });
      }
    }
  },
  clearError() { update({ error: null }); },
};
state = { ...initialState, ...actions };
export const authStore = {
  getState: () => state,
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  ...actions,
  configure: (next: Partial<AuthStoreDependencies>) => { dependencies = { ...dependencies, ...next }; },
};
setSessionExpiredHandler(() => { void authStore.setSessionExpired().catch(() => undefined); });
export function useAuthStore<T>(selector: (store: AuthStore) => T = (store) => store as T): T {
  const snapshot = useSyncExternalStore(authStore.subscribe, authStore.getState, authStore.getState);
  return selector(snapshot);
}
