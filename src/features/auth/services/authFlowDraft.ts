/** Ephemeral UI data for auth navigation. Passwords and provider tokens are never written to persistent storage here. */
export const authFlowDraft: { email: string; fullName: string; provider: string; identityToken?: string } = {
  email: '',
  fullName: '',
  provider: '',
  identityToken: undefined,
};

export function clearAuthFlowDraft() {
  authFlowDraft.email = '';
  authFlowDraft.fullName = '';
  authFlowDraft.provider = '';
  authFlowDraft.identityToken = undefined;
}
