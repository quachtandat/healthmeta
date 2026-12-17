import type { Aggregate, Answers, DailyPoint, HealthEntry } from '../types/reportTypes';

export function average(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((value): value is number =>
    typeof value === 'number' && Number.isFinite(value),
  );
  return valid.length
    ? valid.reduce((sum, value) => sum + value, 0) / valid.length
    : null;
}

export function dailyValues(snapshot: HealthEntry[]): DailyPoint[] {
  const byDate = new Map<string, DailyPoint>();

  snapshot
    .filter((record) => record.answers)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .forEach((record) => {
      const day = byDate.get(record.date) || {
        date: record.date,
        answers: {},
        symptoms: [],
      };

      Object.entries(record.answers || {}).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          (day.answers as unknown as Record<string, unknown>)[key] = value;
        }
      });

      const symptom = record.answers?.symptom;
      if (symptom && symptom !== 'none' && !day.symptoms.includes(symptom)) {
        day.symptoms.push(symptom);
      }

      byDate.set(record.date, day);
    });

  return [...byDate.values()];
}

/**
 * Keeps the existing prototype aggregation formulas unchanged.
 */
export function aggregate(
  snapshot: HealthEntry[],
  from: string,
  to: string,
  days: number,
): Aggregate {
  const daily = dailyValues(snapshot);
  const answerRows = snapshot.filter((record) => record.answers);
  const avg = (key: keyof Answers) =>
    average(daily.map((day) => day.answers[key] as number | undefined));

  const categoryScores = [
    average(daily.map((day) =>
      typeof day.answers.sleepQuality === 'number'
        ? (day.answers.sleepQuality - 1) * 25
        : null,
    )),
    average(daily.map((day) =>
      typeof day.answers.activityMinutes === 'number'
        ? Math.min(100, day.answers.activityMinutes / 30 * 100)
        : null,
    )),
    average(daily.map((day) =>
      typeof day.answers.feeling === 'number'
        ? (day.answers.feeling - 1) * 25
        : null,
    )),
    average(daily.map((day) =>
      typeof day.answers.stress === 'number'
        ? (5 - day.answers.stress) * 25
        : null,
    )),
  ];

  return {
    from,
    to,
    days,
    daily,
    records: answerRows.length,
    covered: daily.length,
    sampleCount: answerRows.filter((row) => row.sample).length,
    sleep: avg('sleepHours'),
    sleepCount: daily.filter((day) => typeof day.answers.sleepHours === 'number').length,
    headaches: daily.filter((day) => day.symptoms.includes('headache')).length,
    fatigue: daily.filter((day) => day.symptoms.includes('fatigue')).length,
    cooccurrence: new Set(
      answerRows
        .filter((row) =>
          row.answers?.symptom &&
          row.answers.symptom !== 'none' &&
          (row.answers.stress || 0) >= 4,
        )
        .map((row) => row.date),
    ).size,
    categoryScores,
    score: categoryScores.every((value) => value !== null)
      ? Math.round(average(categoryScores) || 0)
      : null,
  };
}
