import { apiClient } from '../../../services/apiClient';
import type { LoginRequest, LinkProviderRequest, RecoveryRequest, RefreshTokenRequest, SocialLoginRequest } from '../types/authRequestTypes';
import type { AuthEnvelopeData, AuthTokenResponse, ForgotPasswordResponse } from '../types/authResponseTypes';

function mapAuth(data: AuthEnvelopeData): AuthTokenResponse {
  const backendProfileId = data.user.profile_id?.trim();
  const isSeededTestAccount = data.user.email?.trim().toLowerCase() === TEST_ACCOUNT_EMAIL;

  return {
    token: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in, userId: data.user.id },
    user: {
      userId: data.user.id,
      // Profile IDs are resolved through GET /profiles after authentication.
      profileId: data.user.profile_id?.trim() || undefined,
      fullName: data.user.email?.split('@')[0] ?? 'HealMata',
      email: data.user.email,
      status: data.user.account_status,
      firstSetupCompleted: data.user.first_setup_completed,
    },
  };
}

export const login = async (request: LoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/email', { method: 'POST', body: request }));
export const socialLogin = async (request: SocialLoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/social', { method: 'POST', body: request }));
export type SessionCheckData = { authenticated: boolean; email_verified: boolean; next_step: 'VERIFY_EMAIL' | 'COMPLETE_PROFILE' | 'READY'; user: BackendUser };
export const checkSession = () => apiClient.request<SessionCheckData>('/auth/session', { requiresAuth: true });
export const restore = async (request: RefreshTokenRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/session/restore', { method: 'POST', body: request }));
export const linkProvider = (request: LinkProviderRequest) => apiClient.request<{ provider: string; linked_at: string }>('/auth/providers/link', { method: 'POST', body: request, requiresAuth: true });
export const recovery = (request: RecoveryRequest) => apiClient.request<ForgotPasswordResponse>('/auth/recovery', { method: 'POST', body: request });
export const authHealth = () => apiClient.request<{ status: string }>('/auth/health');

export const authApi = { login, socialLogin, checkSession, restore, linkProvider, recovery, authHealth };
