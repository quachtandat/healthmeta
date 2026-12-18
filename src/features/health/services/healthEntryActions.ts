import type { HealthEntry } from './healthEntryStorage';

export type HealthMeasurementValidationError = 'empty-value' | 'invalid-time' | 'unit-mismatch' | 'invalid-pressure' | 'invalid-number';

const EXPECTED_UNITS: Record<string, string> = {
  'Blood pressure': 'mmHg',
  'Huyết áp': 'mmHg',
  'Heart rate': 'bpm',
  'Nhịp tim': 'bpm',
  Weight: 'kg',
  'Cân nặng': 'kg',
  Temperature: '°C',
  'Nhiệt độ': '°C',
};

/** Validates a measurement without coupling domain rules to screen alerts. */
export function validateHealthMeasurement(
  value: string,
  metric: string,
  unit: string,
  time: string,
): HealthMeasurementValidationError | null {
  if (!value.trim()) return 'empty-value';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 'invalid-time';
  if (EXPECTED_UNITS[metric] !== unit) return 'unit-mismatch';

  const isPressure = metric === 'Blood pressure' || metric === 'Huyết áp';
  if (isPressure && !/^\d+\s*\/\s*\d+$/.test(value)) return 'invalid-pressure';
  if (!isPressure && !Number.isFinite(Number(value.replace(',', '.')))) return 'invalid-number';
  return null;
}

export function createHealthMeasurementEntry(input: {
  id: string;
  metric: string;
  value: string;
  unit: string;
  time: string;
  source: string;
  date: string;
  actor: string;
}): HealthEntry {
  return { ...input, version: 1 };
}

export function createHealthCheckInEntry(input: {
  id: string;
  answers: Record<string, number | string | null>;
  time: string;
  date: string;
  actor: string;
  isEnglish: boolean;
}): HealthEntry | null {
  if (Object.values(input.answers).every((answer) => answer === null)) return null;
  return {
    id: input.id,
    metric: input.isEnglish ? 'AI check-in' : 'AI hỏi đáp sức khỏe',
    value: input.isEnglish ? 'Health check-in' : 'Lượt hỏi đáp sức khỏe',
    unit: '',
    time: input.time,
    source: input.isEnglish ? 'Self-reported' : 'Tự báo',
    date: input.date,
    actor: input.actor,
    version: 1,
    answers: input.answers,
  };
}

export function amendHealthEntry(
  entry: HealthEntry,
  changes: { value: string; time: string; reason: string; actor: string },
): HealthEntry {
  return {
    ...entry,
    value: changes.value,
    time: changes.time,
    version: entry.version + 1,
    previous: entry,
    reason: changes.reason,
    actor: changes.actor,
  };
}
