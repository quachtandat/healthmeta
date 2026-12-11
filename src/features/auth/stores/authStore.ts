import { useSyncExternalStore } from 'react';
import type { AuthStatus } from '../types/authTypes';
import type { AuthUser } from '../types/userTypes';
import type { AuthToken } from '../types/tokenTypes';
import type { AuthApiError } from '../types/authErrorTypes';
import { authService, type AuthService, type LoginCredentials, type RegisterInput, getToken } from '../services/authService';
import { tokenStorageService, type TokenStorageService } from '../services/tokenStorageService';
import { setSessionExpiredHandler } from '../services/sessionEvents';
import { clearAccountDataCache } from '../services/accountDataCache';

export type AuthStoreState = {
  authState: AuthStatus;
  currentUser: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: AuthApiError | null;
};

export type AuthStoreActions = {
  checkSession: () => Promise<void>;
  login: (credentials: LoginCredentials) => Promise<void>;
  socialLogin: (provider: 'google' | 'facebook', identityToken: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  setSessionExpired: () => Promise<void>;
  setCurrentUser: (user: AuthUser | null) => void;
  setAuthenticatedSession: (token: AuthToken, user: AuthUser) => void;
  clearAuthState: () => Promise<void>;
  clearError: () => void;
};

export type AuthStore = AuthStoreState & AuthStoreActions;

export type AuthStoreDependencies = {
  authService: AuthService;
  tokenStorage: TokenStorageService;
};

const initialState: AuthStoreState = {
  authState: 'UNKNOWN',
  currentUser: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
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
  try { await dependencies.tokenStorage.clearToken(); } catch { /* Keep in-memory auth state safe if storage is unavailable. */ }
}

const actions: AuthStoreActions = {
  checkSession() {
    if (checkSessionPromise) return checkSessionPromise;
    update({ authState: 'CHECKING_SESSION', isLoading: true, error: null });
    checkSessionPromise = (async () => {
      try {
        const token = await dependencies.tokenStorage.getToken();
        if (!token) {
          update({ ...initialState, authState: 'UNAUTHENTICATED' });
          return;
        }
        update({ accessToken: token.accessToken, refreshToken: token.refreshToken });
        const result = await dependencies.authService.restore(token.refreshToken);
        if (token.userId && token.userId !== result.user.userId) await clearAccountDataCache();
        await dependencies.tokenStorage.saveToken(getToken(result));
        update({ authState: 'AUTHENTICATED', currentUser: result.user, accessToken: result.token.accessToken, refreshToken: result.token.refreshToken, isAuthenticated: true, isLoading: false, error: null });
      } catch (error) {
        const details = detailsFromError(error);
        const sessionInvalid = details.code === 'SESSION_EXPIRED' || details.code === 'SESSION_REVOKED' || details.httpStatus === 401;
        if (sessionInvalid) {
          await clearAccountDataCache().catch(() => undefined);
          await clearPersistedToken();
        }
        update({ ...initialState, authState: 'UNAUTHENTICATED', error: details });
      }
    })().finally(() => { checkSessionPromise = null; });
    return checkSessionPromise;
  },
  async login(credentials) {
    update({ authState: 'AUTHENTICATING', isLoading: true, error: null });
    try {
      const existingToken = await dependencies.tokenStorage.getToken();
      const priorAccountId = state.currentUser?.userId ?? existingToken?.userId;
      const result = await dependencies.authService.login(credentials);
      if (priorAccountId && priorAccountId !== result.user.userId) await clearAccountDataCache();
      await dependencies.tokenStorage.saveToken(getToken(result));
      const { token, user } = result;
      update({ authState: 'AUTHENTICATED', currentUser: user, accessToken: token.accessToken, refreshToken: token.refreshToken, isAuthenticated: true, isLoading: false, error: null });
    } catch (error) {
      update({ ...initialState, authState: 'UNAUTHENTICATED', error: detailsFromError(error) });
      throw error;
    }
  },
  async socialLogin(provider, identityToken) {
    update({ authState: 'AUTHENTICATING', isLoading: true, error: null });
    try {
      const existingToken = await dependencies.tokenStorage.getToken();
      const priorAccountId = state.currentUser?.userId ?? existingToken?.userId;
      const result = await dependencies.authService.socialLogin(provider, identityToken);
      if (priorAccountId && priorAccountId !== result.user.userId) await clearAccountDataCache();
      await dependencies.tokenStorage.saveToken(getToken(result));
      const { token, user } = result;
      update({ authState: 'AUTHENTICATED', currentUser: user, accessToken: token.accessToken, refreshToken: token.refreshToken, isAuthenticated: true, isLoading: false, error: null });
    } catch (error) {
      update({ ...initialState, authState: 'UNAUTHENTICATED', error: detailsFromError(error) });
      throw error;
    }
  },
  async register(input) {
    void input;
    update({ ...initialState, authState: 'UNAUTHENTICATED', error: { code: 'API_NOT_AVAILABLE', message: 'API đăng ký chưa được backend cung cấp.' } });
  },
  async logout() {
    await clearAccountDataCache();
    await dependencies.tokenStorage.clearSession();
    update({ ...initialState, authState: 'UNAUTHENTICATED' });
  },
  async setSessionExpired() {
    await clearAccountDataCache();
    update({ ...initialState, authState: 'SESSION_EXPIRED' });
    await dependencies.tokenStorage.clearSession();
  },
  setCurrentUser(user) {
    update({ currentUser: user, authState: user ? 'AUTHENTICATED' : 'UNAUTHENTICATED', isAuthenticated: Boolean(user), isLoading: false, error: null });
  },
  setAuthenticatedSession(token, user) {
    update({ currentUser: user, accessToken: token.accessToken, refreshToken: token.refreshToken, authState: 'AUTHENTICATED', isAuthenticated: true, isLoading: false, error: null });
  },
  async clearAuthState() {
    await clearAccountDataCache();
    await dependencies.tokenStorage.clearSession();
    update({ ...initialState, authState: 'UNAUTHENTICATED' });
  },
  clearError() { update({ error: null }); },
};

state = { ...initialState, ...actions };

export const authStore = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  ...actions,
  configure: (next: Partial<AuthStoreDependencies>) => {
    dependencies = { ...dependencies, ...next };
  },
};

setSessionExpiredHandler(() => { void authStore.setSessionExpired().catch(() => undefined); });

/** Screens can subscribe to the full state or select the fields they need. */
export function useAuthStore<T>(selector: (store: AuthStore) => T = (store) => store as T): T {
  const snapshot = useSyncExternalStore(authStore.subscribe, authStore.getState, authStore.getState);
  return selector(snapshot);
}
