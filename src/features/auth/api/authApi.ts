import { apiClient } from '../../../services/apiClient';
import type { LoginRequest, LinkProviderRequest, RecoveryRequest, RefreshTokenRequest, SocialLoginRequest } from '../types/authRequestTypes';
import type { AuthEnvelopeData, AuthTokenResponse, ForgotPasswordResponse } from '../types/authResponseTypes';

const TEST_ACCOUNT_EMAIL = 'test@example.com';
const TEST_ACCOUNT_PROFILE_ID =
  process.env.EXPO_PUBLIC_TEST_PROFILE_ID ?? 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

function mapAuth(data: AuthEnvelopeData): AuthTokenResponse {
  const backendProfileId = data.user.profile_id?.trim();
  const isSeededTestAccount = data.user.email?.trim().toLowerCase() === TEST_ACCOUNT_EMAIL;

  return {
    token: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in, userId: data.user.id },
    user: {
      userId: data.user.id,
      // Prefer the profile ID returned by backend. The fallback is restricted to
      // the documented seeded test account; account/user ID is never treated as profile ID.
      profileId: backendProfileId || (isSeededTestAccount ? TEST_ACCOUNT_PROFILE_ID : undefined),
      fullName: data.user.email?.split('@')[0] ?? 'HealMata',
      email: data.user.email,
      status: data.user.account_status,
      firstSetupCompleted: data.user.first_setup_completed,
    },
  };
}

export const login = async (request: LoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/email', { method: 'POST', body: request }));
export const socialLogin = async (request: SocialLoginRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/sign-in/social', { method: 'POST', body: request }));
export const restore = async (request: RefreshTokenRequest) => mapAuth(await apiClient.request<AuthEnvelopeData>('/auth/session/restore', { method: 'POST', body: request }));
export const linkProvider = (request: LinkProviderRequest) => apiClient.request<{ provider: string; linked_at: string }>('/auth/providers/link', { method: 'POST', body: request, requiresAuth: true });
export const recovery = (request: RecoveryRequest) => apiClient.request<ForgotPasswordResponse>('/auth/recovery', { method: 'POST', body: request });
export const authHealth = () => apiClient.request<{ status: string }>('/auth/health');

export const authApi = { login, socialLogin, restore, linkProvider, recovery, authHealth };
