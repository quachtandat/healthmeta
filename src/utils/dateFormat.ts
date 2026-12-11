/**
 * Formats an ISO calendar date (YYYY-MM-DD) as DD/MM/YYYY for display.
 * Keeps the existing string-based behavior and does not apply timezone conversion.
 */
export function formatDateDisplay(value: string): string {
  return value.split('-').reverse().join('/');
}
