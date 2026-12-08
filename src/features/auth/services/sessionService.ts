import type { AuthToken } from '../types/tokenTypes';
import type { AuthUser } from '../types/userTypes';
import { authService, getToken } from './authService';
import { tokenStorageService } from './tokenStorageService';

export type RestoredSession = { token: AuthToken; user: AuthUser; requiresFirstSetup: boolean };

export async function restoreSession(): Promise<RestoredSession | null> {
  try {
    const saved = await tokenStorageService.getTokenPair();
    if (!saved) return null;
    const result = await authService.restore(saved.refreshToken);
    await tokenStorageService.saveToken(getToken(result));
    return { token: result.token, user: result.user, requiresFirstSetup: !result.user.firstSetupCompleted };
  } catch {
    await tokenStorageService.clearSession().catch(() => undefined);
    return null;
  }
}
