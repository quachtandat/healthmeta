import { deleteStoredValue, readStoredValue, writeStoredJson } from '../../utils/secureStorage';
import * as Network from 'expo-network';
import { apiClient, ApiClientError } from '../../services/apiClient';

const STORAGE_KEY = 'HEALMATA_PENDING_MEDICATION_OPERATIONS';
let operationResolvedHandler: ((idempotencyKey: string) => void) | null = null;
export function setOperationResolvedHandler(handler: (idempotencyKey: string) => void) { operationResolvedHandler = handler; }
export type PendingOperation = {
  id: string;
  accountId: string;
  path: string;
  method: 'POST' | 'PATCH';
  body: unknown;
  createdAt: string;
  state: 'pending' | 'conflict';
  /** Secure-storage key holding the idempotency value used for this request. */
  idempotencyStorageKey?: string;
};

async function readAll(): Promise<PendingOperation[]> {
  const raw = await readStoredValue(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as PendingOperation[];
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === 'string' && typeof item.accountId === 'string') : [];
  } catch { return []; }
}

async function writeAll(items: PendingOperation[]) {
  if (!items.length) { await deleteStoredValue(STORAGE_KEY); return; }
  await writeStoredJson(STORAGE_KEY, items);
}

export async function listPendingOperations(accountId: string) {
  return (await readAll()).filter((item) => item.accountId === accountId);
}

export async function hasPendingOperation(accountId: string, path: string, method: 'POST' | 'PATCH', body: unknown) {
  const payload = JSON.stringify(body);
  return (await listPendingOperations(accountId)).some((item) => item.path === path && item.method === method && JSON.stringify(item.body) === payload);
}

export async function enqueuePendingOperation(operation: PendingOperation) {
  const items = await readAll();
  if (!items.some((item) => item.id === operation.id && item.accountId === operation.accountId)) items.push(operation);
  await writeAll(items);
}

export async function resolvePendingOperation(idempotencyKey: string) {
  const items = await readAll();
  const operation = items.find((item) => item.id === idempotencyKey);
  if (operation?.idempotencyStorageKey) {
    await deleteStoredValue(operation.idempotencyStorageKey).catch(() => undefined);
  }
  await writeAll(items.filter((item) => item.id !== idempotencyKey));
}

export async function syncPendingOperations(accountId: string) {
  const state = await Network.getNetworkStateAsync();
  if (!state.isConnected || state.isInternetReachable === false) return { offline: true, synced: 0, conflict: false, remaining: (await listPendingOperations(accountId)).length };
  let synced = 0;
  let conflict = false;
  for (const operation of await listPendingOperations(accountId)) {
    if (operation.state === 'conflict') { conflict = true; break; }
    try {
      await apiClient.request(operation.path, {
        method: operation.method,
        body: operation.body,
        requiresAuth: true,
        headers: { 'Idempotency-Key': operation.id },
      });
      if (operation.idempotencyStorageKey) {
        await deleteStoredValue(operation.idempotencyStorageKey).catch(() => undefined);
      }
      const current = await readAll();
      await writeAll(current.filter((item) => item.id !== operation.id));
      operationResolvedHandler?.(operation.id);
      synced += 1;
    } catch (error) {
      const current = await readAll();
      if (error instanceof ApiClientError && error.code === 'VERSION_CONFLICT') {
        conflict = true;
        await writeAll(current.map((item) => item.id === operation.id ? { ...item, state: 'conflict' } : item));
      }
      break;
    }
  }
  return { offline: false, synced, conflict, remaining: (await listPendingOperations(accountId)).length };
}

export async function discardPendingOperations(accountId: string) {
  const items = await readAll();
  const discarded = items.filter((item) => item.accountId === accountId);
  await Promise.all(discarded.map((item) => item.idempotencyStorageKey ? deleteStoredValue(item.idempotencyStorageKey).catch(() => undefined) : Promise.resolve()));
  await writeAll(items.filter((item) => item.accountId !== accountId));
}

export async function discardPendingOperation(accountId: string, idempotencyKey: string) {
  const items = await readAll();
  const discarded = items.find((item) => item.accountId === accountId && item.id === idempotencyKey);
  if (discarded?.idempotencyStorageKey) await deleteStoredValue(discarded.idempotencyStorageKey).catch(() => undefined);
  await writeAll(items.filter((item) => !(item.accountId === accountId && item.id === idempotencyKey)));
}

export async function clearAllPendingOperations() {
  const items = await readAll();
  await Promise.all(items.map((item) => item.idempotencyStorageKey ? deleteStoredValue(item.idempotencyStorageKey).catch(() => undefined) : Promise.resolve()));
  await deleteStoredValue(STORAGE_KEY);
}
