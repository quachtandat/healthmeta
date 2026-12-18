import { deleteStoredValue, readStoredJson, writeStoredJson } from '../../../utils/secureStorage';
import { createHealthDemoRecords } from '../utils/healthDemoData';
import { healthEntriesStorageKey } from '../storageKeys';

export type HealthEntry = {
  id: string;
  metric: string;
  value: string;
  unit: string;
  time: string;
  source: string;
  date: string;
  actor: string;
  version: number;
  sample?: boolean;
  answers?: Record<string, number | string | null>;
  previous?: HealthEntry;
  reason?: string;
};

export type HealthCheckInDraft = {
  answers?: Record<string, number | string | null>;
  index?: number;
  time?: string;
  sessionId?: string;
  version?: number;
  answeredCount?: number;
  totalActiveQuestions?: number;
  readyForReview?: boolean;
  locale?: 'vi' | 'en';
};

const PROTOTYPE_DATE = '2026-10-28';
const draftStorageKey = (profileId: string) => `HEALMATA_HEALTH_DRAFT_${profileId}`;

function createPrototypeAIRecords(actor: string): HealthEntry[] {
  return createHealthDemoRecords(actor, PROTOTYPE_DATE).map((record) => ({
    ...record,
    version: 1,
  }));
}

/** Reads persisted health entries without applying prototype sample initialization. */
export async function readStoredHealthEntries(profileId: string): Promise<HealthEntry[] | null> {
  return readStoredJson(healthEntriesStorageKey(profileId), null as HealthEntry[] | null);
}

/**
 * Loads a profile's health entries and check-in draft.
 * Keeps the prototype's existing normalization, sample restoration and ordering.
 */
export async function loadHealthEntries(
  profileId: string,
  actor: string,
  includePrototypeSamples = true,
): Promise<{ entries: HealthEntry[]; draft: HealthCheckInDraft | null }> {
  const [parsed, draft] = await Promise.all([
    readStoredJson(healthEntriesStorageKey(profileId), [] as Partial<HealthEntry>[]),
    readStoredJson(draftStorageKey(profileId), null as HealthCheckInDraft | null),
  ]);
  const normalized = Array.isArray(parsed)
    ? parsed.map((entry) => ({
        ...entry,
        id: entry.id || String(Date.now()),
        metric: entry.metric || 'Sức khỏe',
        value: entry.value || '',
        unit: entry.unit || '',
        time: entry.time || '—',
        source: entry.source || 'Tự báo',
        date: entry.date || new Date().toISOString().slice(0, 10),
        actor: entry.actor || '—',
        version: entry.version || 1,
      }))
    : [];

  if (!includePrototypeSamples) {
    const entries = normalized as HealthEntry[];
    return { entries, draft };
  }

  // Restore the complete AI sample history from the mentor prototype (180-day range, 166 rows).
  const userEntries = normalized.filter((entry) => !entry.id.startsWith('AI-DEMO-MAI-'));
  const baseEntries: HealthEntry[] = userEntries.length
    ? userEntries
    : [
        {
          id: 'h1',
          metric: 'Huyết áp',
          value: '118 / 76',
          unit: 'mmHg',
          date: PROTOTYPE_DATE,
          time: '07:30',
          source: 'Tự nhập',
          actor: actor || 'Ngọc Mai',
          version: 1,
        },
        {
          id: 'h2',
          metric: 'Cảm nhận',
          value: 'Bình thường',
          unit: '',
          date: PROTOTYPE_DATE,
          time: '08:15',
          source: 'Tự báo',
          actor: actor || 'Ngọc Mai',
          version: 1,
        },
      ];
  const aiSamples = normalized.some((entry) => entry.id.startsWith('AI-DEMO-MAI-'))
    ? normalized.filter((entry) => entry.id.startsWith('AI-DEMO-MAI-'))
    : createPrototypeAIRecords(actor || 'Ngọc Mai');
  const entries = [...baseEntries, ...aiSamples].sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );

  if (
    entries.length !== normalized.length ||
    entries.some((entry, index) => entry.id !== normalized[index]?.id)
  ) {
    await saveHealthEntries(profileId, entries);
  }

  return {
    entries,
    draft,
  };
}

export async function saveHealthEntries(
  profileId: string,
  entries: HealthEntry[],
): Promise<void> {
  await writeStoredJson(healthEntriesStorageKey(profileId), entries);
}

export async function saveHealthCheckInDraft(
  profileId: string,
  draft: HealthCheckInDraft,
): Promise<void> {
  await writeStoredJson(draftStorageKey(profileId), draft);
}

export async function clearHealthCheckInDraft(profileId: string): Promise<void> {
  await deleteStoredValue(draftStorageKey(profileId));
}
