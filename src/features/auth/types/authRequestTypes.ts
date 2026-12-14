export type LoginRequest = { email: string; password: string; platform: 'ios' | 'android' | 'web' };
export type SocialLoginRequest = { provider: 'google'; identity_token: string; platform: 'ios' | 'android' | 'web' };
export type LinkProviderRequest = { provider: 'google'; identity_token: string };
export type RefreshTokenRequest = { refresh_token: string };
export type RecoveryRequest = { email: string };
export type RegisterRequest = { email: string; password: string; full_name?: string };
export type EmailVerificationRequest = { email: string };
export type ConfirmEmailVerificationRequest = { email: string; code: string };
