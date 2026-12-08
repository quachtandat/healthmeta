export type HistoryEvent = {
  id: string;
  type: 'confirmed' | 'amended';
  time: string;
  status: 'taken' | 'not-taken';
  reason?: string;
  createdAt: string;
  actor: string;
};
export type MedicationReceipt = { scheduleId: string; date: string; events: HistoryEvent[] };
