/** Ephemeral UI data for auth navigation. Passwords and provider tokens are never persisted. */
export const authFlowDraft: {
  email: string;
  fullName: string;
  provider: string;
  identityToken?: string;
  recoveryEmail?: string;
} = {
  email: '',
  fullName: '',
  provider: '',
  identityToken: undefined,
  recoveryEmail: '',
};

export function clearAuthFlowDraft() {
  authFlowDraft.email = '';
  authFlowDraft.fullName = '';
  authFlowDraft.provider = '';
  authFlowDraft.identityToken = undefined;
  authFlowDraft.recoveryEmail = '';
}
