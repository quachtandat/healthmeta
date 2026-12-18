import type { HealthEntry } from './healthEntryStorage';
import { addCalendarDays } from '../utils/healthDemoData';

export type HealthChartPeriod = 'Ngày' | 'Tuần' | 'Tháng' | 'Quý' | 'Năm';

export function buildBloodPressureChart(
  entries: HealthEntry[],
  period: HealthChartPeriod,
  anchorDate: string,
) {
  const chartTo = anchorDate;
  const chartStart = new Date(chartTo + 'T12:00:00Z');

  if (period === 'Tuần') chartStart.setUTCDate(chartStart.getUTCDate() - 6);
  else if (period === 'Tháng') chartStart.setUTCDate(1);
  else if (period === 'Quý') chartStart.setUTCMonth(Math.floor(chartStart.getUTCMonth() / 3) * 3, 1);
  else if (period === 'Năm') chartStart.setUTCMonth(0, 1);

  const chartFrom = chartStart.toISOString().slice(0, 10);
  const chartRows = entries
    .filter(
      (entry) =>
        (entry.metric === 'Huyết áp' || entry.metric === 'Blood pressure') &&
        entry.date >= chartFrom &&
        entry.date <= chartTo &&
        /^\d+\s*\/\s*\d+$/.test(entry.value),
    )
    .slice()
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const chartMinutes = Math.max(1, (Date.parse(chartTo) - Date.parse(chartFrom)) / 60000 + 1439);
  const chartValues = chartRows.flatMap((entry) => entry.value.split('/').map(Number));
  const chartLow = Math.floor(Math.min(50, ...chartValues) / 10) * 10 - 10;
  const chartHigh = Math.ceil(Math.max(140, ...chartValues) / 10) * 10 + 10;
  const chartY = (value: number) => 135 - (100 * (value - chartLow)) / (chartHigh - chartLow);
  const chartPoints = chartRows.map((entry) => {
    const values = entry.value.split('/').map(Number);
    const [hours, mins] = entry.time.split(':').map(Number);
    const offset = (Date.parse(entry.date) - Date.parse(chartFrom)) / 60000 + hours * 60 + mins;
    return {
      entry,
      x: 45 + (250 * offset) / chartMinutes,
      values,
      top: chartY(values[0]),
      bottom: chartY(values[1]),
    };
  });

  return { chartFrom, chartTo, chartRows, chartMinutes, chartLow, chartHigh, chartY, chartPoints };
}

export function buildHealthAnalysis(
  entries: HealthEntry[],
  periodDays: number,
  anchorDate: string,
) {
  const analysisFrom = addCalendarDays(anchorDate, 1 - periodDays);
  const analysisEntries = entries.filter(
    (entry) => entry.answers && entry.date >= analysisFrom && entry.date <= anchorDate,
  );
  const analysisCoveredDays = new Set(analysisEntries.map((entry) => entry.date)).size;
  const analysisAverage = (key: string) => {
    const values = analysisEntries
      .map((entry) => entry.answers?.[key])
      .filter((value) => value !== null && value !== undefined && value !== '')
      .map(Number)
      .filter((value) => Number.isFinite(value));
    return values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
  };
  const analysisSymptomDays = new Set(
    analysisEntries
      .filter((entry) => entry.answers?.symptom && entry.answers.symptom !== 'none')
      .map((entry) => entry.date),
  ).size;
  const analysisFatigueDays = new Set(
    analysisEntries
      .filter((entry) => entry.answers?.symptom === 'fatigue')
      .map((entry) => entry.date),
  ).size;

  return {
    analysisFrom,
    analysisEntries,
    analysisCoveredDays,
    analysisAverage,
    analysisSymptomDays,
    analysisFatigueDays,
  };
}
