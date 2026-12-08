/** Ephemeral UI data for auth navigation. Passwords and provider tokens are never persisted. */
export const authFlowDraft: {
  email: string;
  fullName: string;
  provider: string;
  identityToken?: string;
  recoveryEmail?: string;
  timezone?: string;
} = {
  email: '',
  fullName: '',
  provider: '',
  identityToken: undefined,
  recoveryEmail: '',
  timezone: 'Asia/Ho_Chi_Minh',
};

export function clearAuthFlowDraft() {
  authFlowDraft.email = '';
  authFlowDraft.fullName = '';
  authFlowDraft.provider = '';
  authFlowDraft.identityToken = undefined;
  authFlowDraft.recoveryEmail = '';
  authFlowDraft.timezone = 'Asia/Ho_Chi_Minh';
}
