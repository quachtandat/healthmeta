export type Answers = {
  feeling?: number;
  sleepHours?: number;
  sleepQuality?: number;
  activityMinutes?: number;
  stress?: number;
  symptom?: string;
  severity?: number | null;
};

export type HealthEntry = {
  id: string;
  metric: string;
  value: string;
  unit: string;
  date: string;
  time: string;
  source: string;
  actor: string;
  sample?: boolean;
  answers?: Answers;
};

export type DailyPoint = {
  date: string;
  answers: Answers;
  symptoms: string[];
};

export type Aggregate = {
  from: string;
  to: string;
  days: number;
  records: number;
  covered: number;
  sampleCount: number;
  sleep: number | null;
  sleepCount: number;
  headaches: number;
  fatigue: number;
  cooccurrence: number;
  score: number | null;
  categoryScores: (number | null)[];
  daily: DailyPoint[];
};

export type ReportSnapshot = {
  id: string;
  createdAt: string;
  subjectId: string;
  subjectName: string;
  periodDays: number;
  from: string;
  to: string;
  timezone: string;
  scope: { health: boolean; medication: boolean };
  snapshot: HealthEntry[];
  ai: Aggregate;
  previous: Aggregate;
  aiVersion: string;
  status: 'ready' | 'processing' | 'failed';
  backend?: {
    status: 'QUEUED' | 'GENERATING' | 'VALIDATING' | 'READY' | 'FAILED';
    operationId?: string;
    sections?: Record<string, unknown>;
    snapshot?: unknown;
    provenance?: Record<string, unknown>;
    errorCode?: string | null;
    errorMessage?: string | null;
    locale?: 'vi' | 'en';
  };
  medicineSnapshot?: {
    schedules: { name: string; time: string }[];
    history: { date: string; status: string }[];
  };
};

export type ReportMode = 'analysis' | 'preview' | 'configure' | 'reports' | 'detail' | 'share';
