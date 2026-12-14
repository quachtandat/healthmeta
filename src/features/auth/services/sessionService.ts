import type { AuthToken } from '../types/tokenTypes';
import type { AuthUser } from '../types/userTypes';
import { authService, getToken } from './authService';
import { tokenStorageService } from './tokenStorageService';
import { authApi } from '../api/authApi';
import { profileApi } from '../api/profileApi';

export type RestoredSession = { token: AuthToken; user: AuthUser; requiresFirstSetup: boolean };

export async function restoreSession(): Promise<RestoredSession | null> {
  try {
    const saved = await tokenStorageService.getTokenPair();
    if (!saved) return null;

    let token = saved;
    let user: AuthUser;
    if (saved.accessToken) {
      const session = await authApi.checkSession();
      token = (await tokenStorageService.getTokenPair()) ?? saved;
      user = {
        userId: session.user.id,
        email: session.user.email,
        fullName: session.user.email?.split('@')[0] ?? 'HealMata',
        status: session.user.account_status,
        firstSetupCompleted: session.user.first_setup_completed,
      };
    } else {
      const restored = await authService.restore(saved.refreshToken);
      token = getToken(restored);
      user = restored.user;
      await tokenStorageService.saveToken(token);
    }

    const profiles = await profileApi.list();
    const primary = profiles.items[0];
    if (primary) user = { ...user, profileId: primary.profile_id, fullName: primary.display_name || user.fullName };
    return { token, user, requiresFirstSetup: !user.firstSetupCompleted };
  } catch {
    await tokenStorageService.clearSession().catch(() => undefined);
    return null;
  }
}
