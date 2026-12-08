export type LoginRequest = { email: string; password: string; platform: 'ios' | 'android' | 'web' };
export type SocialLoginRequest = { provider: 'google' | 'facebook'; identity_token: string; platform: 'ios' | 'android' | 'web' };
export type LinkProviderRequest = { provider: 'google' | 'facebook'; identity_token: string };
export type RefreshTokenRequest = { refresh_token: string };
export type RecoveryRequest = { email: string };
