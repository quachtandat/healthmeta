import * as Crypto from 'expo-crypto';
import { apiClient } from '../../../services/apiClient';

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

export const reportApi = {
  create(profileId: string, input: CreateBackendReportInput) {
    return apiClient.request<CreateBackendReportResult>(profileReportsPath(profileId), {
      method: 'POST',
      requiresAuth: true,
      headers: { 'Idempotency-Key': Crypto.randomUUID() },
      body: input,
    });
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
    return apiClient.request<{ operation_id?: string; report_id: string; status: BackendReportStatus }>(
      `${profileReportsPath(profileId)}/${encodeURIComponent(reportId)}/retry`,
      { method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': Crypto.randomUUID() }, body: {} },
    );
  },
  getFileHTML(profileId: string, reportId: string, locale: 'vi' | 'en') {
    return apiClient.request<string>(
      `${profileReportsPath(profileId)}/${encodeURIComponent(reportId)}/file?locale=${locale}`,
      { requiresAuth: true, responseType: 'text', headers: { Accept: 'text/html' } },
    );
  },
};
