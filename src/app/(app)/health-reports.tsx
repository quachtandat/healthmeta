import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';

type Answers = { feeling?: number; sleepHours?: number; sleepQuality?: number; activityMinutes?: number; stress?: number; symptom?: string; severity?: number | null };
type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string; sample?: boolean; answers?: Answers };
type DailyPoint = { date: string; answers: Answers; symptoms: string[] };
type Aggregate = { from: string; to: string; days: number; records: number; covered: number; sampleCount: number; sleep: number | null; sleepCount: number; headaches: number; fatigue: number; cooccurrence: number; score: number | null; categoryScores: (number | null)[]; daily: DailyPoint[] };
type ReportSnapshot = { id: string; createdAt: string; subjectId: string; subjectName: string; periodDays: number; from: string; to: string; timezone: string; scope: { health: boolean; medication: boolean }; snapshot: HealthEntry[]; ai: Aggregate; previous: Aggregate; aiVersion: string; status: 'ready' | 'processing'; medicineSnapshot?: { schedules: { name: string; time: string }[]; history: { date: string; status: string }[] } };
type Mode = 'analysis' | 'preview' | 'configure' | 'reports' | 'detail' | 'share';
const periods = [3, 7, 30, 60, 90];
const DEMO_DATE = '2026-10-28';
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
  const [includeHealth, setIncludeHealth] = useState(true);
  const [includeMedication, setIncludeMedication] = useState(false);
  const [draftPeriod, setDraftPeriod] = useState(30);
  const [draftFrom, setDraftFrom] = useState(dateOffset(DEMO_DATE, -29));
  const [draftTo, setDraftTo] = useState(DEMO_DATE);
  const [showPeriodOptions, setShowPeriodOptions] = useState(false);
  const [datePicker, setDatePicker] = useState<'from' | 'to' | null>(null);
  const [showSources, setShowSources] = useState(false);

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
      let savedReports = Array.isArray(parsedReports) ? parsedReports : [];
      if (!savedReports.length && merged.length && !isShared) {
        const days = 30, to = DEMO_DATE, start = dateOffset(to, 1 - days), previousStart = dateOffset(start, -days);
        const currentRows = merged.filter(row => row.answers && row.date >= start && row.date <= to);
        const previousRows = merged.filter(row => row.answers && row.date >= previousStart && row.date < start);
        const demoReport = {
          createdAt: '2026-10-28T20:45:00+07:00', subjectId: account,
          subjectName: user?.fullName || 'Ngọc Mai', periodDays: days, from: start, to, timezone: 'Asia/Ho_Chi_Minh',
          scope: { health: true, medication: false }, snapshot: currentRows, ai: aggregate(currentRows, start, to, days),
          previous: aggregate(previousRows, previousStart, dateOffset(start, -1), days), aiVersion: 'mock-1', status: 'ready' as const,
        };
        savedReports = [
          { ...demoReport, id: 'RPT-AI-2' },
          { ...demoReport, id: 'RPT-AI-DEMO-30' },
        ];
        await SecureStore.setItemAsync(reportsKey(account), JSON.stringify(savedReports));
      }
      setReports(savedReports);
    } catch {
      Alert.alert(en ? 'Unable to load reports' : 'Không thể tải báo cáo', en ? 'Please try again.' : 'Vui lòng thử lại.');
    } finally { setLoading(false); }
  }, [account, en, isShared, user?.fullName]);
  useEffect(() => { void load(); }, [load]);

  const latestDate = useMemo(() => entries.reduce((latest, item) => item.date > latest ? item.date : latest, DEMO_DATE), [entries]);
  const from = dateOffset(latestDate, 1 - period);
  const sourceRows = useMemo(() => entries.filter(item => item.answers && item.date >= from && item.date <= latestDate), [entries, from, latestDate]);
  const summary = useMemo(() => aggregate(sourceRows, from, latestDate, period), [sourceRows, from, latestDate, period]);
  const subjectName = isShared ? (en ? 'Shared health profile' : 'Hồ sơ sức khỏe được chia sẻ') : (user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'));

  const buildReport = (options?: { period?: number; from?: string; to?: string; health?: boolean; medication?: boolean }): ReportSnapshot => {
    const days=options?.period??period,start=options?.from??from,end=options?.to??latestDate;
    const health=options?.health??includeHealth,medication=options?.medication??includeMedication;
    const rows=health?entries.filter(row=>row.answers&&row.date>=start&&row.date<=end):[];
    const previousStart=dateOffset(start,-days);
    const previousRows=health?entries.filter(row=>row.answers&&row.date>=previousStart&&row.date<start):[];
    return {id:'RPT-AI-'+Date.now().toString(36).toUpperCase(),createdAt:new Date().toISOString(),subjectId:account,subjectName,
      periodDays:days,from:start,to:end,timezone:'Asia/Ho_Chi_Minh',scope:{health,medication},
      snapshot:rows.map(row=>({...row,answers:row.answers?{...row.answers}:undefined})),
      ai:aggregate(rows,start,end,days),previous:aggregate(previousRows,previousStart,dateOffset(start,-1),days),
      aiVersion:'mock-1',status:'processing',
      ...(medication?{medicineSnapshot:{schedules:[{name:en?'Morning medication':'Thuốc buổi sáng',time:'08:00'},{name:en?'Evening medication':'Thuốc buổi tối',time:'20:00'}],history:[{date:start,status:en?'Taken':'Đã uống'},{date:end,status:en?'Self-reported':'Tự báo'}]}}:{})};
  };
  const openConfigure=()=>{setDraftPeriod(period);setDraftFrom(dateOffset(latestDate,1-period));setDraftTo(latestDate);setIncludeHealth(true);setIncludeMedication(false);setMode('configure');};
  const createReport=async()=>{
    if(!canRead||saving)return;
    const span=(Date.parse(draftTo+'T12:00:00Z')-Date.parse(draftFrom+'T12:00:00Z'))/86400000+1;
    if(!periods.includes(draftPeriod)||!Number.isFinite(span)||span!==draftPeriod||draftFrom>draftTo){
      Alert.alert(en?'Invalid date range':'Khoảng ngày không hợp lệ',en?`Choose exactly ${draftPeriod} days and ensure the start date is not after the end date.`:`Chọn đúng khoảng ${draftPeriod} ngày và đảm bảo ngày bắt đầu không sau ngày kết thúc.`);return;
    }
    if(!includeHealth){Alert.alert(en?'Select health data':'Chọn dữ liệu sức khỏe',en?'Select health data to create an AI report.':'Chọn dữ liệu sức khỏe để tạo báo cáo AI.');return;}
    setSaving(true);
    try{const report=buildReport({period:draftPeriod,from:draftFrom,to:draftTo,health:includeHealth,medication:includeMedication});
      const next=[report,...reports];await SecureStore.setItemAsync(reportsKey(account),JSON.stringify(next));setReports(next);setSelected(report);setMode('reports');
    }catch{Alert.alert(en?'Could not save report':'Không thể lưu báo cáo',en?'Check device storage and try again.':'Kiểm tra bộ nhớ thiết bị rồi thử lại.');}
    finally{setSaving(false);}
  };
  const pollReports=async()=>{
    const next=reports.map(report=>report.status==='processing'?{...report,status:'ready' as const}:report);
    await SecureStore.setItemAsync(reportsKey(account),JSON.stringify(next));setReports(next);
    if(selected)setSelected(next.find(report=>report.id===selected.id)||selected);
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

  const renderScore=(data:Aggregate)=>(
    <AppCard><Text style={styles.reportCardTitle}>{en?'Sample tracking score':'Điểm theo dõi mẫu'}</Text>
      <View style={styles.scoreLayout}><View style={styles.scoreRing}>
        {Array.from({length:120},(_,index)=><View key={index} style={[styles.scoreSegment,{backgroundColor:data.score!==null&&index<Math.round(data.score*1.2)?'#2077D5':'#DFEAF4',transform:[{rotate:String(index*3)+'deg'},{translateY:-45}]}]}/>)}
        <View style={styles.scoreCenter}><Text style={styles.scoreNumber}>{data.score===null?'—':data.score}</Text><Text style={styles.scoreDenom}>/100</Text></View>
      </View>
        <View style={styles.scoreBars}>{(en?['Sleep','Activity','Well-being','Stress balance']:['Giấc ngủ','Vận động','Cảm nhận','Cân bằng căng thẳng']).map((label,index)=><View key={label} style={styles.scoreItem}>
          <View style={styles.scoreLabelRow}><Text style={styles.scoreLabel}>{label}</Text><Text style={styles.scoreValue}>{data.categoryScores[index]===null?'—':Math.round(data.categoryScores[index] as number)}</Text></View>
          <View style={styles.barTrack}><View style={[styles.barFill,{width:`${data.categoryScores[index]||0}%`}]}/></View></View>)}</View></View>
      <Text style={styles.note}>{en?'An illustrative score derived from self-reported answers. The sample formula is listed in report sources.':'Thang điểm minh họa từ câu trả lời tự báo. Công thức mẫu nằm trong phần nguồn báo cáo.'}</Text>
    </AppCard>);
  const renderReport=(report:ReportSnapshot,preview=false)=>{
    const data=report.ai;
    const comparison=data.sleepCount>=3&&report.previous.sleepCount>=3&&data.sleep!==null&&report.previous.sleep!==null
      ?(en?`Average self-reported sleep changed by ${number(data.sleep-report.previous.sleep,en)} hours compared with the previous equal-length period.`:`Thời lượng ngủ trung bình thay đổi ${number(data.sleep-report.previous.sleep,en)} giờ so với kỳ trước có cùng độ dài.`)
      :(en?'At least 3 days of sleep answers in each period are needed for this sample comparison.':'Cần ít nhất 3 ngày trả lời về giấc ngủ ở mỗi kỳ để hiển thị so sánh mẫu.');
    const symptoms=[{key:'headache',label:en?'Headache':'Đau đầu'},{key:'fatigue',label:en?'Fatigue':'Mệt mỏi'},{key:'other',label:en?'Other discomfort':'Khó chịu khác'}];
    const renderTrendChart = (field: 'sleepHours' | 'feeling', maximum: number, label: string) => {
      const width = 330;
      const plotLeft = 40;
      const plotRight = 302;
      const plotTop = 35;
      const plotBottom = 135;
      const points = data.daily.filter(day => typeof day.answers[field] === 'number').map(day => ({
        date: day.date,
        value: day.answers[field] as number,
        x: plotLeft + ((Date.parse(day.date + 'T12:00:00Z') - Date.parse(report.from + 'T12:00:00Z')) / 86400000) / Math.max(1, report.periodDays - 1) * (plotRight - plotLeft),
        y: plotBottom - (day.answers[field] as number) / maximum * (plotBottom - plotTop),
      }));
      const segments = points.slice(1).map((point, index) => {
        const previous = points[index];
        const gap = (Date.parse(point.date + 'T12:00:00Z') - Date.parse(previous.date + 'T12:00:00Z')) / 86400000;
        if (gap !== 1) return null;
        const dx = point.x - previous.x;
        const dy = point.y - previous.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        return <View key={point.date} style={[styles.chartLine, { left: previous.x + dx / 2 - length / 2, top: previous.y + dy / 2 - 1, width: length, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }]} />;
      });
      return <View style={styles.chartBlock}>
        <Text style={styles.chartTitle}>{label}</Text>
        <View style={[styles.lineChart, { width }]}> 
          {[0, 0.5, 1].map((ratio, index) => <Fragment key={index}><View style={[styles.chartGridLine, { top: plotBottom - ratio * (plotBottom - plotTop) }]} /><Text style={[styles.chartAxisLabel, { top: plotBottom - ratio * (plotBottom - plotTop) - 7 }]}>{maximum * ratio}</Text></Fragment>)}
          {segments}
          {points.map(point => <View key={point.date} style={[styles.chartPoint, { left: point.x - 3, top: point.y - 3 }]} />)}
          <Text style={[styles.chartDateLabel, { left: plotLeft }]}>{report.from.slice(5)}</Text>
          <Text style={[styles.chartDateLabel, { right: 28 }]}>{report.to.slice(5)}</Text>
        </View>
      </View>;
    };
    return <>
      <View style={styles.reportHeading}><Text style={styles.eyebrow}>{en?'AI simulated · Sample data':'AI mô phỏng · Dữ liệu mẫu'}</Text><Text style={styles.reportTitle}>{en?'AI health report':'Báo cáo sức khỏe AI'}</Text><Text style={styles.reportDate}>{report.from} – {report.to}</Text></View>
      <AppCard><Text style={styles.reportCardTitle}>{en?'Overview for this period':'Tổng quan trong kỳ'}</Text>
        <Text style={styles.reportBodyText}>{en?`Across the selected ${report.periodDays} days, you have ${data.records} check-ins on ${data.covered} days. The sections below summarize the saved answers.`:`Trong ${report.periodDays} ngày được chọn, bạn có ${data.records} lượt hỏi đáp trên ${data.covered} ngày. Các nội dung bên dưới được tổng hợp từ những câu trả lời đã lưu.`}</Text>
        {!data.records?<Text style={styles.note}>{en?'There are no answers in this time period.':'Chưa có câu trả lời trong khoảng thời gian này.'}</Text>:null}
        <Text style={styles.reportSubheading}>{en?'Key findings':'Điểm đáng chú ý'}</Text>
        {data.sleep!==null?<Text style={styles.reportListItem}>• {en?`Average self-reported sleep was ${number(data.sleep,en)} hours from ${data.sleepCount} days with answers.`:`Thời lượng ngủ tự báo trung bình ${number(data.sleep,en)} giờ từ ${data.sleepCount} ngày trả lời.`}</Text>:null}
        <Text style={styles.reportBodyText}>• {en?`Headaches were reported on ${data.headaches} days with data.`:`Có ghi nhận đau đầu trong ${data.headaches} ngày có dữ liệu.`}</Text>
        <Text style={styles.reportBodyText}>• {en?`Fatigue was reported on ${data.fatigue} days with data.`:`Có ghi nhận mệt mỏi trong ${data.fatigue} ngày có dữ liệu.`}</Text>
        <Text style={styles.reportSubheading}>{en?'Current focus':'Trọng tâm theo dõi'}</Text><Text style={styles.reportBodyText}>{en?'Keep recording how you feel, your sleep and symptoms to compare periods.':'Tiếp tục ghi cảm nhận, giấc ngủ và biểu hiện để có thể đối chiếu giữa các kỳ.'}</Text>
      </AppCard>
      {renderScore(data)}
      <AppCard><Text style={styles.reportCardTitle}>{en?'Trends over time':'Xu hướng theo thời gian'}</Text>
        {renderTrendChart('sleepHours', 10, en ? 'Self-reported sleep duration' : 'Thời lượng ngủ tự báo')}
        {renderTrendChart('feeling', 5, en ? 'Self-reported well-being · scale 1–5' : 'Cảm nhận tự báo · thang 1–5')}
        <Text style={styles.reportSubheading}>{en?'Days with reported symptoms':'Số ngày ghi nhận biểu hiện'}</Text>
        {symptoms.map(item=>{const count=data.daily.filter(day=>day.symptoms.includes(item.key)).length;return <View key={item.key} style={styles.symptomRow}><View style={styles.metricRow}><Text style={styles.metricLabel}>{item.label}</Text><Text style={styles.metricValue}>{count}</Text></View><View style={styles.barTrack}><View style={[styles.barFill,{width:`${count/Math.max(1,report.periodDays)*100}%`}]}/></View></View>;})}
        <Text style={styles.reportBodyText}>{comparison}</Text><Text style={styles.note}>{en?'Missing days remain empty. Averages use valid answers within the selected period.':'Ngày trống được giữ nguyên. Các số trung bình dùng những câu trả lời hợp lệ trong kỳ.'}</Text>
      </AppCard>
      {!preview&&<>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Signals to follow up':'Tín hiệu cần theo dõi'}</Text><Text style={styles.reportBodyText}>{en?'Compare symptom days with self-reported sleep and stress in the source table.':'Đối chiếu các ngày có biểu hiện với giấc ngủ và mức căng thẳng tự báo trong bảng nguồn.'}</Text>
          <Text style={styles.reportSubheading}>{en?'What to track next':'Theo dõi trong kỳ tới'}</Text><Text style={styles.reportBodyText}>{en?'If a symptom recurs, record its time and discomfort level to provide more context when speaking with a professional.':'Ghi lại thời điểm và mức khó chịu nếu biểu hiện lặp lại, để bổ sung thông tin khi trao đổi với chuyên gia.'}</Text><Text style={styles.note}>{en?'AI content and scores are simulated from fictional data to test the report interface and flow.':'Nội dung AI và điểm số đang được mô phỏng từ dữ liệu giả để thử giao diện và luồng báo cáo.'}</Text></AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Co-occurring factors':'Yếu tố xuất hiện cùng nhau'}</Text><Text style={styles.reportBodyText}>{en?`On ${data.cooccurrence} days, a symptom was reported alongside self-reported stress of 4 or 5. These observations occurred together in the data.`:`Trong ${data.cooccurrence} ngày, biểu hiện được ghi cùng mức căng thẳng tự báo 4 hoặc 5. Hai thông tin này cùng xuất hiện trong dữ liệu.`}</Text><Text style={styles.note}>{en?'More context and professional assessment are needed to explain causes.':'Cần thêm thông tin và đánh giá chuyên môn để giải thích nguyên nhân.'}</Text></AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Personal tracking plan':'Kế hoạch theo dõi cá nhân'}</Text><Text style={styles.reportSubheading}>{en?'Over the next 7 days':'Trong 7 ngày tới'}</Text>
          <Text style={styles.reportBodyText}>• {en?'Choose a convenient time to complete a daily check-in.':'Chọn một thời điểm thuận tiện để hoàn thành lượt hỏi đáp hằng ngày.'}</Text><Text style={styles.reportBodyText}>• {en?'Record when a symptom appears and how uncomfortable it feels.':'Ghi thêm thời điểm xuất hiện và mức khó chịu của biểu hiện bạn muốn theo dõi.'}</Text>
          <Text style={styles.reportSubheading}>{en?'Longer-term tracking':'Theo dõi dài hơn'}</Text><Text style={styles.reportBodyText}>• {en?'Compare 30-, 60- and 90-day reports as data becomes available.':'So sánh báo cáo 30, 60 và 90 ngày khi có đủ dữ liệu.'}</Text><Text style={styles.reportBodyText}>• {en?'Choose the changes and questions you would like to discuss with a doctor.':'Chọn những thay đổi và câu hỏi bạn muốn trao đổi với bác sĩ.'}</Text></AppCard>
        <AppCard><Text style={styles.expertCardTitle}>{en?'Expert consultation':'Trao đổi cùng chuyên gia'}</Text><Text style={styles.expertIntro}>{en?'Choose a doctor and select which data to share before your consultation.':'Bạn có thể chọn bác sĩ và chủ động chọn dữ liệu chia sẻ trước buổi tư vấn.'}</Text>
          {[
            {name:'BS. Cindy Hoa',specialty:'Nội tổng quát',image:require('../../assets/doctor-cindy.png')},
            {name:'BS. Laura Kim',specialty:'Chăm sóc ban đầu',image:require('../../assets/doctor-avatar.png')},
            {name:'BS. Chris Tan',specialty:'Y học gia đình',image:require('../../assets/doctor-chris.png')},
          ].map((doctor,index)=><View key={doctor.name} style={styles.expertRow}><View style={styles.expertPhotoFrame}><Image source={doctor.image} style={index === 0 ? styles.expertPhotoCindy : styles.expertPhoto}/></View><View style={styles.expertCopy}><Text style={styles.expertName}>{doctor.name}</Text><Text style={styles.expertMeta}>{doctor.specialty}</Text></View><Pressable style={styles.expertScheduleButton} onPress={() => router.push({pathname:'/consultation',params:{doctor:String(index)}} as Href)}><Text style={styles.expertScheduleText}>{en?'View consultation schedule':'Xem lịch tư vấn'}</Text></Pressable></View>)}</AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Your health, going forward':'Sức khỏe của bạn trong thời gian tới'}</Text><View style={styles.forwardRow}><Image source={require('../../assets/mascot-large-original.png')} style={styles.forwardMascot} accessibilityLabel="HealMata"/><Text style={styles.forwardText}>{en?'Keep recording to give future reports more context. Each saved report retains the data captured when it was created.':'Tiếp tục ghi nhận để báo cáo kỳ sau có thêm thông tin. Mỗi bản báo cáo đã lưu giữ nguyên dữ liệu tại thời điểm tạo.'}</Text></View></AppCard>
        <AppCard style={styles.sourceCard}>
          <Pressable style={styles.sourceToggle} onPress={() => setShowSources(value => !value)}>
            <View style={{ width: 0, height: 0, borderLeftWidth: 6, borderTopWidth: 4, borderBottomWidth: 4, borderLeftColor: "#111111", borderTopColor: "transparent", borderBottomColor: "transparent", transform: [{ rotate: showSources ? "90deg" : "0deg" }] }}/>
            <Text style={styles.sourceTitle}>{en?'Data and aggregation':'Dữ liệu và cách tổng hợp'}</Text>
          </Pressable>
          {showSources && <>
            <Text style={styles.sourceParagraph}>{en?`Check-in data on ${data.covered} / ${report.periodDays} days`:`${data.covered} / ${report.periodDays} ngày có dữ liệu hỏi đáp`}</Text>
            <Text style={styles.sourceParagraph}>{en?`${data.sampleCount} check-ins are sample data`:`${data.sampleCount} lượt là dữ liệu mẫu`}</Text>
            <Text style={styles.sourceParagraph}>{en?'Charts use the latest valid answer to each question per day. Symptom-day counts consider all check-ins. The report retains the source entries.':'Biểu đồ dùng giá trị hợp lệ gần nhất cho từng câu trong ngày. Số ngày có biểu hiện tính trên toàn bộ lượt trả lời. Bản báo cáo giữ các lượt nguồn.'}</Text>
            <Text style={styles.sourceParagraph}>{en?'The sample score averages sleep quality, well-being, relaxation and activity on a 0–100 scale. The 30-minute activity reference is an illustrative parameter.':'Điểm mẫu lấy trung bình của chất lượng ngủ, cảm nhận, mức thư giãn và mức vận động đã quy về 0–100. Mốc vận động 30 phút là tham số minh họa.'}</Text>
            <View style={styles.sourceSummary}>
              {metricRow('ID',report.id)}
              {metricRow('AI',report.aiVersion)}
              {metricRow('Timezone','Asia/Ho_Chi_Minh')}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.sourceTable}>
                <View style={styles.sourceTableHeader}>
                  <Text style={[styles.sourceCell,styles.sourceDateCell]}>{en?'Date':'Ngày'}</Text>
                  <Text style={[styles.sourceCell,styles.sourceSleepCell]}>{en?'Sleep (hours)':'Ngủ (giờ)'}</Text>
                  <Text style={[styles.sourceCell,styles.sourceStressCell]}>{en?'Stress (1–5)':'Căng thẳng (1–5)'}</Text>
                  <Text style={[styles.sourceCell,styles.sourceSymptomCell]}>{en?'Symptom':'Biểu hiện'}</Text>
                </View>
                {data.daily.map(day=><View key={day.date} style={styles.sourceTableRow}>
                  <Text style={[styles.sourceCell,styles.sourceDateCell]}>{day.date.slice(5)}</Text>
                  <Text style={[styles.sourceCell,styles.sourceSleepCell]}>{day.answers.sleepHours??'—'}</Text>
                  <Text style={[styles.sourceCell,styles.sourceStressCell]}>{day.answers.stress??'—'}</Text>
                  <Text style={[styles.sourceCell,styles.sourceSymptomCell]}>{day.symptoms.length?day.symptoms.map(symptom=>symptom==='headache'?(en?'Headache':'Đau đầu'):symptom==='fatigue'?(en?'Fatigue':'Mệt mỏi'):(en?'Other discomfort':'Khó chịu khác')).join(', '):(day.answers.symptom==='none'?(en?'No symptom reported':'Không có biểu hiện muốn ghi'):'—')}</Text>
                </View>)}
              </View>
            </ScrollView>
            <Pressable style={styles.sourceButton} onPress={() => router.push('/health')}>
              <Text style={styles.sourceButtonText}>{en?'Open source records':'Mở ghi nhận nguồn'}</Text>
            </Pressable>
          </>}
        </AppCard>
      </>}
      {report.medicineSnapshot && <AppCard><Text style={styles.reportCardTitle}>{en?'Medication':'Thuốc'}</Text><Text style={styles.reportBodyText}>{en?'Medication schedules':'Số lịch thuốc'}: {report.medicineSnapshot.schedules.length}</Text><Text style={styles.reportBodyText}>{en?'Medication events':'Số sự kiện thuốc'}: {report.medicineSnapshot.history.length}</Text>{report.medicineSnapshot.schedules.map(item=><Text key={item.name} style={styles.reportBodyText}>{item.name} · {item.time}</Text>)}</AppCard>}
    </>;
  };
  const title = mode === 'analysis' ? (en ? 'AI analysis & reports' : 'Phân tích & báo cáo AI') :
    mode === 'preview' ? (en ? 'Preview AI report' : 'Xem trước báo cáo AI') :
    mode === 'configure' ? (en ? 'Prepare report' : 'Chuẩn bị báo cáo') :
    mode === 'reports' ? (en ? 'My reports' : 'Báo cáo của tôi') :
    mode === 'share' ? (en ? 'Review file before sharing' : 'Xem lại tệp báo cáo') :
    (en ? 'Report details' : 'Chi tiết báo cáo');
  const goBack = () => {
    if (mode === 'analysis') router.back();
    else if (mode === 'preview' || mode === 'configure' || mode === 'reports') setMode('analysis');
    else if (mode === 'share') setMode('detail');
    else setMode('reports');
  };
  const metricRow = (label: string, value: string) => <View style={styles.sourceSummaryRow} key={label}><Text style={styles.sourceSummaryLabel}>{label}</Text><Text style={styles.sourceSummaryValue}>{value}</Text></View>;
  const previewReport = useMemo(() => buildReport({ period, from, to: latestDate, health: true, medication: false }), [account, period, from, latestDate, entries, subjectName]);
  const selectPeriod = (days: number) => {
    setPeriod(days); setDraftPeriod(days); setDraftFrom(dateOffset(latestDate, 1 - days)); setDraftTo(latestDate); setShowPeriodOptions(false);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable onPress={goBack} style={styles.back}><LineIcon name="chevron" size={20} color="#087B68" style={{ transform: [{ rotate: '180deg' }] }}/></Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={en?'Help':'Trợ giúp'} onPress={() => router.push('/help' as Href)} style={styles.helpButton}><View style={styles.helpCircle}><Text style={styles.helpQuestion}>?</Text></View></Pressable>
          <LanguagePicker placement="home"/>
        </AppScreenHeader>
        <AppProfileStrip />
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
                <Text style={styles.note}>{en ? `Sample data anchor · ${DEMO_DATE}` : `Mốc dữ liệu mẫu · ${DEMO_DATE}`}</Text>
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => setMode('preview')}><Text style={styles.secondaryText}>{en ? 'Preview sample report' : 'Xem trước báo cáo mẫu'}</Text></Pressable>
              <Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text></Pressable>
              {renderReport(previewReport, true)}
            </>}
            {mode === 'preview' && <>{renderReport(previewReport)}<Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable></>}
            {mode === 'configure' && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text>
                <Text style={styles.fieldLabel}>{en ? 'Time period' : 'Khoảng thời gian'}</Text>
                <Pressable style={styles.selectField} onPress={() => setShowPeriodOptions(value => !value)}>
                  <Text style={styles.selectValue}>{draftPeriod} {en ? 'days' : 'ngày'}</Text>
                  <LineIcon name="chevron" size={17} color="#526D63" style={{ transform: [{ rotate: showPeriodOptions ? '270deg' : '90deg' }] }}/>
                </Pressable>
                {showPeriodOptions && <View style={styles.selectOptions}>{periods.map(days => <Pressable key={days} style={[styles.selectOption, draftPeriod === days && styles.selectOptionActive]} onPress={() => { setDraftPeriod(days); setDraftFrom(dateOffset(draftTo, 1 - days)); setShowPeriodOptions(false); }}>
                  <Text style={[styles.selectOptionText, draftPeriod === days && styles.selectOptionTextActive]}>{days} {en ? 'days' : 'ngày'}</Text>
                </Pressable>)}</View>}
                <Text style={styles.fieldLabel}>{en ? 'From date' : 'Từ ngày'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Choose start date' : 'Chọn ngày bắt đầu'} style={styles.datePickerField} onPress={() => setDatePicker('from')}>
                  <Text style={styles.datePickerValue}>{formatDate(draftFrom, en)}</Text><View style={styles.calendarIcon}><View style={styles.calendarTop}/><View style={styles.calendarGrid}><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/></View></View>
                </Pressable>
                <Text style={styles.fieldLabel}>{en ? 'To date' : 'Đến ngày'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Choose end date' : 'Chọn ngày kết thúc'} style={styles.datePickerField} onPress={() => setDatePicker('to')}>
                  <Text style={styles.datePickerValue}>{formatDate(draftTo, en)}</Text><View style={styles.calendarIcon}><View style={styles.calendarTop}/><View style={styles.calendarGrid}><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/></View></View>
                </Pressable>
                {datePicker && <DateTimePicker value={new Date(`${datePicker === 'from' ? draftFrom : draftTo}T12:00:00`)} mode="date" display="default" minimumDate={datePicker === 'to' ? new Date(`${draftFrom}T12:00:00`) : undefined} onChange={(event, selectedDate) => {
                  if (event.type === 'dismissed') { setDatePicker(null); return; }
                  if (selectedDate) {
                    const value = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth()+1).padStart(2,'0')}-${String(selectedDate.getDate()).padStart(2,'0')}`;
                    if (datePicker === 'from') {
                      setDraftFrom(value);
                      if (value > draftTo) setDraftTo(value);
                    } else setDraftTo(value);
                  }
                  setDatePicker(null);
                }}/ >}
                <Text style={styles.fieldLabel}>{en ? 'Report contents' : 'Nội dung đưa vào báo cáo'}</Text>
                <Pressable style={styles.optionRow} onPress={() => setIncludeHealth(value => !value)}><View style={[styles.checkbox, includeHealth && styles.checkboxSelected]}>{includeHealth ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Health answers and measurements' : 'Câu trả lời và số đo sức khỏe'}</Text></Pressable>
                <Pressable style={styles.optionRow} onPress={() => setIncludeMedication(value => !value)}><View style={[styles.checkbox, includeMedication && styles.checkboxSelected]}>{includeMedication ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Include medication schedules and self-reports' : 'Thêm lịch thuốc và ghi nhận tự báo'}</Text></Pressable>
              </AppCard>
              <Pressable disabled={saving} style={[styles.gradientButton, saving && styles.disabled]} onPress={() => void createReport()}><View style={styles.gradientFill}><Text style={styles.gradientButtonText}>{saving ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Create report' : 'Tạo báo cáo')}</Text></View></Pressable>
              <Text style={styles.reportRetentionNote}>{en ? 'Saved reports retain their original data and content. Create a new report to include updated data.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text>
            </>}
            {mode === 'reports' && <>
              <Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text>
                {reports.length ? reports.map((report, index) => <Pressable key={report.id} style={[styles.reportRow, index > 0 && styles.reportRowDivider]} onPress={() => { setSelected(report); setShowSources(false); setMode('detail'); }}>
                  <View style={styles.reportIcon}><View style={styles.fileGlyph}><View style={styles.fileFold}/><View style={styles.fileLine}/><View style={[styles.fileLine, styles.fileLineShort]}/></View></View><View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.reportId}>{report.id}</Text>
                    <Text style={styles.reportMeta}>{report.periodDays} {en ? 'days' : 'ngày'} · {report.status === 'ready' ? (en ? 'Ready' : 'Sẵn sàng') : (en ? 'Generating' : 'Đang tạo')}</Text>
                    <Text style={styles.reportMeta}>{formatDate(report.createdAt.slice(0, 10), en)} · {report.createdAt.slice(11, 16)}</Text>
                  </View><LineIcon name="chevron" size={15} color="#A1B1A7"/>
                </Pressable>) : <Text style={styles.note}>{en ? 'There are no reports yet.' : 'Chưa có báo cáo nào.'}</Text>}
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => void pollReports()}><Text style={styles.secondaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable>
            </>}
            {mode === 'detail' && selected && <>
              {selected.status === 'processing' ? <AppCard><Text style={styles.cardTitle}>{en ? 'Report is being generated' : 'Báo cáo đang được tạo'}</Text><Text style={styles.bodyText}>{en ? 'The report job has been saved. Check its status to open the completed snapshot.' : 'Job báo cáo đã được lưu. Kiểm tra tiến độ để mở snapshot sau khi hoàn tất.'}</Text><Pressable style={styles.primary} onPress={() => void pollReports()}><Text style={styles.primaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable></AppCard> : <>
                {renderReport(selected)}
                <Pressable style={styles.gradientButton} onPress={() => setMode('share')}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Review file before sharing' : 'Xem lại tệp báo cáo'}</Text></ImageBackground></Pressable>
                <Text style={styles.note}>{en ? 'Saved reports keep their data and content. Create a new report to include updated records.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text>
              </>}
            </>}
            {mode === 'share' && selected && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Review file before sharing' : 'Xem lại tệp trước khi chia sẻ'}</Text>{metricRow('ID', selected.id)}{metricRow(en ? 'Period' : 'Khoảng thời gian', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}<Text style={styles.note}>{en ? 'Saved reports retain the original data and content. Create a new report to include updated records.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text></AppCard>
              <Pressable disabled={!!exporting} style={[styles.gradientButton, !!exporting && styles.disabled]} onPress={() => void exportReport(selected, 'html')}><View style={styles.gradientFill}><Text style={styles.gradientButtonText}>{exporting === 'html' ? (en ? 'Preparing file…' : 'Đang chuẩn bị tệp…') : (en ? 'Download full report' : 'Tải bản báo cáo đầy đủ')}</Text></View></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('detail')}><Text style={styles.secondaryText}>{en ? 'Back to report' : 'Quay lại báo cáo'}</Text></Pressable>
            </>}
          </>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );

}

const styles = StyleSheet.create({
  background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},
  back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  headerTitle:{flex:1,fontFamily:'LatoBold',fontSize:18,lineHeight:24,color:'#29483E'},
  helpButton:{position:'absolute',right:105,top:11,width:44,height:44,alignItems:'center',justifyContent:'center'},helpCircle:{width:18,height:18,borderWidth:1.5,borderColor:'#087B68',borderRadius:9,alignItems:'center',justifyContent:'center'},helpQuestion:{fontFamily:'LatoBold',fontSize:12,lineHeight:15,color:'#087B68'},
  
  content:{paddingHorizontal:19,paddingTop:8,paddingBottom:28},
  cardTitle:{fontFamily:'LatoBold',fontSize:17,lineHeight:23,color:'#29483E',marginBottom:8},
  bodyText:{fontFamily:'LatoRegular',fontSize:13,lineHeight:20,color:'#526D63',marginVertical:5},
  note:{fontFamily:'LatoRegular',fontSize:12,lineHeight:19,color:'#738781',marginTop:8},
  fieldLabel:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#39594B',marginTop:14,marginBottom:8},
  selectField:{minHeight:46,borderWidth:1,borderColor:'#DCE6E0',borderRadius:10,backgroundColor:'#FFFFFF',paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  selectValue:{fontFamily:'LatoRegular',fontSize:15,color:'#334844'},selectOptions:{borderWidth:1,borderColor:'#E4ECE8',borderRadius:12,backgroundColor:'#FFFFFF',marginTop:6,overflow:'hidden'},
  selectOption:{minHeight:42,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionActive:{backgroundColor:'#E9F8F2'},
  selectOptionText:{fontFamily:'LatoRegular',fontSize:14,color:'#526D63'},selectOptionTextActive:{fontFamily:'LatoBold',color:'#087B68'},
  coverage:{flexDirection:'row',alignItems:'center',gap:7,alignSelf:'flex-start',backgroundColor:'#E6F7EF',borderRadius:20,paddingHorizontal:10,paddingVertical:6,marginTop:14},
  dot:{width:6,height:6,borderRadius:3,backgroundColor:'#348B74'},coverageText:{fontFamily:'LatoBold',fontSize:12,color:'#348B74'},
  metricRow:{minHeight:36,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#E4ECE8'},
  metricLabel:{flex:1,fontFamily:'LatoRegular',fontSize:13,lineHeight:19,color:'#738781'},metricValue:{flex:1,fontFamily:'LatoBold',fontSize:13,lineHeight:19,color:'#334844',textAlign:'right'},
  primary:{minHeight:46,borderRadius:15,backgroundColor:'#087B68',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},
  primaryText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#FFFFFF'},
  secondary:{minHeight:46,borderRadius:15,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},
  secondaryText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},
  gradientButton:{alignSelf:'stretch',height:46,minHeight:46,borderRadius:15,alignItems:'stretch',justifyContent:'center',padding:0,marginTop:10,overflow:'hidden'},
  gradientButtonText:{fontFamily:'LatoBold',fontSize:14,lineHeight:20,color:'#FFFFFF',textAlign:'center'},
  aiReportButtonText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#24675E',textAlign:'center'},
  gradientFill:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#087B68',alignItems:'center',justifyContent:'center',paddingHorizontal:14},
  datePickerField:{minHeight:47,borderWidth:1,borderColor:'#DFE9E2',borderRadius:13,backgroundColor:'#FFFFFF',paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  datePickerValue:{fontFamily:'LatoRegular',fontSize:15,lineHeight:21,color:'#334844'},
  calendarIcon:{width:19,height:19,borderWidth:1.5,borderColor:'#526D63',borderRadius:4,overflow:'hidden'},calendarTop:{height:5,borderBottomWidth:1.2,borderBottomColor:'#526D63',backgroundColor:'#E8F2EC'},calendarGrid:{flex:1,flexDirection:'row',flexWrap:'wrap',justifyContent:'space-evenly',alignContent:'space-evenly',paddingHorizontal:2},calendarDot:{width:3,height:3,borderRadius:1,backgroundColor:'#526D63'},
  reportRetentionNote:{fontFamily:'LatoRegular',fontSize:12,lineHeight:18,color:'#738781',textAlign:'left',marginTop:8,marginBottom:4,paddingHorizontal:0},
  reportHeading:{marginHorizontal:2,marginVertical:18},reportCardTitle:{fontFamily:'LatoBold',fontSize:18,lineHeight:25,color:'#29483E',marginBottom:13},reportBodyText:{fontFamily:'LatoRegular',fontSize:14,lineHeight:22,color:'#526D63',marginVertical:5},reportSubheading:{fontFamily:'LatoBold',fontSize:16,lineHeight:24,color:'#334844',marginTop:16,marginBottom:8},reportListItem:{fontFamily:'LatoRegular',fontSize:16,lineHeight:25,color:'#334844',marginVertical:4},reportDate:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#526D63',marginTop:9,marginBottom:9},eyebrow:{fontFamily:'LatoBold',fontSize:12,lineHeight:18,letterSpacing:1,color:'#286653',marginBottom:8},
  reportTitle:{fontFamily:'LatoBold',fontSize:24,lineHeight:31,color:'#29483E',marginBottom:8},
  scoreLayout:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:18},
  scoreRing:{width:112,height:112,borderRadius:56,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',position:'relative'},
  scoreSegment:{position:'absolute',top:'50%',left:'50%',width:3,height:12,borderRadius:6,marginLeft:-1.5,marginTop:-6},
  scoreCenter:{width:82,height:82,borderRadius:41,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  scoreNumber:{fontFamily:'LatoBold',fontSize:27,lineHeight:31,color:'#2077D5'},scoreDenom:{fontFamily:'LatoRegular',fontSize:12,color:'#2077D5'},
  scoreBars:{flex:1,minWidth:130},scoreItem:{marginVertical:6},scoreLabelRow:{flexDirection:'row',justifyContent:'space-between',gap:6,marginBottom:4},
  scoreLabel:{fontFamily:'LatoRegular',fontSize:13,lineHeight:20,color:'#39594B',flex:1},scoreValue:{fontFamily:'LatoBold',fontSize:13,lineHeight:20,color:'#334844'},
  barTrack:{height:8,borderRadius:8,backgroundColor:'#DEF4EB',overflow:'hidden'},barFill:{height:8,borderRadius:8,backgroundColor:'#128775'},
  chartBlock:{marginTop:10},chartTitle:{fontFamily:'LatoBold',fontSize:16,lineHeight:24,color:'#334844',marginBottom:8},
  chartBars:{height:122,flexDirection:'row',alignItems:'flex-end',gap:4,paddingTop:8,paddingHorizontal:2},
  chartColumn:{flex:1,height:'100%',alignItems:'center',justifyContent:'flex-end'},chartTrack:{width:'100%',height:88,justifyContent:'flex-end',backgroundColor:'#EAF4EF',borderRadius:4,overflow:'hidden'},
  chartBar:{width:'100%',backgroundColor:'#128775',borderTopLeftRadius:4,borderTopRightRadius:4},chartBarAlt:{backgroundColor:'#70B9C4'},
  chartMissing:{height:2,width:'100%',backgroundColor:'#DCE8E2'},chartAxis:{fontFamily:'LatoRegular',fontSize:9,color:'#738781',marginTop:4},
  symptomRow:{marginBottom:8},periodOptions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  periodOption:{minHeight:38,paddingHorizontal:11,borderRadius:10,borderWidth:1,borderColor:'#B9D7CD',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  periodOptionSelected:{backgroundColor:'#E1F5EB',borderColor:'#14775E',borderWidth:1.5},
  periodOptionText:{fontFamily:'LatoRegular',fontSize:13,color:'#526D63'},periodOptionTextSelected:{fontFamily:'LatoBold',color:'#14775E'},
  dateInput:{minHeight:47,borderWidth:1,borderColor:'#DFE9E2',borderRadius:13,backgroundColor:'#FFFFFF',paddingHorizontal:12,fontFamily:'LatoRegular',fontSize:15,color:'#334844'},
  optionRow:{minHeight:54,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderTopWidth:1,borderTopColor:'#E1EBE5'},
  optionTitle:{fontFamily:'LatoRegular',fontSize:14,lineHeight:20,color:'#39594B',flex:1},
  checkbox:{width:21,height:21,borderRadius:5,borderWidth:1.5,borderColor:'#B9D7CD',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  checkboxSelected:{backgroundColor:'#14775E',borderColor:'#14775E'},checkmark:{fontFamily:'LatoBold',fontSize:14,color:'#FFFFFF'},
  reportRow:{minHeight:55,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13},reportRowDivider:{borderTopWidth:1,borderTopColor:'#EDF1EE'},
  reportIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},fileGlyph:{width:15,height:19,borderWidth:1.5,borderColor:'#46AA93',borderRadius:2,alignItems:'flex-start',justifyContent:'flex-end',paddingHorizontal:3,paddingBottom:3,position:'relative'},fileFold:{position:'absolute',top:-1,right:-1,width:5,height:5,borderLeftWidth:1.5,borderBottomWidth:1.5,borderColor:'#46AA93',backgroundColor:'#E6F6EE'},fileLine:{width:8,height:1,borderRadius:1,backgroundColor:'#46AA93',marginBottom:3},fileLineShort:{width:6},reportId:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#29483E'},reportMeta:{fontFamily:'LatoRegular',fontSize:11,lineHeight:15,color:'#738781',marginTop:5},
  status:{fontFamily:'LatoBold',fontSize:12,marginTop:3},statusReady:{color:'#348B74'},statusProcessing:{color:'#9B742C'},
  expertCardTitle:{fontFamily:'LatoBold',fontSize:17,lineHeight:23,color:'#29483E',marginBottom:13},expertIntro:{fontFamily:'LatoRegular',fontSize:13,lineHeight:19.5,color:'#526D63',marginVertical:9},
  expertRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,paddingVertical:14,borderTopWidth:1,borderTopColor:'#E1EBE5'},
  expertPhotoFrame:{width:48,height:48,borderRadius:24,overflow:'hidden',flexShrink:0,backgroundColor:'#E6F6EE'},expertPhoto:{width:48,height:48,borderRadius:24,resizeMode:'cover'},expertPhotoCindy:{position:'absolute',top:0,left:0,width:48,height:87,resizeMode:'stretch'},expertCopy:{flex:1,minWidth:140},expertName:{fontFamily:'LatoBold',fontSize:14,lineHeight:21,color:'#334844'},expertMeta:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#738781',marginTop:0},expertRating:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#526D63',marginTop:4},expertScheduleButton:{width:'100%',minHeight:46,borderRadius:15,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:3},expertScheduleText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},
  forwardRow:{flexDirection:'row',alignItems:'center',gap:12},forwardMascot:{width:74,height:78,resizeMode:'contain',flexShrink:0},forwardText:{flex:1,fontFamily:'LatoRegular',fontSize:12,lineHeight:18,color:'#526D63'},sourceTitle:{fontFamily:'LatoBold',fontSize:15,lineHeight:22,color:'#29483E',marginBottom:0},
  sourceToggle:{flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:8},
  lineChart:{height:180,maxWidth:'100%',alignSelf:'center',position:'relative',marginTop:8,overflow:'hidden'},
  chartGridLine:{position:'absolute',left:40,right:28,height:1,backgroundColor:'#DCE8E2'},chartAxisLabel:{position:'absolute',left:4,fontFamily:'LatoRegular',fontSize:10,lineHeight:14,color:'#8AA18F'},
  chartLine:{position:'absolute',height:2,backgroundColor:'#128775'},
  chartPoint:{position:'absolute',width:6,height:6,borderRadius:3,backgroundColor:'#128775'},
  chartDateLabel:{position:'absolute',bottom:8,fontFamily:'LatoRegular',fontSize:10,lineHeight:14,color:'#8AA18F'},
  expertAvatar:{width:48,height:48,borderRadius:24,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},expertInitial:{fontFamily:'LatoBold',fontSize:15,color:'#168775'},
  sourceCard:{padding:14,marginTop:14,marginBottom:14,borderRadius:15,borderColor:'#DCE7E0',shadowOpacity:0,elevation:0},sourceParagraph:{fontFamily:'LatoRegular',fontSize:13,lineHeight:19.5,color:'#526D63',marginVertical:9},sourceSummary:{marginVertical:0},sourceSummaryRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},sourceSummaryLabel:{flex:1,minWidth:80,fontFamily:'LatoRegular',fontSize:12,lineHeight:17,color:'#738781'},sourceSummaryValue:{maxWidth:'65%',fontFamily:'LatoRegular',fontSize:12,lineHeight:17,color:'#334844',textAlign:'right'},sourceButton:{width:'100%',minHeight:46,borderWidth:1,borderColor:'#DFE9E3',borderRadius:15,backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},sourceButtonText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},sourceTable:{minWidth:346,width:346},
  sourceTableHeader:{minWidth:346,flexDirection:'row',marginTop:12},
  sourceTableRow:{minWidth:346,flexDirection:'row'},
  sourceCell:{fontFamily:'LatoRegular',fontSize:11,lineHeight:16,color:'#526D63',paddingVertical:9,paddingHorizontal:5,borderBottomWidth:1,borderBottomColor:'#EDF2EE'},sourceDateCell:{width:58},sourceSleepCell:{width:72},sourceStressCell:{width:104},sourceSymptomCell:{width:112,textAlign:'right'},disabled:{opacity:0.5},
});