import { Platform } from 'react-native';
import { authApi } from '../api/authApi';
import type { AuthTokenResponse, RegistrationResponse, EmailVerificationResponse, ConfirmEmailVerificationResponse, RecoveryConfirmResponse } from '../types/authResponseTypes';
import type { AuthToken } from '../types/tokenTypes';
import type { AuthUser } from '../types/userTypes';

export type LoginCredentials = { email: string; password: string };
export type RegisterInput = { fullName?: string; email: string; password: string };
export type AuthService = {
  login: (credentials: LoginCredentials) => Promise<AuthTokenResponse>;
  register: (input: RegisterInput) => Promise<RegistrationResponse>;
  sendEmailVerification: (email: string) => Promise<EmailVerificationResponse>;
  confirmEmailVerification: (email: string, code: string) => Promise<ConfirmEmailVerificationResponse>;
  socialLogin: (provider: 'google', identityToken: string) => Promise<AuthTokenResponse>;
  restore: (refreshToken: string) => Promise<AuthTokenResponse>;
  linkProvider: (provider: 'google', identityToken: string) => Promise<void>;
  recovery: (email: string) => Promise<void>;
  confirmRecovery: (email: string, code: string, newPassword: string) => Promise<RecoveryConfirmResponse>;
};

const platform: 'ios' | 'android' | 'web' = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';

export const authService: AuthService = {
  login: (credentials) => authApi.login({ ...credentials, platform }),
  register: ({ fullName, email, password }) => authApi.register({
    email: email.trim().toLowerCase(),
    password,
    ...(fullName?.trim() ? { full_name: fullName.trim() } : {}),
  }),
  sendEmailVerification: (email) => authApi.sendEmailVerification({ email: email.trim().toLowerCase() }),
  confirmEmailVerification: (email, code) => authApi.confirmEmailVerification({ email: email.trim().toLowerCase(), code }),
  socialLogin: (provider, identityToken) => authApi.socialLogin({ provider, identity_token: identityToken, platform }),
  restore: (refresh_token) => authApi.restore({ refresh_token }),
  async linkProvider(provider, identity_token) { await authApi.linkProvider({ provider, identity_token }); },
  async recovery(email) { await authApi.recovery({ email: email.trim().toLowerCase() }); },
  confirmRecovery: (email, code, newPassword) => authApi.confirmRecovery({
    email: email.trim().toLowerCase(), code, new_password: newPassword,
  }),
};

export function toAuthUser(result: AuthTokenResponse): AuthUser { return result.user; }
export function getToken(result: AuthTokenResponse): AuthToken { return result.token; }
