import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors } from '../../theme';

type Answers = { feeling?: number; sleepHours?: number; sleepQuality?: number; activityMinutes?: number; stress?: number; symptom?: string; severity?: number | null };
type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string; sample?: boolean; answers?: Answers };
type DailyPoint = { date: string; answers: Answers; symptoms: string[] };
type Aggregate = { from: string; to: string; days: number; records: number; covered: number; sampleCount: number; sleep: number | null; sleepCount: number; headaches: number; fatigue: number; cooccurrence: number; score: number | null; categoryScores: (number | null)[]; daily: DailyPoint[] };
type ReportSnapshot = { id: string; createdAt: string; subjectId: string; subjectName: string; periodDays: number; from: string; to: string; timezone: string; scope: { health: boolean; medication: boolean }; snapshot: HealthEntry[]; ai: Aggregate; previous: Aggregate; aiVersion: string; status: 'ready' };
type Mode = 'analysis' | 'preview' | 'configure' | 'processing' | 'reports' | 'detail' | 'full' | 'sources' | 'share';
const periods = [3, 7, 30, 60, 90];
const DEMO_DATE = '2026-10-27';
const dateOffset = (date: string, offset: number) => { const value = new Date(date + 'T12:00:00Z'); value.setUTCDate(value.getUTCDate() + offset); return value.toISOString().slice(0, 10); };
const entriesKey = (id: string) => `HEALMATA_HEALTH_${id}`;
const reportsKey = (id: string) => `HEALMATA_REPORTS_${id}`;
const demoSeedKey = (id: string) => `HEALMATA_REPORT_DEMO_SEEDED_${id}`;
const formatDate = (value: string, en: boolean) => { const [year, month, day] = value.split('-'); return en ? `${month}/${day}/${year}` : `${day}/${month}/${year}`; };
const average = (values: (number | null | undefined)[]) => { const valid = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value)); return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null; };
const number = (value: number | null, en: boolean) => value === null ? '—' : value.toFixed(1).replace('.', en ? '.' : ',');
const createDemoEntries = (actor: string): HealthEntry[] => {
  const rows: HealthEntry[] = [];
  for (let index = 0; index < 180; index++) {
    if (index % 13 === 0 && index < 177) continue;
    const stress = 1 + ((index * 3 + Math.floor(index / 8)) % 5);
    const sleepHours = 5 + ((index + Math.floor(index / 7)) % 5);
    const symptom = index % 5 === 0 ? 'headache' : index % 9 === 0 ? 'fatigue' : 'none';
    const answers: Answers = { feeling: 2 + index % 4, sleepHours, sleepQuality: 2 + index % 4, activityMinutes: [0, 15, 30, 45, 60][index % 5], stress, symptom, severity: symptom === 'none' ? null : 1 + index % 3 };
    rows.push({ id: `AI-DEMO-MAI-${index}`, metric: 'AI hỏi đáp', value: 'Lượt hỏi đáp sức khỏe', unit: '', date: dateOffset(DEMO_DATE, index - 179), time: '20:30', source: 'Dữ liệu mẫu', actor, sample: true, answers });
  }
  return rows;
};
const dailyValues = (snapshot: HealthEntry[]): DailyPoint[] => {
  const byDate = new Map<string, DailyPoint>();
  snapshot.filter(record => record.answers).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).forEach(record => {
    const day = byDate.get(record.date) || { date: record.date, answers: {}, symptoms: [] };
    Object.entries(record.answers || {}).forEach(([key, value]) => { if (value !== null && value !== undefined) (day.answers as unknown as Record<string, unknown>)[key] = value; });
    const symptom = record.answers?.symptom;
    if (symptom && symptom !== 'none' && !day.symptoms.includes(symptom)) day.symptoms.push(symptom);
    byDate.set(record.date, day);
  });
  return [...byDate.values()];
};
const aggregate = (snapshot: HealthEntry[], from: string, to: string, days: number): Aggregate => {
  const daily = dailyValues(snapshot);
  const answerRows = snapshot.filter(record => record.answers);
  const avg = (key: keyof Answers) => average(daily.map(day => day.answers[key] as number | undefined));
  const categoryScores = [
    average(daily.map(day => typeof day.answers.sleepQuality === 'number' ? (day.answers.sleepQuality - 1) * 25 : null)),
    average(daily.map(day => typeof day.answers.activityMinutes === 'number' ? Math.min(100, day.answers.activityMinutes / 30 * 100) : null)),
    average(daily.map(day => typeof day.answers.feeling === 'number' ? (day.answers.feeling - 1) * 25 : null)),
    average(daily.map(day => typeof day.answers.stress === 'number' ? (5 - day.answers.stress) * 25 : null)),
  ];
  return { from, to, days, daily, records: answerRows.length, covered: daily.length, sampleCount: answerRows.filter(row => row.sample).length, sleep: avg('sleepHours'), sleepCount: daily.filter(day => typeof day.answers.sleepHours === 'number').length, headaches: daily.filter(day => day.symptoms.includes('headache')).length, fatigue: daily.filter(day => day.symptoms.includes('fatigue')).length, cooccurrence: new Set(answerRows.filter(row => row.answers?.symptom && row.answers.symptom !== 'none' && (row.answers.stress || 0) >= 4).map(row => row.date)).size, categoryScores, score: categoryScores.every(value => value !== null) ? Math.round(average(categoryScores) || 0) : null };
};

export default function HealthReportsScreen() {
  const params = useLocalSearchParams<{ profileId?: string; proxy?: string }>();
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const account = (typeof params.profileId === 'string' && params.profileId) || user?.userId || 'local';
  const isShared = account !== (user?.userId || 'local');
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [reports, setReports] = useState<ReportSnapshot[]>([]);
  const [period, setPeriod] = useState(30);
  const [mode, setMode] = useState<Mode>('analysis');
  const [selected, setSelected] = useState<ReportSnapshot | null>(null);
  const [canRead, setCanRead] = useState(!isShared);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'html' | 'pdf' | null>(null);
  const [progress, setProgress] = useState(0);
  const [includeHealth, setIncludeHealth] = useState(true);
  const [includeMedication, setIncludeMedication] = useState(false);
  const [draftPeriod, setDraftPeriod] = useState(30);
  const [draftFrom, setDraftFrom] = useState(dateOffset(DEMO_DATE, -29));
  const [draftTo, setDraftTo] = useState(DEMO_DATE);
  const [showPeriodOptions, setShowPeriodOptions] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let allowed = !isShared;
      if (isShared) {
        const raw = await SecureStore.getItemAsync('HEALMATA_FAMILY_SHARED_INVITE');
        const invite = raw ? JSON.parse(raw) as { status?: string; scopes?: string[] } : null;
        const scopes = (invite?.scopes || []).map(scope => scope.toLocaleLowerCase());
        allowed = invite?.status === 'active' && scopes.some(scope => scope.includes('dữ liệu sức khỏe') || scope.includes('health records'));
      }
      setCanRead(allowed);
      if (!allowed) { setEntries([]); setReports([]); return; }
      const [rawEntries, rawReports, demoSeeded] = await Promise.all([
        SecureStore.getItemAsync(entriesKey(account)),
        SecureStore.getItemAsync(reportsKey(account)),
        SecureStore.getItemAsync(demoSeedKey(account)),
      ]);
      const parsedEntries = JSON.parse(rawEntries || '[]') as HealthEntry[];
      const parsedReports = JSON.parse(rawReports || '[]') as ReportSnapshot[];
      const existingEntries = Array.isArray(parsedEntries) ? parsedEntries : [];
      const existingDemo = existingEntries.filter(row => row.id.startsWith('AI-DEMO-MAI-'));
      // Seed the prototype fixture once per profile. A later deletion must not silently recreate sample health records.
      const shouldSeedDemo = demoSeeded !== 'true' && existingDemo.length === 0 && !isShared;
      const demo = shouldSeedDemo ? createDemoEntries(user?.fullName || 'Ngọc Mai') : existingDemo;
      const merged = [...existingEntries.filter(row => !row.id.startsWith('AI-DEMO-MAI-')), ...demo]
        .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      setEntries(merged);
      if (shouldSeedDemo || existingDemo.length !== demo.length) {
        await SecureStore.setItemAsync(entriesKey(account), JSON.stringify(merged));
      }
      if (demoSeeded !== 'true' && (demo.length > 0 || isShared)) {
        await SecureStore.setItemAsync(demoSeedKey(account), 'true');
      }
      setReports(Array.isArray(parsedReports) ? parsedReports : []);
    } catch {
      Alert.alert(en ? 'Unable to load reports' : 'Không thể tải báo cáo', en ? 'Please try again.' : 'Vui lòng thử lại.');
    } finally { setLoading(false); }
  }, [account, en, isShared, user?.fullName]);
  useEffect(() => { void load(); }, [load]);

  const latestDate = useMemo(() => entries.reduce((latest, item) => item.date > latest ? item.date : latest, DEMO_DATE), [entries]);
  const from = dateOffset(latestDate, 1 - period);
  const sourceRows = useMemo(() => entries.filter(item => item.answers && item.date >= from && item.date <= latestDate), [entries, from, latestDate]);
  const summary = useMemo(() => aggregate(sourceRows, from, latestDate, period), [sourceRows, from, latestDate, period]);
  const previousFrom = dateOffset(from, -period);
  const previousRows = useMemo(() => entries.filter(item => item.answers && item.date >= previousFrom && item.date < from), [entries, previousFrom, from]);
  const previous = useMemo(() => aggregate(previousRows, previousFrom, dateOffset(from, -1), period), [previousRows, previousFrom, from]);
  const subjectName = isShared ? (en ? 'Shared health profile' : 'Hồ sơ sức khỏe được chia sẻ') : (user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'));

  const buildReport = (): ReportSnapshot => ({
    id: 'RPT-AI-' + Date.now().toString(36).toUpperCase(), createdAt: new Date().toISOString(), subjectId: account, subjectName,
    periodDays: period, from, to: latestDate, timezone: 'Asia/Ho_Chi_Minh', scope: { health: includeHealth, medication: includeMedication },
    snapshot: includeHealth ? sourceRows.map(row => ({ ...row, answers: row.answers ? { ...row.answers } : undefined })) : [],
    ai: includeHealth ? summary : aggregate([], from, latestDate, period), previous: includeHealth ? previous : aggregate([], previousFrom, dateOffset(from, -1), period),
    aiVersion: 'mock-1', status: 'ready',
  });

  const createReport = async () => {
    if (!canRead || saving) return;
    if (!includeHealth) { Alert.alert(en ? 'Select health data' : 'Chọn dữ liệu sức khỏe', en ? 'Health data is required for this report.' : 'Báo cáo Flow 12 cần có dữ liệu sức khỏe.'); return; }
    setSaving(true); setProgress(0); setMode('processing');
    try {
      for (const step of [18, 38, 61, 82, 100]) {
        await new Promise(resolve => setTimeout(resolve, 420));
        setProgress(step);
      }
      const report = { ...buildReport(), id: 'RPT-AI-' + Date.now().toString(36).toUpperCase() };
      const next = [report, ...reports];
      await SecureStore.setItemAsync(reportsKey(account), JSON.stringify(next));
      setReports(next); setSelected(report); setMode('detail');
    } catch {
      setMode('configure');
      Alert.alert(en ? 'Could not save report' : 'Không thể lưu báo cáo', en ? 'Check device storage and try again.' : 'Kiểm tra bộ nhớ thiết bị rồi thử lại.');
    } finally { setSaving(false); setProgress(0); }
  };

  const shareReport = async (report: ReportSnapshot) => {
    const lines = [
      en ? 'HEALTH ANALYSIS REPORT · DEMO DATA' : 'BÁO CÁO PHÂN TÍCH SỨC KHỎE · DỮ LIỆU DEMO',
      `${report.subjectName} · ${formatDate(report.from, en)} – ${formatDate(report.to, en)}`,
      `${en ? 'Period' : 'Kỳ báo cáo'}: ${report.periodDays} ${en ? 'days' : 'ngày'}`,
      `${en ? 'Records' : 'Lượt ghi nhận'}: ${report.ai.records} · ${en ? 'Recorded days' : 'Ngày có dữ liệu'}: ${report.ai.covered}/${report.periodDays}`,
      `${en ? 'Average sleep' : 'Ngủ trung bình'}: ${number(report.ai.sleep, en)} ${en ? 'hours' : 'giờ'}`,
      `${en ? 'Headache days' : 'Ngày đau đầu'}: ${report.ai.headaches} · ${en ? 'Fatigue days' : 'Ngày mệt mỏi'}: ${report.ai.fatigue}`,
      `${en ? 'Wellbeing score' : 'Điểm sức khỏe tổng hợp'}: ${report.ai.score === null ? '—' : report.ai.score + '/100'}`,
      en ? 'Generated from static prototype data. Not a diagnosis.' : 'Được tạo từ dữ liệu tĩnh phục vụ kiểm thử giao diện. Không phải chẩn đoán y khoa.',
    ];
    try { await Share.share({ title: en ? 'Health analysis report' : 'Báo cáo phân tích sức khỏe', message: lines.join('\n') }); }
    catch { Alert.alert(en ? 'Share unavailable' : 'Không thể chia sẻ', en ? 'Please try again.' : 'Vui lòng thử lại.'); }
  };

  const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
  const buildReportHtml = (report: ReportSnapshot) => {
    const data = report.ai;
    const rows = [
      [en ? 'Average sleep' : 'Thời lượng ngủ trung bình', data.sleep === null ? '—' : `${number(data.sleep, en)} ${en ? 'hours' : 'giờ'}`],
      [en ? 'Headache days' : 'Số ngày đau đầu', String(data.headaches)],
      [en ? 'Fatigue days' : 'Số ngày mệt mỏi', String(data.fatigue)],
      [en ? 'Recorded days' : 'Ngày có dữ liệu', `${data.covered}/${report.periodDays}`],
      [en ? 'Average energy' : 'Năng lượng trung bình', number(average(data.daily.map(day => day.answers.feeling)), en) + ' / 5'],
      [en ? 'Sleep quality' : 'Chất lượng giấc ngủ', number(average(data.daily.map(day => day.answers.sleepQuality)), en) + ' / 5'],
      [en ? 'Stress level' : 'Mức căng thẳng', number(average(data.daily.map(day => day.answers.stress)), en) + ' / 5'],
      [en ? 'Stress + symptom days' : 'Ngày căng thẳng kèm biểu hiện', String(data.cooccurrence)],
      [en ? 'Wellbeing score' : 'Điểm sức khỏe tổng hợp', data.score === null ? '—' : `${data.score}/100`],
    ];
    const tableRows = rows.map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('');
    const dailyRows = data.daily.map(day => `<tr><td>${escapeHtml(formatDate(day.date, en))}</td><td>${escapeHtml(day.answers.sleepHours ?? '—')}</td><td>${escapeHtml(day.answers.stress ?? '—')}</td><td>${escapeHtml(day.symptoms.join(', ') || (en ? 'No symptom' : 'Không biểu hiện'))}</td></tr>`).join('');
    const scoreRows = (en ? ['Sleep quality', 'Activity', 'Energy', 'Balance'] : ['Chất lượng ngủ', 'Vận động', 'Năng lượng', 'Cân bằng']).map((label, index) => `<li>${escapeHtml(label)}: ${data.categoryScores[index] === null ? '—' : Math.round(data.categoryScores[index] as number)}/100</li>`).join('');
    const chartSvg = (field: 'sleepHours' | 'feeling', label: string, max: number) => {
      const points = data.daily.filter(day => typeof day.answers[field] === 'number');
      const width = 700; const height = 180; const left = 34; const right = 16; const top = 12; const bottom = 28;
      const plotWidth = width - left - right; const plotHeight = height - top - bottom;
      const coords = points.map((day, index) => ({ x: left + (points.length <= 1 ? plotWidth / 2 : index * plotWidth / (points.length - 1)), y: top + plotHeight - ((day.answers[field] as number) / max) * plotHeight, date: day.date, value: day.answers[field] as number }));
      const paths = coords.map((point, index) => `${index && (Date.parse(points[index].date) - Date.parse(points[index - 1].date)) === 86400000 ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
      const circles = coords.map(point => `<circle cx="${point.x}" cy="${point.y}" r="3.5"><title>${escapeHtml(point.date)} · ${point.value}</title></circle>`).join('');
      return `<h3>${escapeHtml(label)}</h3><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}" style="width:100%;height:auto"><path d="M${left} ${top+plotHeight}H${width-right}" stroke="#dce8e2"/><path d="M${left} ${top}V${top+plotHeight}" stroke="#dce8e2"/><path d="${paths}" fill="none" stroke="#128775" stroke-width="3"/>${circles}<text x="${left}" y="${height-5}" fill="#657d75" font-size="11">${escapeHtml(points[0]?.date || '')}</text><text x="${width-right}" y="${height-5}" text-anchor="end" fill="#657d75" font-size="11">${escapeHtml(points[points.length-1]?.date || '')}</text></svg>`;
    };
    const sourceRecordRows = report.snapshot.slice().sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).map(item => `<tr><td>${escapeHtml(formatDate(item.date, en))} ${escapeHtml(item.time)}</td><td>${escapeHtml(item.answers?.sleepHours ?? '—')}</td><td>${escapeHtml(item.answers?.sleepQuality ?? '—')}</td><td>${escapeHtml(item.answers?.feeling ?? '—')}</td><td>${escapeHtml(item.answers?.activityMinutes ?? '—')}</td><td>${escapeHtml(item.answers?.stress ?? '—')}</td><td>${escapeHtml(item.answers?.symptom && item.answers.symptom !== 'none' ? item.answers.symptom : (en ? 'None' : 'Không'))}</td></tr>`).join('');
    return `<!doctype html><html lang="${en ? 'en' : 'vi'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${en ? 'HealMata health report' : 'Báo cáo sức khỏe HealMata'}</title><style>
      *{box-sizing:border-box}body{font:15px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#24463d;background:#f7fbf8;max-width:820px;margin:0 auto;padding:28px 18px}
      header{padding:24px;border-radius:18px;background:linear-gradient(120deg,#e8f8ed,#e5f7f7);margin-bottom:18px}h1{font-size:25px;margin:6px 0;color:#173d35}h2{font-size:18px;margin:0 0 12px;color:#1c5143}
      .eyebrow{font-size:11px;font-weight:700;letter-spacing:1px;color:#28745e}.muted{color:#657d75;font-size:13px}.card{background:#fff;border:1px solid #dcebe3;border-radius:16px;padding:18px;margin:14px 0;page-break-inside:avoid}
      table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:9px 7px;border-bottom:1px solid #e6eee9;font-size:13px}th{color:#63786f;font-weight:500}td{text-align:right;font-weight:700;color:#24463d}
      .daily td{text-align:left;font-weight:400}.notice{font-size:12px;color:#71847b;margin-top:18px}.score{font-size:28px;font-weight:800;color:#14775e}
      @media print{body{background:#fff;padding:0}.card{break-inside:avoid}header{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
    </style></head><body>
      <header><div class="eyebrow">HEALMATA · ${en ? 'STATIC FRONTEND DEMO' : 'DỮ LIỆU MẪU KIỂM THỬ FE'}</div><h1>${en ? 'Health analysis report' : 'Báo cáo phân tích sức khỏe'}</h1><div>${escapeHtml(report.subjectName)}</div><div class="muted">${escapeHtml(formatDate(report.from, en))} – ${escapeHtml(formatDate(report.to, en))} · ${report.periodDays} ${en ? 'days' : 'ngày'}</div></header>
      <section class="card"><h2>${en ? 'Health overview' : 'Tổng quan sức khỏe'}</h2><p>${en ? 'The report summarizes' : 'Báo cáo tổng hợp'} ${data.records} ${en ? 'check-ins across' : 'lượt hỏi đáp trong'} ${data.covered}/${report.periodDays} ${en ? 'recorded days.' : 'ngày có dữ liệu.'}</p><table>${tableRows}</table></section>
      <section class="card"><h2>${en ? 'Score breakdown' : 'Chi tiết chỉ số'}</h2><div class="score">${data.score === null ? '—' : data.score + '/100'}</div><ul>${scoreRows}</ul></section>
      <section class="card"><h2>${en ? 'Trends and charts' : 'Xu hướng và biểu đồ'}</h2>${chartSvg('sleepHours', en ? 'Sleep duration by day' : 'Thời lượng ngủ theo ngày', 10)}${chartSvg('feeling', en ? 'Energy by day' : 'Năng lượng theo ngày', 5)}<p>${en ? 'Missing dates are not treated as zero.' : 'Ngày không có dữ liệu không được tính bằng 0.'}</p></section>
      <section class="card"><h2>${en ? 'Symptoms and signals' : 'Biểu hiện và tín hiệu'}</h2><p>${en ? 'Headache days' : 'Ngày đau đầu'}: ${data.headaches} · ${en ? 'Fatigue days' : 'Ngày mệt mỏi'}: ${data.fatigue}</p><p>${en ? 'Days with both a symptom and high stress' : 'Ngày có biểu hiện kèm căng thẳng cao'}: ${data.cooccurrence}</p></section>
      <section class="card"><h2>${en ? 'Co-occurring factors' : 'Yếu tố cùng xuất hiện'}</h2><p>${en ? `${data.cooccurrence} day(s) included both a symptom and a stress score of 4 or higher.` : `${data.cooccurrence} ngày có biểu hiện đồng thời với mức căng thẳng từ 4 trở lên.`}</p></section>
      <section class="card"><h2>${en ? 'Suggested plan' : 'Kế hoạch gợi ý'}</h2><p>${en ? 'Short term: keep a regular sleep schedule and record daily energy and symptoms. Long term: review recurring patterns with a qualified healthcare professional.' : 'Ngắn hạn: duy trì giờ ngủ ổn định và ghi nhận năng lượng, biểu hiện hằng ngày. Dài hạn: trao đổi với nhân viên y tế nếu các mẫu biểu hiện lặp lại.'}</p><p class="muted">${en ? 'General wellbeing guidance for prototype demonstration only.' : 'Gợi ý chăm sóc sức khỏe tổng quát chỉ dùng minh họa prototype.'}</p></section>
      <section class="card"><h2>${en ? 'Professional follow-up' : 'Định hướng trao đổi với chuyên gia'}</h2><p>${en ? 'Bring this report and original records to your healthcare professional. Discuss symptom frequency, sleep changes and stress patterns.' : 'Mang báo cáo và dữ liệu gốc để trao đổi với nhân viên y tế về tần suất biểu hiện, thay đổi giấc ngủ và mức căng thẳng.'}</p></section>
      <section class="card"><h2>${en ? 'Daily source summary' : 'Tổng hợp dữ liệu theo ngày'}</h2><table class="daily"><thead><tr><th>${en ? 'Date' : 'Ngày'}</th><th>${en ? 'Sleep' : 'Ngủ'}</th><th>${en ? 'Stress' : 'Căng thẳng'}</th><th>${en ? 'Symptoms' : 'Biểu hiện'}</th></tr></thead><tbody>${dailyRows}</tbody></table></section>
      <section class="card"><h2>${en ? 'Original snapshot records' : 'Bản ghi snapshot gốc'}</h2><table class="daily"><thead><tr><th>${en ? 'Date / time' : 'Ngày / giờ'}</th><th>${en ? 'Sleep' : 'Ngủ'}</th><th>${en ? 'Quality' : 'Chất lượng'}</th><th>${en ? 'Energy' : 'Năng lượng'}</th><th>${en ? 'Activity' : 'Vận động'}</th><th>${en ? 'Stress' : 'Căng thẳng'}</th><th>${en ? 'Symptom' : 'Biểu hiện'}</th></tr></thead><tbody>${sourceRecordRows}</tbody></table></section>
      <p class="notice">${en ? 'Generated locally from static demo data for frontend testing. This is not a diagnosis and has not been analyzed by a live AI service.' : 'Tạo cục bộ từ dữ liệu tĩnh để kiểm thử Frontend. Đây không phải chẩn đoán và chưa được phân tích bởi dịch vụ AI thực tế.'}</p>
      <p class="muted">${en ? 'Report ID' : 'Mã báo cáo'}: ${escapeHtml(report.id)} · ${escapeHtml(new Date(report.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN'))}</p>
    </body></html>`;
  };
  const exportReport = async (report: ReportSnapshot, format: 'html' | 'pdf') => {
    if (exporting) return;
    setExporting(format);
    try {
      const html = buildReportHtml(report);
      let uri: string;
      const safeId = report.id.replace(/[^a-zA-Z0-9-_]/g, '_');
      if (format === 'html') {
        if (!FileSystem.documentDirectory) throw new Error('Device document directory is unavailable.');
        uri = FileSystem.documentDirectory + safeId + '.html';
        await FileSystem.writeAsStringAsync(uri, html, { encoding: FileSystem.EncodingType.UTF8 });
      } else {
        const result = await Print.printToFileAsync({ html, base64: false });
        uri = result.uri;
        const target = FileSystem.documentDirectory ? FileSystem.documentDirectory + safeId + '.pdf' : null;
        if (target) {
          await FileSystem.copyAsync({ from: uri, to: target });
          uri = target;
        }
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert(en ? 'File created' : 'Đã tạo tệp', en ? `Saved to: ${uri}` : `Tệp đã được tạo tại: ${uri}`);
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: format === 'html' ? 'text/html' : 'application/pdf',
        dialogTitle: en ? 'Save or share health report' : 'Lưu hoặc chia sẻ báo cáo sức khỏe',
      });
    } catch (error) {
      Alert.alert(en ? 'Export failed' : 'Xuất tệp thất bại', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally { setExporting(null); }
  };

  const title = mode === 'analysis' ? (en ? 'AI analysis & reports' : 'Phân tích & báo cáo AI') :
    mode === 'preview' ? (en ? 'Preview AI report' : 'Xem trước báo cáo AI') :
    mode === 'configure' ? (en ? 'Create AI report' : 'Tạo báo cáo AI') :
    mode === 'reports' ? (en ? 'Saved reports' : 'Báo cáo đã lưu') :
    mode === 'sources' ? (en ? 'Source records' : 'Dữ liệu nguồn') :
    mode === 'share' ? (en ? 'Review file before sharing' : 'Xem lại tệp trước khi chia sẻ') :
    (en ? 'AI health report' : 'Báo cáo sức khỏe AI');
  const goBack = () => {
    if (mode === 'analysis') router.back();
    else if (mode === 'preview' || mode === 'configure' || mode === 'reports') setMode('analysis');
    else if (mode === 'sources' || mode === 'share') setMode('detail');
    else setMode('reports');
  };
  const metricRow = (label: string, value: string) => <View style={styles.metricRow} key={label}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
  const previewReport = useMemo(() => buildReport({ period, from, to: latestDate, health: true, medication: false }), [account, period, from, latestDate, entries, subjectName]);
  const selectPeriod = (days: number) => {
    setPeriod(days); setDraftPeriod(days); setDraftFrom(dateOffset(latestDate, 1 - days)); setDraftTo(latestDate); setShowPeriodOptions(false);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable onPress={goBack} style={styles.back}><LineIcon name="chevron" size={20} color="#087B68" style={{ transform: [{ rotate: '180deg' }] }}/></Pressable>
          <Text style={styles.headerTitle}>{title}</Text><LanguagePicker placement="home"/>
        </AppScreenHeader>
        <View style={styles.profileStrip}><Text style={styles.profileName}>{subjectName}</Text><Text style={styles.profileCaption}>{en ? 'AI health analysis · Flow 12' : 'Phân tích sức khỏe AI · Flow 12'}</Text></View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {loading ? <AppCard><Text style={styles.note}>{en ? 'Loading records…' : 'Đang tải dữ liệu…'}</Text></AppCard> :
          !canRead ? <AppCard><Text style={styles.cardTitle}>{en ? 'Access denied' : 'Không có quyền truy cập'}</Text><Text style={styles.bodyText}>{en ? 'You do not have permission to view this profile’s health records.' : 'Bạn không có quyền xem dữ liệu sức khỏe của hồ sơ này.'}</Text></AppCard> : <>
            {mode === 'analysis' && <>
              <AppCard>
                <Text style={styles.fieldLabel}>{en ? 'Time period' : 'Khoảng thời gian'}</Text>
                <Pressable style={styles.selectField} onPress={() => setShowPeriodOptions(value => !value)}>
                  <Text style={styles.selectValue}>{period} {en ? 'days' : 'ngày'}</Text>
                  <LineIcon name="chevron" size={17} color="#526D63" style={{ transform: [{ rotate: showPeriodOptions ? '270deg' : '90deg' }] }}/>
                </Pressable>
                {showPeriodOptions && <View style={styles.selectOptions}>{periods.map(days => <Pressable key={days} style={[styles.selectOption, period === days && styles.selectOptionActive]} onPress={() => selectPeriod(days)}>
                  <Text style={[styles.selectOptionText, period === days && styles.selectOptionTextActive]}>{days} {en ? 'days' : 'ngày'}</Text>
                </Pressable>)}</View>}
                <View style={styles.coverage}><View style={styles.dot}/><Text style={styles.coverageText}>{en ? `Check-in data on ${summary.covered} / ${summary.days} days` : `${summary.covered} / ${summary.days} ngày có dữ liệu hỏi đáp`}</Text></View>
                <Text style={styles.note}>{en ? `Sample data anchor · ${formatDate(DEMO_DATE, en)}` : `Mốc dữ liệu mẫu · ${formatDate(DEMO_DATE, en)}`}</Text>
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => setMode('preview')}><Text style={styles.secondaryText}>{en ? 'Preview sample report' : 'Xem trước báo cáo mẫu'}</Text></Pressable>
              <Pressable style={styles.gradientButton} onPress={openConfigure}><Text style={styles.gradientButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text></Pressable>
              {renderReport(previewReport, true)}
            </>}
            {mode === 'preview' && <>{renderReport(previewReport)}<Pressable style={styles.gradientButton} onPress={openConfigure}><Text style={styles.gradientButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></Pressable></>}
            {mode === 'configure' && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text>
                <Text style={styles.fieldLabel}>{en ? 'Time period' : 'Khoảng thời gian'}</Text>
                <View style={styles.periodOptions}>{periods.map(days => <Pressable key={days} onPress={() => { setDraftPeriod(days); setDraftFrom(dateOffset(draftTo, 1 - days)); }} style={[styles.periodOption, draftPeriod === days && styles.periodOptionSelected]}>
                  <Text style={[styles.periodOptionText, draftPeriod === days && styles.periodOptionTextSelected]}>{days} {en ? 'days' : 'ngày'}</Text>
                </Pressable>)}</View>
                <Text style={styles.fieldLabel}>{en ? 'From date' : 'Từ ngày'}</Text><TextInput value={draftFrom} onChangeText={setDraftFrom} placeholder="YYYY-MM-DD" style={styles.dateInput} placeholderTextColor="#93A59C"/>
                <Text style={styles.fieldLabel}>{en ? 'To date' : 'Đến ngày'}</Text><TextInput value={draftTo} onChangeText={setDraftTo} placeholder="YYYY-MM-DD" style={styles.dateInput} placeholderTextColor="#93A59C"/>
                <Text style={styles.fieldLabel}>{en ? 'Report contents' : 'Nội dung đưa vào báo cáo'}</Text>
                <Pressable style={styles.optionRow} onPress={() => setIncludeHealth(value => !value)}><View style={[styles.checkbox, includeHealth && styles.checkboxSelected]}>{includeHealth ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Health answers and measurements' : 'Câu trả lời và số đo sức khỏe'}</Text></Pressable>
                <Pressable style={styles.optionRow} onPress={() => setIncludeMedication(value => !value)}><View style={[styles.checkbox, includeMedication && styles.checkboxSelected]}>{includeMedication ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Include medication schedules and self-reports' : 'Thêm lịch thuốc và ghi nhận tự báo'}</Text></Pressable>
              </AppCard>
              <Text style={styles.note}>{en ? 'Saved reports retain a snapshot of the selected source records.' : 'Bản báo cáo đã lưu giữ nguyên snapshot của các dữ liệu nguồn được chọn.'}</Text>
              <Pressable disabled={saving} style={[styles.gradientButton, saving && styles.disabled]} onPress={() => void createReport()}><Text style={styles.gradientButtonText}>{saving ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Create report' : 'Tạo báo cáo')}</Text></Pressable>
            </>}
            {mode === 'reports' && <>
              <Pressable style={styles.gradientButton} onPress={openConfigure}><Text style={styles.gradientButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></Pressable>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text>
                {reports.length ? reports.map(report => <Pressable key={report.id} style={styles.reportRow} onPress={() => { setSelected(report); setMode('detail'); }}>
                  <View style={styles.reportIcon}><LineIcon name="file" size={20} color="#168775"/></View><View style={{ flex: 1 }}>
                    <Text style={styles.reportId}>{report.id}</Text><Text style={styles.metricLabel}>{report.periodDays} {en ? 'days' : 'ngày'} · {formatDate(report.from, en)} – {formatDate(report.to, en)}</Text>
                    <Text style={[styles.status, report.status === 'ready' ? styles.statusReady : styles.statusProcessing]}>{report.status === 'ready' ? (en ? 'Ready' : 'Sẵn sàng') : (en ? 'Generating' : 'Đang tạo')}</Text>
                    <Text style={styles.note}>{new Date(report.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN')}</Text>
                  </View><LineIcon name="chevron" size={16} color="#A1B1A7"/>
                </Pressable>) : <Text style={styles.note}>{en ? 'There are no saved reports yet.' : 'Chưa có báo cáo nào được lưu.'}</Text>}
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => void pollReports()}><Text style={styles.secondaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable>
            </>}
            {mode === 'detail' && selected && <>
              {selected.status === 'processing' ? <AppCard><Text style={styles.cardTitle}>{en ? 'Report is being generated' : 'Báo cáo đang được tạo'}</Text><Text style={styles.bodyText}>{en ? 'The report job has been saved. Check its status to open the completed snapshot.' : 'Job báo cáo đã được lưu. Kiểm tra tiến độ để mở snapshot sau khi hoàn tất.'}</Text><Pressable style={styles.primary} onPress={() => void pollReports()}><Text style={styles.primaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable></AppCard> : <>
                {renderReport(selected)}
                <Pressable style={styles.gradientButton} onPress={() => setMode('share')}><Text style={styles.gradientButtonText}>{en ? 'Review file before sharing' : 'Xem lại tệp trước khi chia sẻ'}</Text></Pressable>
                <Pressable style={styles.secondary} onPress={() => setMode('sources')}><Text style={styles.secondaryText}>{en ? 'Open source records' : 'Mở ghi nhận nguồn'}</Text></Pressable>
                <Text style={styles.note}>{en ? 'Saved reports keep their data and content. Create a new report to include updated records.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text>
              </>}
            </>}
            {mode === 'sources' && selected && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Snapshot source records' : 'Ghi nhận nguồn của snapshot'}</Text>{metricRow(en ? 'Report ID' : 'Mã báo cáo', selected.id)}{metricRow(en ? 'Period' : 'Khoảng thời gian', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}{metricRow(en ? 'Source records' : 'Số bản ghi nguồn', String(selected.snapshot.length))}<Text style={styles.note}>{en ? 'This report uses the exact source snapshot saved at creation time.' : 'Báo cáo sử dụng đúng snapshot dữ liệu nguồn đã lưu tại thời điểm tạo.'}</Text></AppCard>
              {selected.snapshot.map(item => <AppCard key={item.id}><Text style={styles.reportId}>{formatDate(item.date, en)} · {item.time}</Text>{metricRow(en ? 'Sleep' : 'Ngủ', String(item.answers?.sleepHours ?? '—') + (en ? ' hours' : ' giờ'))}{metricRow(en ? 'Stress' : 'Căng thẳng', String(item.answers?.stress ?? '—') + ' / 5')}{metricRow(en ? 'Symptom' : 'Biểu hiện', item.answers?.symptom && item.answers.symptom !== 'none' ? item.answers.symptom : (en ? 'None' : 'Không'))}</AppCard>)}
              <Pressable style={styles.secondary} onPress={() => setMode('detail')}><Text style={styles.secondaryText}>{en ? 'Back to report' : 'Quay lại báo cáo'}</Text></Pressable>
            </>}
            {mode === 'share' && selected && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Review file before sharing' : 'Xem lại tệp trước khi chia sẻ'}</Text>{metricRow('ID', selected.id)}{metricRow(en ? 'Period' : 'Khoảng thời gian', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}{metricRow(en ? 'Date range' : 'Khoảng ngày', `${formatDate(selected.from, en)} – ${formatDate(selected.to, en)}`)}<Text style={styles.note}>{en ? 'Saved reports retain their original snapshot. The full report includes analysis, charts and source data.' : 'Báo cáo đã lưu giữ nguyên snapshot ban đầu. Bản đầy đủ gồm nội dung phân tích, biểu đồ và dữ liệu nguồn.'}</Text></AppCard>
              <Pressable disabled={!!exporting} style={[styles.gradientButton, !!exporting && styles.disabled]} onPress={() => void exportReport(selected, 'html')}><Text style={styles.gradientButtonText}>{exporting === 'html' ? (en ? 'Preparing file…' : 'Đang chuẩn bị tệp…') : (en ? 'Download full report' : 'Tải bản báo cáo đầy đủ')}</Text></Pressable>
              <Pressable disabled={!!exporting} style={styles.secondary} onPress={() => void exportReport(selected, 'pdf')}><Text style={styles.secondaryText}>{exporting === 'pdf' ? (en ? 'Creating PDF…' : 'Đang tạo PDF…') : (en ? 'Export PDF' : 'Xuất PDF')}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => void shareReport(selected)}><Text style={styles.secondaryText}>{en ? 'Share report summary' : 'Chia sẻ tóm tắt báo cáo'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('detail')}><Text style={styles.secondaryText}>{en ? 'Back to report' : 'Quay lại báo cáo'}</Text></Pressable>
            </>}
          </>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );

});
