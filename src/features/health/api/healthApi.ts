import { apiClient, ApiClientError } from '../../../services/apiClient';
import { deleteStoredValue, readStoredJson, writeStoredJson } from '../../../utils/secureStorage';

export type HealthLocale = 'vi' | 'en';
export type HealthApiQuestionOption = { code?: string; numeric_value?: number; label: string };
export type HealthApiQuestion = {
  question_id: string;
  prompt: string;
  input_type: string;
  options?: HealthApiQuestionOption[];
};
export type HealthApiAnswer = {
  question_id: string;
  answer_code?: string | null;
  answer_label?: string | null;
  label?: string | null;
  numeric_value?: number | null;
  skipped?: boolean;
  [key: string]: unknown;
};
export type CheckInSession = {
  session_id: string;
  profile_id: string;
  status: 'DRAFT' | 'SUBMITTED' | 'SKIPPED' | string;
  version: number;
  locale: HealthLocale;
  answered_count: number;
  total_active_questions: number;
  ready_for_review: boolean;
  next_question: HealthApiQuestion | null;
  answers: HealthApiAnswer[];
  [key: string]: unknown;
};
export type HealthRecord = {
  id: string;
  profile_id: string;
  record_type: 'MEASUREMENT' | 'CHECK_IN' | string;
  metric_type?: 'BLOOD_PRESSURE' | 'HEART_RATE' | 'WEIGHT' | 'TEMPERATURE' | string;
  value_primary?: number | null;
  value_secondary?: number | null;
  unit?: string;
  recorded_for_at?: string;
  reported_at?: string;
  recorded_at?: string;
  created_at?: string;
  version: number;
  answers?: HealthApiAnswer[];
  note?: string;
  revisions?: Array<Record<string, unknown>>;
  [key: string]: unknown;
};
export type HealthAnalysis = {
  period_days: number;
  from_date: string;
  to_date: string;
  answered_days: number;
  tracking_score?: { value?: number; is_demo_metric?: boolean } | number | null;
  daily_checkin_series: Array<Record<string, unknown>>;
  measurement_series: Array<Record<string, unknown>>;
  period_comparison?: Record<string, unknown>;
  [key: string]: unknown;
};

export function createHealthIdempotencyKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });
}
const profilePath = (profileId: string) => `profiles/${encodeURIComponent(profileId)}`;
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
async function withIdempotency<T>(
  profileId: string,
  operation: string,
  payload: unknown,
  send: (key: string) => Promise<T>,
): Promise<T> {
  const storageKey = `HEALMATA_HEALTH_OPERATION_${profileId}_${operation}`;
  const payloadFingerprint = fingerprint(payload);
  const previous = await readStoredJson(storageKey, null as { key: string; fingerprint: string } | null);
  const key = previous?.fingerprint === payloadFingerprint ? previous.key : createHealthIdempotencyKey();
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

export const healthApi = {
  createCheckIn(profileId: string, locale: HealthLocale) {
    const body = { locale };
    return withIdempotency(profileId, 'check-in-create', body, (key) =>
      apiClient.request<CheckInSession>(`${profilePath(profileId)}/check-ins`, {
        method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body,
      }),
    );
  },
  getCheckIn(profileId: string, sessionId: string, locale: HealthLocale) {
    return apiClient.request<CheckInSession>(
      `${profilePath(profileId)}/check-ins/${encodeURIComponent(sessionId)}?locale=${locale}`,
      { requiresAuth: true },
    );
  },
  answerCheckIn(profileId: string, sessionId: string, input: {
    question_id: string; answer_code?: string; numeric_value?: number; skipped: boolean;
    expected_version: number; locale: HealthLocale;
  }) {
    return withIdempotency(profileId, `check-in-answer-${sessionId}-${input.question_id}`, input, (key) =>
      apiClient.request<CheckInSession>(
        `${profilePath(profileId)}/check-ins/${encodeURIComponent(sessionId)}/answers`,
        { method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body: input },
      ),
    );
  },
  submitCheckIn(profileId: string, sessionId: string, expectedVersion: number, locale: HealthLocale, reportedAt?: string) {
    const body = { expected_version: expectedVersion, ...(reportedAt ? { reported_at: reportedAt } : {}), locale };
    return withIdempotency(profileId, `check-in-submit-${sessionId}`, body, (key) =>
      apiClient.request<{
        operation_id: string; session_id: string; profile_id: string; status: string;
        session_version: number; health_record_id: string | null; record_version: number | null;
        reported_at: string; answered_count: number;
      }>(`${profilePath(profileId)}/check-ins/${encodeURIComponent(sessionId)}/submit`, {
        method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body,
      }),
    );
  },
  createMeasurement(profileId: string, input: {
    metric_type: string; value_primary: number; value_secondary?: number; unit: string;
    recorded_for_at: string; note?: string;
  }) {
    return withIdempotency(profileId, 'measurement-create', input, (key) =>
      apiClient.request<HealthRecord>(`${profilePath(profileId)}/health-records`, {
        method: 'POST', requiresAuth: true, headers: { 'Idempotency-Key': key }, body: input,
      }),
    );
  },
  listRecords(profileId: string, input: {
    recordType?: string; metricType?: string; from?: string; to?: string; cursor?: string; limit?: number;
  } = {}) {
    const query = new URLSearchParams();
    if (input.recordType) query.set('record_type', input.recordType);
    if (input.metricType) query.set('metric_type', input.metricType);
    if (input.from) query.set('from', input.from);
    if (input.to) query.set('to', input.to);
    if (input.cursor) query.set('cursor', input.cursor);
    query.set('limit', String(input.limit ?? 100));
    return apiClient.request<{ items: HealthRecord[]; next_cursor: string | null; has_more: boolean }>(
      `${profilePath(profileId)}/health-records?${query.toString()}`, { requiresAuth: true },
    );
  },
  getRecord(profileId: string, recordId: string, locale: HealthLocale) {
    return apiClient.request<HealthRecord>(
      `${profilePath(profileId)}/health-records/${encodeURIComponent(recordId)}?locale=${locale}`,
      { requiresAuth: true },
    );
  },
  amendMeasurement(profileId: string, recordId: string, input: {
    expected_version: number; value_primary: number; value_secondary?: number; reason: string;
  }) {
    return apiClient.request<HealthRecord>(
      `${profilePath(profileId)}/health-records/${encodeURIComponent(recordId)}`,
      { method: 'PATCH', requiresAuth: true, body: input },
    );
  },
  getAnalysis(profileId: string, periodDays: number, endDate: string, locale: HealthLocale) {
    const query = new URLSearchParams({ period_days: String(periodDays), end_date: endDate, locale });
    return apiClient.request<HealthAnalysis>(`${profilePath(profileId)}/analysis?${query.toString()}`, { requiresAuth: true });
  },
};

export function mapHealthRecord(record: HealthRecord, locale: HealthLocale, actor: string) {
  const recordedAt = record.recorded_for_at || record.reported_at || record.recorded_at || record.created_at || new Date().toISOString();
  const date = new Date(recordedAt);
  const metricLabels: Record<string, { vi: string; en: string }> = {
    BLOOD_PRESSURE: { vi: 'Huyết áp', en: 'Blood pressure' },
    HEART_RATE: { vi: 'Nhịp tim', en: 'Heart rate' },
    WEIGHT: { vi: 'Cân nặng', en: 'Weight' },
    TEMPERATURE: { vi: 'Nhiệt độ', en: 'Temperature' },
  };
  const metric = metricLabels[record.metric_type || '']?.[locale] || (locale === 'vi' ? 'AI hỏi đáp sức khỏe' : 'AI health check-in');
  const value = record.metric_type === 'BLOOD_PRESSURE'
    ? `${record.value_primary ?? ''} / ${record.value_secondary ?? ''}`
    : record.value_primary == null ? (locale === 'vi' ? 'Lượt hỏi đáp sức khỏe' : 'Health check-in') : String(record.value_primary);
  return {
    id: record.id,
    metric,
    value,
    unit: record.unit || '',
    date: Number.isNaN(date.getTime()) ? recordedAt.slice(0, 10) : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(date),
    time: Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date),
    source: locale === 'vi' ? 'Tự nhập' : 'Self-reported',
    actor,
    version: record.version || 1,
    answers: record.answers?.reduce<Record<string, number | string | null>>((result, answer) => {
      result[answer.question_id] = answer.skipped ? null : answer.answer_label ?? answer.label ?? answer.numeric_value ?? answer.answer_code ?? null;
      return result;
    }, {}),
  };
}
