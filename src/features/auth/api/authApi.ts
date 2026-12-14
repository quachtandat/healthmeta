import { apiClient } from '../../../services/apiClient';
import type { LoginRequest, LinkProviderRequest, RecoveryRequest, ConfirmRecoveryRequest, RefreshTokenRequest, SocialLoginRequest, RegisterRequest, EmailVerificationRequest, ConfirmEmailVerificationRequest } from '../types/authRequestTypes';
import type { AuthEnvelopeData, AuthTokenResponse, BackendUser, ForgotPasswordResponse, ConfirmRecoveryResponse, RegistrationResponse, EmailVerificationResponse, ConfirmEmailVerificationResponse } from '../types/authResponseTypes';

function mapAuth(data: AuthEnvelopeData): AuthTokenResponse {
  return {
    token: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in, userId: data.user.id },
    user: {
      userId: data.user.id,
      profileId: data.user.profile_id?.trim() || undefined,
      fullName: data.user.email?.split('@')[0] ?? 'HealMata',
      email: data.user.email,
      status: data.user.account_status,
      firstSetupCompleted: data.user.first_setup_completed,
    },
  };
}
export type SessionCheckData = {
  authenticated: boolean;
  email_verified: boolean;
  next_step: 'VERIFY_EMAIL' | 'COMPLETE_PROFILE' | 'READY';
  user: BackendUser;
};
export const register = (request: RegisterRequest) =>
  apiClient.request<RegistrationResponse>('/auth/registrations', { method: 'POST', body: request });
export const sendEmailVerification = (request: EmailVerificationRequest) =>
  apiClient.request<EmailVerificationResponse>('/auth/email-verifications', { method: 'POST', body: request });
export const confirmEmailVerification = (request: ConfirmEmailVerificationRequest) =>
  apiClient.request<ConfirmEmailVerificationResponse>('/auth/email-verifications/confirm', { method: 'POST', body: request });
export const login = async (request: LoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/email', { method: 'POST', body: request }));
export const socialLogin = async (request: SocialLoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/social', { method: 'POST', body: request }));
export const checkSession = () => apiClient.request<SessionCheckData>('/auth/session', { requiresAuth: true });
export const restore = async (request: RefreshTokenRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/session/restore', { method: 'POST', body: request }));
export const linkProvider = (request: LinkProviderRequest) => apiClient.request<{ provider: string; linked_at: string }>('/auth/providers/link', { method: 'POST', body: request, requiresAuth: true });
export const recovery = (request: RecoveryRequest) => apiClient.request<ForgotPasswordResponse>('/auth/recovery', { method: 'POST', body: request });
export const confirmRecovery = (request: ConfirmRecoveryRequest) =>
  apiClient.request<ConfirmRecoveryResponse>('/auth/recoveries/confirm', { method: 'POST', body: request });
export const logout = (request: { refresh_token: string; all_devices: boolean }) =>
  apiClient.request<{ logged_out_at: string }>('/auth/session', { method: 'DELETE', body: request, requiresAuth: true });
export const authHealth = () => apiClient.request<{ status: string }>('/auth/health');
export const authApi = { register, sendEmailVerification, confirmEmailVerification, login, socialLogin, checkSession, restore, linkProvider, recovery, confirmRecovery, logout, authHealth };
