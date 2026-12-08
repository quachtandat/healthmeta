import { Platform } from 'react-native';
import { authApi } from '../api/authApi';
import type { AuthTokenResponse } from '../types/authResponseTypes';
import type { AuthToken } from '../types/tokenTypes';
import type { AuthUser } from '../types/userTypes';

export type LoginCredentials = { email: string; password: string };
export type RegisterInput = { fullName: string; email?: string; password: string; confirmPassword?: string };
export type AuthService = {
  login: (credentials: LoginCredentials) => Promise<AuthTokenResponse>;
  socialLogin: (provider: 'google' | 'facebook', identityToken: string) => Promise<AuthTokenResponse>;
  restore: (refreshToken: string) => Promise<AuthTokenResponse>;
  linkProvider: (provider: 'google' | 'facebook', identityToken: string) => Promise<void>;
  recovery: (email: string) => Promise<void>;
};

const platform: 'ios' | 'android' | 'web' = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';

export const authService: AuthService = {
  login: (credentials) => authApi.login({ ...credentials, platform }),
  socialLogin: (provider, identity_token) => authApi.socialLogin({ provider, identity_token, platform }),
  restore: (refresh_token) => authApi.restore({ refresh_token }),
  async linkProvider(provider, identity_token) { await authApi.linkProvider({ provider, identity_token }); },
  async recovery(email) { await authApi.recovery({ email }); },
};

export function toAuthUser(result: AuthTokenResponse): AuthUser { return result.user; }
export function getToken(result: AuthTokenResponse): AuthToken { return result.token; }
