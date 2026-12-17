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
    mode === 'preview' ? (en ? 'Report preview' : 'Xem trước báo cáo') :
    mode === 'configure' ? (en ? 'Create AI report' : 'Tạo báo cáo AI') :
    mode === 'processing' ? (en ? 'Creating report' : 'Đang tạo báo cáo') :
    mode === 'reports' ? (en ? 'Report history' : 'Lịch sử báo cáo') : mode === 'sources' ? (en ? 'Source data' : 'Dữ liệu nguồn') : mode === 'share' ? (en ? 'Review export & sharing' : 'Rà soát tải và chia sẻ') : mode === 'full' ? (en ? 'Full AI report' : 'Báo cáo AI đầy đủ') : (en ? 'AI health report' : 'Báo cáo sức khỏe AI');
  const goBack = () => {
    if (mode === 'analysis') router.back();
    else if (mode === 'preview' || mode === 'configure' || mode === 'reports') setMode('analysis');
    else if (mode === 'processing') return;
    else if (mode === 'sources' || mode === 'share' || mode === 'full') setMode('detail');
    else setMode('reports');
  };
  const metricRow = (label: string, value: string) => <View style={styles.metricRow} key={label}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;

  const renderScore = (data: Aggregate) => (
    <AppCard variant="soft">
      <Text style={styles.cardTitle}>{en ? 'Wellbeing score' : 'Điểm sức khỏe tổng hợp'}</Text>
      <View style={styles.scoreLayout}>
        <View style={styles.scoreRing}><Text style={styles.scoreNumber}>{data.score === null ? '—' : data.score}</Text><Text style={styles.scoreDenom}>/100</Text></View>
        <View style={styles.scoreBars}>{(en ? ['Sleep quality', 'Activity', 'Energy', 'Balance'] : ['Chất lượng ngủ', 'Vận động', 'Năng lượng', 'Cân bằng']).map((label, index) => <View key={label} style={styles.scoreItem}><View style={styles.scoreLabelRow}><Text style={styles.scoreLabel}>{label}</Text><Text style={styles.scoreValue}>{data.categoryScores[index] === null ? '—' : Math.round(data.categoryScores[index] as number)}</Text></View><View style={styles.barTrack}><View style={[styles.barFill, { width: `${data.categoryScores[index] || 0}%` }]}/></View></View>)}</View>
      </View>
      <Text style={styles.note}>{en ? 'Illustrative index calculated from recorded check-in answers, not a clinical score.' : 'Chỉ số minh họa tính từ câu trả lời đã ghi nhận, không phải thang điểm lâm sàng.'}</Text>
    </AppCard>
  );

  const renderReport = (report: ReportSnapshot, preview = false) => {
    const data = report.ai;
    const comparison = data.sleepCount >= 3 && report.previous.sleepCount >= 3 && data.sleep !== null && report.previous.sleep !== null
      ? (en ? `Average self-reported sleep changed by ${number(data.sleep - report.previous.sleep, en)} hours compared with the previous equal-length period.` : `Thời lượng ngủ trung bình thay đổi ${number(data.sleep - report.previous.sleep, en)} giờ so với kỳ trước có cùng độ dài.`)
      : (en ? 'At least 3 days of sleep answers in each period are needed for this sample comparison.' : 'Cần ít nhất 3 ngày trả lời về giấc ngủ ở mỗi kỳ để hiển thị so sánh mẫu.');
    const symptomCount = (key: string) => data.daily.filter(day => day.symptoms.includes(key)).length;
    const chart = (label: string, key: 'sleepHours' | 'feeling', max: number, color: string) => {
      const points = data.daily.filter(day => typeof day.answers[key] === 'number');
      return <View style={styles.chartBlock}>
        <Text style={styles.chartTitle}>{label}</Text>
        <View style={styles.lineChart}>
          {[0, 1, 2].map(row => <View key={row} style={styles.chartGridLine}/>)}
          {points.slice(-30).map((point, index) => <View key={point.date} style={styles.lineChartPointWrap}>
            <View style={[styles.lineChartPoint, { bottom: `${Math.max(2, Math.min(98, ((point.answers[key] as number) / max) * 100))}%`, backgroundColor: color }]}/>
          </View>)}
        </View>
        <View style={styles.chartDateRow}><Text style={styles.chartAxis}>{points[0]?.date.slice(5) || '—'}</Text><Text style={styles.chartAxis}>{points[points.length - 1]?.date.slice(5) || '—'}</Text></View>
      </View>;
    };
    const symptomRows = [
      { label: en ? 'Headache' : 'Đau đầu', count: symptomCount('headache') },
      { label: en ? 'Fatigue' : 'Mệt mỏi', count: symptomCount('fatigue') },
      { label: en ? 'Other discomfort' : 'Khó chịu khác', count: symptomCount('other') },
    ];
    return <>
      <View style={styles.reportHeading}>
        <Text style={styles.eyebrow}>{en ? 'SIMULATED AI · SAMPLE DATA' : 'AI MÔ PHỎNG · DỮ LIỆU MẪU'}</Text>
        <Text style={styles.reportTitle}>{en ? 'AI health report' : 'Báo cáo sức khỏe AI'}</Text>
        <Text style={styles.note}>{formatDate(report.from, en)} – {formatDate(report.to, en)} · {report.periodDays} {en ? 'days' : 'ngày'}</Text>
      </View>
      <AppCard><Text style={styles.cardTitle}>{en ? 'Overview for this period' : 'Tổng quan trong kỳ'}</Text>
        <Text style={styles.bodyText}>{en
          ? `Across the selected ${report.periodDays} days, you have ${data.records} check-ins on ${data.covered} days. The sections below summarize the saved answers.`
          : `Trong ${report.periodDays} ngày được chọn, bạn có ${data.records} lượt hỏi đáp trên ${data.covered} ngày. Các nội dung bên dưới được tổng hợp từ những câu trả lời đã lưu.`}</Text>
        {!data.records ? <Text style={styles.note}>{en ? 'There are no answers in this time period.' : 'Chưa có câu trả lời trong khoảng thời gian này.'}</Text> : null}
        <Text style={styles.fieldLabel}>{en ? 'Key findings' : 'Điểm đáng chú ý'}</Text>
        {data.sleep !== null ? <Text style={styles.bodyText}>{en
          ? `Average self-reported sleep was ${number(data.sleep, en)} hours from ${data.sleepCount} days with answers.`
          : `Thời lượng ngủ tự báo trung bình ${number(data.sleep, en)} giờ từ ${data.sleepCount} ngày trả lời.`}</Text> : null}
        <Text style={styles.bodyText}>{en ? `Headaches were reported on ${data.headaches} days with data.` : `Có ghi nhận đau đầu trong ${data.headaches} ngày có dữ liệu.`}</Text>
        <Text style={styles.bodyText}>{en ? `Fatigue was reported on ${data.fatigue} days with data.` : `Có ghi nhận mệt mỏi trong ${data.fatigue} ngày có dữ liệu.`}</Text>
        <Text style={styles.fieldLabel}>{en ? 'Current focus' : 'Trọng tâm theo dõi'}</Text>
        <Text style={styles.bodyText}>{en ? 'Keep recording how you feel, your sleep and symptoms to compare periods.' : 'Tiếp tục ghi cảm nhận, giấc ngủ và biểu hiện để có thể đối chiếu giữa các kỳ.'}</Text>
      </AppCard>
      {renderScore(data)}
      <AppCard><Text style={styles.cardTitle}>{en ? 'Trends over time' : 'Xu hướng theo thời gian'}</Text>
        {chart(en ? 'Self-reported sleep duration' : 'Thời lượng ngủ tự báo', 'sleepHours', 10, '#128775')}
        {chart(en ? 'Self-reported well-being · scale 1–5' : 'Cảm nhận tự báo · thang 1–5', 'feeling', 5, '#70B9C4')}
        <Text style={styles.fieldLabel}>{en ? 'Days with reported symptoms' : 'Số ngày ghi nhận biểu hiện'}</Text>
        {symptomRows.map(item => <View key={item.label} style={styles.symptomRow}>
          <View style={styles.metricRow}><Text style={styles.metricLabel}>{item.label}</Text><Text style={styles.metricValue}>{item.count}</Text></View>
          <View style={styles.barTrack}><View style={[styles.barFill, { width: `${Math.min(100, item.count / Math.max(1, report.periodDays) * 100)}%` }]}/></View>
        </View>)}
        <Text style={styles.bodyText}>{comparison}</Text>
        <Text style={styles.note}>{en ? 'Missing days remain empty. Averages use valid answers within the selected period.' : 'Ngày trống được giữ nguyên. Các số trung bình dùng những câu trả lời hợp lệ trong kỳ.'}</Text>
      </AppCard>
      {!preview && <>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Signals to follow up' : 'Tín hiệu cần theo dõi'}</Text>
          <Text style={styles.bodyText}>{en ? 'Compare symptom days with self-reported sleep and stress in the source table.' : 'Đối chiếu các ngày có biểu hiện với giấc ngủ và mức căng thẳng tự báo trong bảng nguồn.'}</Text>
          <Text style={styles.fieldLabel}>{en ? 'What to track next' : 'Theo dõi trong kỳ tới'}</Text>
          <Text style={styles.bodyText}>{en ? 'If a symptom recurs, record its time and discomfort level to provide more context when speaking with a professional.' : 'Ghi lại thời điểm và mức khó chịu nếu biểu hiện lặp lại, để bổ sung thông tin khi trao đổi với chuyên gia.'}</Text>
          <Text style={styles.note}>{en ? 'AI content and scores are simulated from fictional data to test the report interface and flow.' : 'Nội dung AI và điểm số đang được mô phỏng từ dữ liệu giả để thử giao diện và luồng báo cáo.'}</Text>
        </AppCard>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Co-occurring factors' : 'Yếu tố xuất hiện cùng nhau'}</Text>
          <Text style={styles.bodyText}>{en
            ? `On ${data.cooccurrence} days, a symptom was reported alongside self-reported stress of 4 or 5. These observations occurred together in the data.`
            : `Trong ${data.cooccurrence} ngày, biểu hiện được ghi cùng mức căng thẳng tự báo 4 hoặc 5. Hai thông tin này cùng xuất hiện trong dữ liệu.`}</Text>
          <Text style={styles.note}>{en ? 'More context and professional assessment are needed to explain causes.' : 'Cần thêm thông tin và đánh giá chuyên môn để giải thích nguyên nhân.'}</Text>
        </AppCard>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Personal tracking plan' : 'Kế hoạch theo dõi cá nhân'}</Text>
          <Text style={styles.fieldLabel}>{en ? 'Over the next 7 days' : 'Trong 7 ngày tới'}</Text>
          <Text style={styles.bodyText}>• {en ? 'Choose a convenient time to complete a daily check-in.' : 'Chọn một thời điểm thuận tiện để hoàn thành lượt hỏi đáp hằng ngày.'}</Text>
          <Text style={styles.bodyText}>• {en ? 'Record when a symptom appears and how uncomfortable it feels.' : 'Ghi thêm thời điểm xuất hiện và mức khó chịu của biểu hiện bạn muốn theo dõi.'}</Text>
          <Text style={styles.fieldLabel}>{en ? 'Longer-term tracking' : 'Theo dõi dài hơn'}</Text>
          <Text style={styles.bodyText}>• {en ? 'Compare 30-, 60- and 90-day reports as data becomes available.' : 'So sánh báo cáo 30, 60 và 90 ngày khi có đủ dữ liệu.'}</Text>
          <Text style={styles.bodyText}>• {en ? 'Choose the changes and questions you would like to discuss with a doctor.' : 'Chọn những thay đổi và câu hỏi bạn muốn trao đổi với bác sĩ.'}</Text>
        </AppCard>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Expert consultation' : 'Trao đổi cùng chuyên gia'}</Text>
          <Text style={styles.bodyText}>{en ? 'Choose a doctor and select which data to share before your consultation.' : 'Bạn có thể chọn bác sĩ và chủ động chọn dữ liệu chia sẻ trước buổi tư vấn.'}</Text>
          <View style={styles.expertRow}><View style={styles.expertAvatar}><Text style={styles.expertInitial}>BS</Text></View><View style={{ flex: 1 }}><Text style={styles.optionTitle}>{en ? 'Doctor selection' : 'Lựa chọn bác sĩ'}</Text><Text style={styles.note}>{en ? 'Illustrative doctor profiles are shown in the prototype.' : 'Hồ sơ bác sĩ minh họa được thể hiện trong prototype.'}</Text></View></View>
          <Pressable style={styles.secondary} onPress={() => Alert.alert(en ? 'Appointments' : 'Lịch tư vấn', en ? 'Doctor selection is a prototype placeholder.' : 'Chức năng chọn bác sĩ đang là dữ liệu minh họa của prototype.')}><Text style={styles.secondaryText}>{en ? 'View appointments' : 'Xem lịch tư vấn'}</Text></Pressable>
        </AppCard>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Your health, going forward' : 'Sức khỏe của bạn trong thời gian tới'}</Text>
          <Text style={styles.bodyText}>{en ? 'Keep recording to give future reports more context. Each saved report retains the data captured when it was created.' : 'Tiếp tục ghi nhận để báo cáo kỳ sau có thêm thông tin. Mỗi bản báo cáo đã lưu giữ nguyên dữ liệu tại thời điểm tạo.'}</Text>
        </AppCard>
        <AppCard><Text style={styles.cardTitle}>{en ? 'Data and aggregation' : 'Dữ liệu và cách tổng hợp'}</Text>
          <Text style={styles.bodyText}>{en ? 'Charts use the latest valid answer to each question per day. Symptom-day counts consider all check-ins. The report retains the source entries.' : 'Biểu đồ dùng giá trị hợp lệ gần nhất cho từng câu trong ngày. Số ngày có biểu hiện tính trên toàn bộ lượt trả lời. Bản báo cáo giữ các lượt nguồn.'}</Text>
          <Text style={styles.bodyText}>{en ? 'The sample score averages sleep quality, well-being, relaxation and activity on a 0–100 scale. The 30-minute activity reference is an illustrative parameter.' : 'Điểm mẫu lấy trung bình của chất lượng ngủ, cảm nhận, mức thư giãn và mức vận động đã quy về 0–100. Mốc vận động 30 phút là tham số minh họa.'}</Text>
          {metricRow('ID', report.id)}{metricRow('AI', report.aiVersion)}{metricRow('Timezone', 'Asia/Ho_Chi_Minh')}
          {metricRow(en ? 'Sample check-ins' : 'Lượt hỏi đáp mẫu', String(data.sampleCount))}
          <View style={styles.sourceTableHeader}><Text style={styles.sourceCell}>{en ? 'Date' : 'Ngày'}</Text><Text style={styles.sourceCell}>{en ? 'Sleep' : 'Ngủ'}</Text><Text style={styles.sourceCell}>{en ? 'Stress' : 'Căng thẳng'}</Text><Text style={styles.sourceCell}>{en ? 'Symptom' : 'Biểu hiện'}</Text></View>
          {data.daily.map(day => <View key={day.date} style={styles.sourceTableRow}>
            <Text style={styles.sourceCell}>{day.date.slice(5)}</Text><Text style={styles.sourceCell}>{day.answers.sleepHours ?? '—'}</Text>
            <Text style={styles.sourceCell}>{day.answers.stress ?? '—'}</Text><Text style={styles.sourceCell}>{day.symptoms.length ? day.symptoms.map(key => key === 'headache' ? (en ? 'Headache' : 'Đau đầu') : key === 'fatigue' ? (en ? 'Fatigue' : 'Mệt mỏi') : (en ? 'Other' : 'Khác')).join(', ') : (day.answers.symptom === 'none' ? (en ? 'None' : 'Không') : '—')}</Text>
          </View>)}
          <Text style={styles.note}>{en ? 'Illustrative data only. This report is not a diagnosis.' : 'Dữ liệu minh họa. Báo cáo này không phải chẩn đoán y khoa.'}</Text>
        </AppCard>
      </>}
    </>;
  };

  const previewReport = useMemo(() => buildReport(), [account, period, from, latestDate, includeHealth, includeMedication, sourceRows, previousRows, subjectName]);
  const startGeneration = () => { if (!includeHealth) { Alert.alert(en ? 'Select health data' : 'Chọn dữ liệu sức khỏe', en ? 'Health data is required.' : 'Cần chọn dữ liệu sức khỏe để tạo báo cáo.'); return; } void createReport(); };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable onPress={goBack} style={styles.back}><LineIcon name="chevron" size={20} color={colors.brand} style={{ transform: [{ rotate: '180deg' }] }}/></Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <LanguagePicker placement="home"/>
        </AppScreenHeader>
        <View style={styles.profileStrip}><Text style={styles.profileName}>{subjectName}</Text><Text style={styles.profileCaption}>{en ? 'Health report · Demo data for frontend flow testing' : 'Báo cáo sức khỏe · Dữ liệu tĩnh dùng kiểm thử giao diện và luồng FE'}</Text></View>
        <ScrollView contentContainerStyle={styles.content}>
          {loading ? <AppCard><Text style={styles.note}>{en ? 'Loading records…' : 'Đang tải dữ liệu…'}</Text></AppCard> :
          !canRead ? <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Access unavailable' : 'Không có quyền truy cập'}</Text><Text style={styles.note}>{en ? 'You do not have permission to view this profile’s health data.' : 'Bạn không có quyền xem dữ liệu sức khỏe của hồ sơ này.'}</Text></AppCard> :
          <>
            {mode === 'analysis' && <>
              <AppCard variant="soft">
                <Text style={styles.cardTitle}>{en ? 'Analysis period' : 'Khoảng thời gian phân tích'}</Text>
                <View style={styles.periods}>{periods.map(days => <Pressable key={days} onPress={() => setPeriod(days)} style={[styles.period, period === days && styles.periodSelected]}><Text style={[styles.periodText, period === days && styles.periodTextSelected]}>{days} {en ? 'days' : 'ngày'}</Text></Pressable>)}</View>
                <View style={styles.coverage}><View style={styles.dot}/><Text style={styles.coverageText}>{summary.covered}/{period} {en ? 'days with records' : 'ngày có dữ liệu'}</Text></View>
                <Text style={styles.note}>{en ? `Prototype data range: ${formatDate(from, en)} – ${formatDate(latestDate, en)} · 180-day sample` : `Khoảng dữ liệu prototype: ${formatDate(from, en)} – ${formatDate(latestDate, en)} · bộ mẫu 180 ngày`}</Text>
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => setMode('preview')}><Text style={styles.secondaryText}>{en ? 'Preview report' : 'Xem trước báo cáo'}</Text></Pressable>
              <Pressable style={styles.primary} onPress={() => setMode('configure')}><Text style={styles.primaryText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Report history' : 'Lịch sử báo cáo'} ({reports.length})</Text></Pressable>
            </>}
            {mode === 'preview' && <>
              {renderReport(previewReport, true)}
              <Pressable style={styles.primary} onPress={() => setMode('configure')}><Text style={styles.primaryText}>{en ? 'Continue to create report' : 'Tiếp tục tạo báo cáo'}</Text></Pressable>
            </>}
            {mode === 'configure' && <>
              <AppCard variant="soft">
                <Text style={styles.cardTitle}>{en ? 'Report settings' : 'Thiết lập báo cáo'}</Text>
                {metricRow(en ? 'Profile' : 'Hồ sơ', subjectName)}
                {metricRow(en ? 'Period' : 'Kỳ báo cáo', `${period} ${en ? 'days' : 'ngày'}`)}
                {metricRow(en ? 'Date range' : 'Khoảng ngày', `${formatDate(from, en)} – ${formatDate(latestDate, en)}`)}
                <Text style={styles.fieldLabel}>{en ? 'Data to include' : 'Dữ liệu đưa vào báo cáo'}</Text>
                <Pressable style={styles.optionRow} onPress={() => setIncludeHealth(value => !value)}><View style={[styles.checkbox, includeHealth && styles.checkboxSelected]}>{includeHealth ? <Text style={styles.checkmark}>✓</Text> : null}</View><View style={{ flex: 1 }}><Text style={styles.optionTitle}>{en ? 'Health check-ins' : 'Dữ liệu hỏi đáp sức khỏe'}</Text><Text style={styles.note}>{en ? 'Required for AI analysis in Flow 12.' : 'Bắt buộc để phân tích AI trong Flow 12.'}</Text></View></Pressable>
                <Pressable style={styles.optionRow} onPress={() => setIncludeMedication(value => !value)}><View style={[styles.checkbox, includeMedication && styles.checkboxSelected]}>{includeMedication ? <Text style={styles.checkmark}>✓</Text> : null}</View><View style={{ flex: 1 }}><Text style={styles.optionTitle}>{en ? 'Medication schedule summary' : 'Tóm tắt lịch uống thuốc'}</Text><Text style={styles.note}>{en ? 'FE demo placeholder; no medication API is connected here.' : 'Phần minh họa FE; hiện chưa kết nối API lịch thuốc trong báo cáo.'}</Text></View></Pressable>
                <Text style={styles.note}>{en ? 'The report is generated from a local static dataset. No health data is sent to an AI service.' : 'Báo cáo được tạo từ bộ dữ liệu tĩnh trên thiết bị. Không gửi dữ liệu sức khỏe đến dịch vụ AI.'}</Text>
              </AppCard>
              <Pressable disabled={saving} style={[styles.primary, saving && styles.disabled]} onPress={startGeneration}><Text style={styles.primaryText}>{en ? 'Generate report' : 'Tạo báo cáo'}</Text></Pressable>
            </>}
            {mode === 'processing' && <AppCard variant="soft">
              <Text style={styles.cardTitle}>{en ? 'Generating your report' : 'Đang tạo báo cáo sức khỏe'}</Text>
              <Text style={styles.bodyText}>{en ? 'Preparing the selected data, calculating indicators and assembling the report…' : 'Đang tổng hợp dữ liệu đã chọn, tính toán chỉ số và hoàn thiện báo cáo…'}</Text>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]}/></View>
              <Text style={styles.progressText}>{progress}%</Text>
              <Text style={styles.note}>{en ? 'Simulated progress for frontend testing. This is not a live AI request.' : 'Tiến trình giả lập để kiểm thử frontend, không phải yêu cầu AI thực tế.'}</Text>
            </AppCard>}
            {mode === 'reports' && <>
              <AppCard variant="soft">
                <Text style={styles.cardTitle}>{en ? 'Saved AI reports' : 'Danh sách báo cáo AI đã tạo'}</Text>
                {reports.length ? reports.map(report => <Pressable key={report.id} style={styles.reportRow} onPress={() => { setSelected(report); setMode('detail'); }}>
                  <View style={styles.reportIcon}><LineIcon name="chart" size={19} color={colors.brand}/></View>
                  <View style={{ flex: 1 }}><Text style={styles.metricValue}>{report.id}</Text><Text style={styles.metricLabel}>{report.periodDays} {en ? 'days' : 'ngày'} · {formatDate(report.from, en)} – {formatDate(report.to, en)}</Text><Text style={styles.status}>{en ? 'Completed · Saved on this device' : 'Hoàn tất · Đã lưu trên thiết bị'}</Text></View>
                  <LineIcon name="chevron" size={17} color={colors.textMuted}/>
                </Pressable>) : <Text style={styles.note}>{en ? 'No reports have been created yet.' : 'Chưa có báo cáo nào được tạo.'}</Text>}
              </AppCard>
              <Pressable style={styles.primary} onPress={() => setMode('configure')}><Text style={styles.primaryText}>{en ? 'Create another report' : 'Tạo báo cáo mới'}</Text></Pressable>
            </>}
            {mode === 'detail' && selected && <>
              {renderReport(selected)}
              <Pressable style={styles.primary} disabled={!!exporting} onPress={() => void exportReport(selected, 'pdf')}><Text style={styles.primaryText}>{exporting === 'pdf' ? (en ? 'Creating PDF…' : 'Đang tạo PDF…') : (en ? 'Export PDF report' : 'Xuất báo cáo PDF')}</Text></Pressable>
              <Pressable style={styles.secondary} disabled={!!exporting} onPress={() => void exportReport(selected, 'html')}><Text style={styles.secondaryText}>{exporting === 'html' ? (en ? 'Creating HTML…' : 'Đang tạo HTML…') : (en ? 'Export HTML report' : 'Xuất báo cáo HTML')}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => void shareReport(selected)}><Text style={styles.secondaryText}>{en ? 'Share report summary' : 'Chia sẻ tóm tắt báo cáo'}</Text></Pressable>
              <Text style={styles.note}>{en ? 'Export opens the system share sheet so you can save the generated file to your device or cloud drive.' : 'Xuất tệp sẽ mở bảng chia sẻ của hệ điều hành để bạn lưu vào thiết bị hoặc dịch vụ lưu trữ.'}</Text>
              <Pressable style={styles.secondary} onPress={() => setMode('full')}><Text style={styles.secondaryText}>{en ? 'Open full report' : 'Xem báo cáo AI đầy đủ'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('sources')}><Text style={styles.secondaryText}>{en ? 'View source records' : 'Truy dữ liệu nguồn'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('share')}><Text style={styles.secondaryText}>{en ? 'Review download & sharing' : 'Rà soát tải xuống và chia sẻ'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Back to report history' : 'Về lịch sử báo cáo'}</Text></Pressable>
            </>}
            {mode === 'full' && selected && <>
              {renderReport(selected)}
              <Pressable style={styles.secondary} onPress={() => setMode('sources')}><Text style={styles.secondaryText}>{en ? 'View all source records' : 'Xem toàn bộ dữ liệu nguồn'}</Text></Pressable>
              <Pressable style={styles.primary} onPress={() => setMode('share')}><Text style={styles.primaryText}>{en ? 'Continue to export & share' : 'Tiếp tục tải xuống và chia sẻ'}</Text></Pressable>
            </>}
            {mode === 'sources' && selected && <>
              <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Snapshot source data' : 'Dữ liệu nguồn của snapshot'}</Text>
                {metricRow(en ? 'Report ID' : 'Mã báo cáo', selected.id)}
                {metricRow(en ? 'Period' : 'Kỳ báo cáo', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}
                {metricRow(en ? 'Source records' : 'Số bản ghi nguồn', String(selected.snapshot.length))}
                <Text style={styles.note}>{en ? 'This is the exact saved snapshot. Later changes to source records do not change this report.' : 'Đây là snapshot đã lưu tại thời điểm tạo. Những thay đổi dữ liệu về sau không làm thay đổi báo cáo này.'}</Text>
              </AppCard>
              {selected.snapshot.length ? selected.snapshot.slice().sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).map(item => <AppCard key={item.id} variant="soft">
                <Text style={styles.metricValue}>{formatDate(item.date, en)} · {item.time}</Text>
                <Text style={styles.bodyText}>{en ? 'Sleep' : 'Ngủ'}: {item.answers?.sleepHours ?? '—'}h · {en ? 'Quality' : 'Chất lượng'}: {item.answers?.sleepQuality ?? '—'}/5 · {en ? 'Energy' : 'Năng lượng'}: {item.answers?.feeling ?? '—'}/5</Text>
                <Text style={styles.bodyText}>{en ? 'Activity' : 'Vận động'}: {item.answers?.activityMinutes ?? '—'} {en ? 'min' : 'phút'} · {en ? 'Stress' : 'Căng thẳng'}: {item.answers?.stress ?? '—'}/5</Text>
                <Text style={styles.note}>{en ? 'Symptoms' : 'Biểu hiện'}: {item.answers?.symptom && item.answers.symptom !== 'none' ? item.answers.symptom : (en ? 'No symptom recorded' : 'Không ghi nhận biểu hiện')} {item.sample ? '· DEMO' : ''}</Text>
              </AppCard>) : <AppCard><Text style={styles.note}>{en ? 'No source records in this snapshot.' : 'Snapshot này không có bản ghi nguồn.'}</Text></AppCard>}
              <Pressable style={styles.primary} onPress={() => setMode('share')}><Text style={styles.primaryText}>{en ? 'Continue to export & share' : 'Tiếp tục tải xuống và chia sẻ'}</Text></Pressable>
            </>}
            {mode === 'share' && selected && <>
              <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Review report before export' : 'Kiểm tra báo cáo trước khi xuất'}</Text>
                {metricRow(en ? 'Report' : 'Báo cáo', selected.id)}
                {metricRow(en ? 'Profile' : 'Hồ sơ', selected.subjectName)}
                {metricRow(en ? 'Period' : 'Kỳ báo cáo', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}
                {metricRow(en ? 'Date range' : 'Khoảng ngày', `${formatDate(selected.from, en)} – ${formatDate(selected.to, en)}`)}
                {metricRow(en ? 'Included source records' : 'Bản ghi nguồn được đưa vào', String(selected.snapshot.length))}
                <Text style={styles.note}>{en ? 'The exported document contains this saved snapshot and embedded charts. No external chart assets are required.' : 'Tệp xuất chứa snapshot đã lưu và biểu đồ nhúng trực tiếp, không phụ thuộc tài nguyên biểu đồ bên ngoài.'}</Text>
              </AppCard>
              <Pressable style={styles.primary} disabled={!!exporting} onPress={() => void exportReport(selected, 'pdf')}><Text style={styles.primaryText}>{exporting === 'pdf' ? (en ? 'Creating PDF…' : 'Đang tạo PDF…') : (en ? 'Create PDF' : 'Tạo tệp PDF')}</Text></Pressable>
              <Pressable style={styles.secondary} disabled={!!exporting} onPress={() => void exportReport(selected, 'html')}><Text style={styles.secondaryText}>{exporting === 'html' ? (en ? 'Creating HTML…' : 'Đang tạo HTML…') : (en ? 'Create HTML' : 'Tạo tệp HTML')}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => void shareReport(selected)}><Text style={styles.secondaryText}>{en ? 'Share report summary' : 'Chia sẻ tóm tắt báo cáo'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('detail')}><Text style={styles.secondaryText}>{en ? 'Back to snapshot details' : 'Quay lại chi tiết snapshot'}</Text></Pressable>
            </>}
          </>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  back: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 24, color: colors.textHeading },
  profileStrip: { paddingHorizontal: 19, paddingBottom: 8 },
  profileName: { fontFamily: 'LatoBold', fontSize: 14, color: colors.textHeading },
  profileCaption: { fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, color: colors.textMuted, marginTop: 3 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 28 },
  cardTitle: { fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, color: colors.textHeading, marginBottom: 8 },
  bodyText: { fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, color: colors.textSection, marginVertical: 5 },
  note: { fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, color: colors.textMuted, marginTop: 8 },
  fieldLabel: { fontFamily: 'LatoBold', fontSize: 13, color: colors.textSection, marginTop: 14, marginBottom: 9 },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  period: { minWidth: 58, paddingHorizontal: 12, height: 39, borderRadius: 12, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  periodSelected: { backgroundColor: colors.surfaceMint, borderColor: colors.brand, borderWidth: 1.5 },
  periodText: { fontFamily: 'LatoRegular', fontSize: 13, color: colors.textMuted },
  periodTextSelected: { fontFamily: 'LatoBold', color: colors.brandDark },
  coverage: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: colors.surfaceSuccess, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, marginTop: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.successText },
  coverageText: { fontFamily: 'LatoBold', fontSize: 12, color: colors.successText },
  metricRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  metricLabel: { flex: 1, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19, color: colors.textMuted },
  metricValue: { flex: 1, fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19, color: colors.textHeading, textAlign: 'right' },
  sourceRow: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  primary: { minHeight: 49, borderRadius: 15, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9 },
  primaryText: { fontFamily: 'LatoBold', fontSize: 15, color: '#FFFFFF' },
  secondary: { minHeight: 48, borderRadius: 15, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9 },
  reportRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  reportIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.surfaceMint, alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: 'LatoBold', fontSize: 11, color: colors.successText, marginTop: 3 },
  scoreLayout: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  scoreRing: { width: 104, height: 104, borderRadius: 52, borderWidth: 9, borderColor: '#DCEAF3', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  scoreNumber: { fontFamily: 'LatoBold', fontSize: 27, color: '#2077D5', lineHeight: 31 },
  scoreDenom: { fontFamily: 'LatoRegular', fontSize: 11, color: '#2077D5' },
  scoreBars: { flex: 1, minWidth: 145 },
  scoreItem: { marginVertical: 6 },
  scoreLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  scoreLabel: { fontFamily: 'LatoRegular', fontSize: 12, color: colors.textSection, flex: 1 },
  scoreValue: { fontFamily: 'LatoBold', fontSize: 12, color: colors.textHeading },
  barTrack: { height: 8, borderRadius: 8, backgroundColor: '#DEF4EB', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 8, backgroundColor: '#128775' },
  reportHeading: { marginHorizontal: 2, marginVertical: 16 },
  eyebrow: { fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18, color: '#286653', marginBottom: 8 },
  reportTitle: { fontFamily: 'LatoBold', fontSize: 24, lineHeight: 31, color: colors.textHeading },
  optionRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.borderDivider },
  optionTitle: { fontFamily: 'LatoBold', fontSize: 14, color: colors.textHeading },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.fieldBorder, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: '#14775E', borderColor: '#14775E' },
  checkmark: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
  progressTrack: { height: 9, borderRadius: 8, backgroundColor: '#D8EEE6', overflow: 'hidden', marginTop: 18 },
  progressFill: { height: 9, borderRadius: 8, backgroundColor: '#168775' },
  progressText: { fontFamily: 'LatoBold', fontSize: 20, color: colors.brand, textAlign: 'right', marginTop: 8 },
  chartBars: { height: 112, flexDirection: 'row', alignItems: 'flex-end', gap: 5, paddingTop: 10, paddingHorizontal: 3 },
  chartColumn: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  chartTrack: { width: '100%', height: 86, justifyContent: 'flex-end', backgroundColor: '#EAF4EF', borderRadius: 5, overflow: 'hidden' },
  chartBar: { width: '100%', backgroundColor: '#168775', borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  chartBarAlt: { width: '100%', backgroundColor: '#70B9C4', borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  chartAxis: { fontFamily: 'LatoRegular', fontSize: 9, color: colors.textMuted, marginTop: 4 },
  disabled: { opacity: 0.55 },
});
