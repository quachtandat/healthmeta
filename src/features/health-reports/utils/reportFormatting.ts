export function formatReportDate(value: string, english: boolean): string {
  const [year, month, day] = value.split('-');
  return english ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
}

export function formatReportNumber(value: number | null, english: boolean): string {
  return value === null ? '—' : value.toFixed(1).replace('.', english ? '.' : ',');
}
