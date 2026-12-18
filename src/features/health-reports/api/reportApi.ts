import * as Crypto from 'expo-crypto';
import { apiClient, ApiClientError } from '../../../services/apiClient';
import { deleteStoredValue, readStoredJson, writeStoredJson } from '../../../utils/secureStorage';

export type BackendReportStatus = 'QUEUED' | 'GENERATING' | 'VALIDATING' | 'READY' | 'FAILED';
export type BackendReportListItem = {
  report_id: string;
  period_days: number;
  from_date: string;
  to_date: string;
  status: BackendReportStatus;
  default_locale: 'vi' | 'en';
  include_health: boolean;
  include_medication: boolean;
  created_at: string;
  completed_at?: string | null;
};
export type BackendReportDetail = BackendReportListItem & {
  profile_id?: string;
  locale?: 'vi' | 'en';
  operation_id?: string;
  snapshot?: unknown;
  sections?: Record<string, unknown>;
  provenance?: Record<string, unknown>;
  error_code?: string | null;
  error_message?: string | null;
  [key: string]: unknown;
};
export type CreateBackendReportInput = {
  period_days: number;
  end_date: string;
  locale: 'vi' | 'en';
  scope: { health: true; medication: boolean };
};
export type CreateBackendReportResult = {
  operation_id: string;
  report_id: string;
  profile_id: string;
  status: BackendReportStatus;
  period_days: number;
  from_date: string;
  to_date: string;
  locale: 'vi' | 'en';
};

const profileReportsPath = (profileId: string) => `profiles/${encodeURIComponent(profileId)}/reports`;

function fingerprint(value: unknown) {
  const source = JSON.stringify(value) ?? String(value);
  const seeds = [2166136261, 2246822519, 3266489917, 668265263];
  return seeds.map((seed) => {
    let hash = seed;
    for (let index = 0; index < source.length; index += 1) {
      hash ^= source.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }).join('');
}

async function withReportIdempotency<T>(
  profileId: string,
  operation: string,
  payload: unknown,
  send: (key: string) => Promise<T>,
) {
  const storageKey = `HEALMATA_REPORT_OPERATION_${profileId}_${operation}`;
  const payloadFingerprint = fingerprint(payload);
  const previous = await readStoredJson(storageKey, null as { key: string; fingerprint: string } | null);
  const key = previous?.fingerprint === payloadFingerprint ? previous.key : Crypto.randomUUID();
  await writeStoredJson(storageKey, { key, fingerprint: payloadFingerprint });
  try {
    const result = await send(key);
    await deleteStoredValue(storageKey).catch(() => undefined);
    return result;
  } catch (error) {
    const ambiguous = error instanceof ApiClientError && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT_ERROR');
    if (!ambiguous) await deleteStoredValue(storageKey).catch(() => undefined);
    throw error;
  }
}

export const reportApi = {
  create(profileId: string, input: CreateBackendReportInput) {
    return withReportIdempotency(profileId, 'create', input, (key) =>
      apiClient.request<CreateBackendReportResult>(profileReportsPath(profileId), {
        method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body: input,
      }),
    );
  },
  list(profileId: string, cursor?: string) {
    const query = new URLSearchParams({ limit: '20' });
    if (cursor) query.set('cursor', cursor);
    return apiClient.request<{ items: BackendReportListItem[]; next_cursor: string | null; has_more: boolean }>(
      `${profileReportsPath(profileId)}?${query.toString()}`,
      { requiresAuth: true },
    );
  },
  get(profileId: string, reportId: string, locale: 'vi' | 'en') {
    return apiClient.request<BackendReportDetail>(
      `${profileReportsPath(profileId)}/${encodeURIComponent(reportId)}?locale=${locale}`,
      { requiresAuth: true },
    );
  },
  retry(profileId: string, reportId: string) {
    return withReportIdempotency(profileId, `retry-${reportId}`, {}, (key) =>
      apiClient.request<{ operation_id?: string; report_id: string; status: BackendReportStatus }>(
        `${profileReportsPath(profileId)}/${encodeURIComponent(reportId)}/retry`,
        { method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body: {} },
      ),
    );
  },
  getFileHTML(profileId: string, reportId: string, locale: 'vi' | 'en') {
    return apiClient.request<string>(
      `${profileReportsPath(profileId)}/${encodeURIComponent(reportId)}/file?locale=${locale}`,
      { requiresAuth: true, responseType: 'text', headers: { Accept: 'text/html' } },
    );
  },
};
