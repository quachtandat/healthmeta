import type { AuthToken } from '../types/tokenTypes';
import type { AuthUser } from '../types/userTypes';
import type { AuthService } from './authService';
import { authService } from './authService';
import type { TokenStorageService } from './tokenStorageService';
import { tokenStorageService } from './tokenStorageService';
import { authApi } from '../api/authApi';
import { profileApi } from '../api/profileApi';
import { clearAccountDataCache } from './accountDataCache';

type SessionApi = Pick<typeof authApi, 'checkSession' | 'logout'>;
type ProfileApi = Pick<typeof profileApi, 'list'>;

export type RestoredSession = {
  token: AuthToken;
  user: AuthUser;
  requiresFirstSetup: boolean;
};

export type SessionServiceDependencies = {
  authApi: SessionApi;
  authService: Pick<AuthService, 'restore'>;
  tokenStorage: TokenStorageService;
  profileApi: ProfileApi;
  clearAccountDataCache: (accountId?: string) => Promise<void>;
};

export type SessionService = {
  restore: () => Promise<RestoredSession | null>;
  logout: (accountId?: string, accessToken?: string | null) => Promise<void>;
  clearLocal: (accountId?: string) => Promise<void>;
};

function isInvalidSession(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: string; httpStatus?: number };
  return candidate.code === 'SESSION_EXPIRED'
    || candidate.code === 'SESSION_REVOKED'
    || candidate.code === 'AUTH_UNAUTHORIZED'
    || candidate.httpStatus === 401;
}

function toUserFromSession(user: {
  id: string;
  email: string | null;
  account_status: 'active' | 'disabled';
  first_setup_completed: boolean;
}): AuthUser {
  return {
    userId: user.id,
    email: user.email,
    fullName: user.email?.split('@')[0] ?? 'HealMata',
    status: user.account_status,
    firstSetupCompleted: user.first_setup_completed,
  };
}

export function createSessionService(dependencies: SessionServiceDependencies): SessionService {
  async function restore(): Promise<RestoredSession | null> {
    const saved = await dependencies.tokenStorage.getToken();
    if (!saved) return null;

    try {
      let token = saved;
      let user: AuthUser;

      if (saved.accessToken) {
        const session = await dependencies.authApi.checkSession();
        const latestToken = await dependencies.tokenStorage.getToken();
        if (!latestToken) {
          throw Object.assign(new Error('Phiên đăng nhập không còn hợp lệ.'), {
            code: 'SESSION_EXPIRED',
            httpStatus: 401,
          });
        }
        token = latestToken;
        user = toUserFromSession(session.user);
      } else {
        const restored = await dependencies.authService.restore(saved.refreshToken);
        token = restored.token;
        user = restored.user;
        await dependencies.tokenStorage.saveToken(token);
      }

      if (saved.userId && saved.userId !== user.userId) {
        await dependencies.clearAccountDataCache(saved.userId);
      }

      // Profile lookup is supplementary: a temporary profile API failure must not
      // invalidate a valid authentication session.
      try {
        const profiles = await dependencies.profileApi.list();
        const primary = profiles.items[0];
        if (primary) {
          user = {
            ...user,
            profileId: primary.profile_id,
            fullName: primary.display_name || user.fullName,
          };
        }
      } catch {
        // Keep the authenticated user; profile data can be loaded by its screen.
      }

      return { token, user, requiresFirstSetup: !user.firstSetupCompleted };
    } catch (error) {
      // A network outage is not proof that the refresh token is invalid.
      // Preserve credentials so the next app start can retry.
      if (isInvalidSession(error)) {
        await dependencies.clearAccountDataCache(saved.userId).catch(() => undefined);
        await dependencies.tokenStorage.clearSession().catch(() => undefined);
      }
      throw error;
    }
  }

  async function clearLocal(accountId?: string): Promise<void> {
    try {
      await dependencies.clearAccountDataCache(accountId);
    } finally {
      await dependencies.tokenStorage.clearSession();
    }
  }

  async function logout(accountId?: string, accessToken?: string | null): Promise<void> {
    let resolvedAccountId = accountId;
    try {
      const saved = await dependencies.tokenStorage.getToken().catch(() => null);
      resolvedAccountId = resolvedAccountId ?? saved?.userId;
      const refreshToken = saved?.refreshToken;
      if ((saved?.accessToken || accessToken) && refreshToken) {
        await dependencies.authApi.logout({
          refresh_token: refreshToken,
          all_devices: false,
        });
      }
    } catch {
      // The remote revoke is best-effort; local sign-out must still complete.
    } finally {
      await clearLocal(resolvedAccountId).catch(() => undefined);
    }
  }

  return { restore, logout, clearLocal };
}

export const sessionService = createSessionService({
  authApi,
  authService,
  tokenStorage: tokenStorageService,
  profileApi,
  clearAccountDataCache,
});

export const restoreSession = sessionService.restore;
