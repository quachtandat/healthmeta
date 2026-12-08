import * as SecureStore from 'expo-secure-store';
import type { AuthToken } from '../types/tokenTypes';

const ACCESS_TOKEN_KEY = 'AUTH_ACCESS_TOKEN';
const REFRESH_TOKEN_KEY = 'AUTH_REFRESH_TOKEN';
const EXPIRES_IN_KEY = 'AUTH_EXPIRES_IN';
const USER_ID_KEY = 'AUTH_USER_ID';

export type TokenStorageService = {
  saveAccessToken: (token: string) => Promise<void>;
  saveRefreshToken: (token: string) => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  clearTokens: () => Promise<void>;
  clearSession: () => Promise<void>;
  saveTokenPair: (token: AuthToken) => Promise<void>;
  getTokenPair: () => Promise<AuthToken | null>;
  hasToken: () => Promise<boolean>;
  /** Compatibility aliases used by the Auth Store. */
  getToken: () => Promise<AuthToken | null>;
  saveToken: (token: AuthToken) => Promise<void>;
  clearToken: () => Promise<void>;
};

function safeStorageError(): Error {
  return new Error('Secure token storage is unavailable. Please try again.');
}

export async function saveAccessToken(token: string): Promise<void> {
  try { await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token); }
  catch { throw safeStorageError(); }
}

export async function saveRefreshToken(token: string): Promise<void> {
  try { await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token); }
  catch { throw safeStorageError(); }
}

export async function getAccessToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY); }
  catch { throw safeStorageError(); }
}

export async function getRefreshToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY); }
  catch { throw safeStorageError(); }
}

export async function saveTokenPair(token: AuthToken): Promise<void> {
  try {
    await Promise.all([
      saveAccessToken(token.accessToken),
      saveRefreshToken(token.refreshToken),
      SecureStore.setItemAsync(EXPIRES_IN_KEY, String(token.expiresIn)),
      token.userId ? SecureStore.setItemAsync(USER_ID_KEY, token.userId) : SecureStore.deleteItemAsync(USER_ID_KEY),
    ]);
  } catch {
    await clearTokens().catch(() => undefined);
    throw safeStorageError();
  }
}

export async function getTokenPair(): Promise<AuthToken | null> {
  try {
    const [accessToken, refreshToken, expiresIn, userId] = await Promise.all([
      getAccessToken(),
      getRefreshToken(),
      SecureStore.getItemAsync(EXPIRES_IN_KEY),
      SecureStore.getItemAsync(USER_ID_KEY),
    ]);
    if (!accessToken || !refreshToken || !expiresIn) return null;
    const parsedExpiresIn = Number(expiresIn);
    if (!Number.isFinite(parsedExpiresIn)) return null;
    return { accessToken, refreshToken, expiresIn: parsedExpiresIn, ...(userId ? { userId } : {}) };
  } catch {
    throw safeStorageError();
  }
}

export async function hasToken(): Promise<boolean> {
  return Boolean(await getAccessToken());
}

export async function clearTokens(): Promise<void> {
  const results = await Promise.allSettled([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(EXPIRES_IN_KEY),
    SecureStore.deleteItemAsync(USER_ID_KEY),
  ]);
  if (results.some((result) => result.status === 'rejected')) throw safeStorageError();
}

export async function clearSession(): Promise<void> {
  return clearTokens();
}

export const tokenStorageService: TokenStorageService = {
  saveAccessToken,
  saveRefreshToken,
  getAccessToken,
  getRefreshToken,
  clearTokens,
  clearSession,
  saveTokenPair,
  getTokenPair,
  hasToken,
  getToken: getTokenPair,
  saveToken: saveTokenPair,
  clearToken: clearSession,
};
