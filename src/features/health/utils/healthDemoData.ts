/**
 * Shared fixture generator for the health and AI-report prototype flows.
 *
 * Both screens use the same sample answers and 180-day timeline while keeping
 * their own date anchor and screen-specific record model.
 */
export type HealthDemoAnswers = Record<string, number | string | null> & {
  feeling: number;
  sleepHours: number;
  sleepQuality: number;
  activityMinutes: number;
  stress: number;
  symptom: string;
  severity: number | null;
};

export function createHealthDemoRecords(actor: string, baseDate: string) {
  const rows: {
    id: string;
    metric: string;
    value: string;
    unit: string;
    date: string;
    time: string;
    source: string;
    actor: string;
    sample: true;
    answers: HealthDemoAnswers;
  }[] = [];

  for (let index = 0; index < 180; index += 1) {
    if (index % 13 === 0 && index < 177) continue;

    rows.push({
      id: `AI-DEMO-MAI-${index}`,
      metric: 'AI hỏi đáp',
      value: 'Lượt hỏi đáp sức khỏe',
      unit: '',
      date: addCalendarDays(baseDate, index - 179),
      time: '20:30',
      source: 'Dữ liệu mẫu',
      actor,
      sample: true,
      answers: createHealthDemoAnswers(index),
    });
  }

  return rows;
}

export function addCalendarDays(date: string, offset: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

function createHealthDemoAnswers(index: number): HealthDemoAnswers {
  const stress = 1 + ((index * 3 + Math.floor(index / 8)) % 5);
  const sleepHours = 5 + ((index + Math.floor(index / 7)) % 5);
  const symptom = index % 5 === 0 ? 'headache' : index % 9 === 0 ? 'fatigue' : 'none';

  return {
    feeling: 2 + index % 4,
    sleepHours,
    sleepQuality: 2 + index % 4,
    activityMinutes: [0, 15, 30, 45, 60][index % 5],
    stress,
    symptom,
    severity: symptom === 'none' ? null : 1 + index % 3,
  };
}
