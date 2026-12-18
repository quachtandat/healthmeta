import type { HistoryEvent, MedicationReceipt } from '../types/medicationLogTypes';

export function createMedicationReceiptEvent(input: {
  id: string;
  type: HistoryEvent['type'];
  time: string;
  status: HistoryEvent['status'];
  reason?: string;
  createdAt: string;
  actor: string;
}): HistoryEvent {
  return input;
}

/** Appends an event to the matching schedule/day receipt, preserving other history. */
export function appendMedicationReceiptEvent(
  receipts: MedicationReceipt[],
  scheduleId: string,
  date: string,
  event: HistoryEvent,
): MedicationReceipt[] {
  const current = receipts.find((item) => item.scheduleId === scheduleId && item.date === date)
    ?? { scheduleId, date, events: [] };
  return [
    ...receipts.filter((item) => !(item.scheduleId === current.scheduleId && item.date === current.date)),
    { ...current, events: [...current.events, event] },
  ];
}
