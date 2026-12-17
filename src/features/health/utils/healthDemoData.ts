/**
 * Shared fixture generator for the health and AI-report prototype flows.
 *
 * The caller supplies its own answer type so each screen can keep its existing
 * domain model while reusing the exact same sample timeline and values.
 */
export function createHealthDemoRecords<TAnswers extends object>(
  actor: string,
  baseDate: string,
  createAnswers: (index: number) => TAnswers,
) {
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
    answers: TAnswers;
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
      answers: createAnswers(index),
    });
  }

  return rows;
}

export function addCalendarDays(date: string, offset: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}
