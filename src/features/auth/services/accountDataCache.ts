import { clearAuthFlowDraft } from './authFlowDraft';
import { discardPendingOperations } from '../../medications/pendingOperations';
import { clearPendingWriteKeys } from '../../medications/medicationApi';

/** Clears account-scoped transient data before another session can use it. */
export async function clearAccountDataCache(accountId?: string) {
  clearAuthFlowDraft();
  clearPendingWriteKeys();
  // Do not discard queued operations belonging to other accounts on this device.
  if (accountId) await discardPendingOperations(accountId);
}
