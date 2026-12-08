import { clearAuthFlowDraft } from './authFlowDraft';
import { clearAllPendingOperations } from '../../medications/pendingOperations';
import { clearPendingWriteKeys } from '../../medications/medicationApi';

/** Clears account-scoped transient data before another session can use it. */
export async function clearAccountDataCache() {
  clearAuthFlowDraft();
  clearPendingWriteKeys();
  await clearAllPendingOperations();
}
