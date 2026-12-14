import type { AuthToken } from './tokenTypes';

export type BackendUser = { id: string; profile_id?: string; email: string | null; account_status: 'active' | 'disabled'; first_setup_completed: boolean };
export type AuthEnvelopeData = { session: { access_token: string; refresh_token: string; token_type: string; expires_in: number }; user: BackendUser };
export type AuthTokenResponse = { token: AuthToken; user: { userId: string; profileId?: string; fullName: string; email: string | null; status: 'active' | 'disabled'; firstSetupCompleted: boolean } };
export type MeResponse = AuthTokenResponse['user'];
export type ForgotPasswordResponse = { delivery_channel: string; resend_available_in_seconds: number };
export type RecoveryConfirmResponse = { email: string; sessions_revoked: boolean };
export type LogoutResponse = { logged_out_at: string };
export type RegistrationResponse = { email: string; verification_required: boolean };
export type EmailVerificationResponse = { delivery_channel: string; resend_available_in_seconds: number };
export type ConfirmEmailVerificationResponse = { email: string; verified: boolean };
export type VerifyResetOtpResponse = never;
export type ResetPasswordResponse = never;
