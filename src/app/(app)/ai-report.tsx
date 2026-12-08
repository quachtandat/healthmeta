import { useCallback, useMemo, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi } from '../../features/medications/medicationApi';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type HealthRecord = { id: string; metric: string; value: string; unit: string; time: string; source: string; date: string; actor: string; version: number; sample?: boolean; answers?: Record<string, number | string | null> };
type Report = { id: string; status: 'processing' | 'ready'; period: number; from: string; to: string; created: string; healthRecords: HealthRecord[]; medicationSchedules: unknown[]; medicationReceipts: unknown[]; summary: { records: number; coveredDays: number; avgSleep: number | null; headacheDays: number; fatigueDays: number; score: number | null } };
type Stage = 'overview' | 'create' | 'review' | 'reports' | 'detail';
const green = '#167C70'; const ink = '#334844'; const demoDate = '2026-10-27';
const healthKey = (id: string) => 'HEALMATA_HEALTH_' + id;
const receiptKey = (id: string) => 'HEALMATA_MEDICATION_RECEIPTS_' + id;
const reportKey = (id: string) => 'HEALMATA_AI_REPORTS_' + id;
const periods = [3, 7, 30, 60, 90];

function offsetDate(date: string, offset: number) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}
function summarize(records: HealthRecord[], from: string, to: string, period: number) {
  const daily = new Map<string, Record<string, number | string | null>>();
  for (const record of records) {
    if (!record.answers) continue;
    const current = daily.get(record.date) ?? {};
    for (const [key, value] of Object.entries(record.answers)) if (value !== null && value !== undefined) current[key] = value;
    daily.set(record.date, current);
  }
  const values = (key: string) => [...daily.values()].map(day => day[key]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const average = (items: number[]) => items.length ? items.reduce((sum, value) => sum + value, 0) / items.length : null;
  const sleep = average(values('sleepHours'));
  const scoreParts = [
    average(values('sleepQuality').map(value => (value - 1) * 25)),
    average(values('activityMinutes').map(value => Math.min(100, value / 30 * 100))),
    average(values('feeling').map(value => (value - 1) * 25)),
    average(values('stress').map(value => (5 - value) * 25)),
  ].filter((value): value is number => value !== null);
  const headacheDays = [...daily.values()].filter(day => day.symptom === 'headache').length;
  const fatigueDays = [...daily.values()].filter(day => day.symptom === 'fatigue').length;
  return {
    records: records.filter(record => record.answers).length,
    coveredDays: daily.size,
    avgSleep: sleep,
    headacheDays,
    fatigueDays,
    score: scoreParts.length === 4 ? Math.round(scoreParts.reduce((sum, value) => sum + value, 0) / 4) : null,
  };
}

export default function AIReportScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [stage, setStage] = useState<Stage>('overview');
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [period, setPeriod] = useState(30);
  const [from, setFrom] = useState('2026-09-28');
  const [to, setTo] = useState(demoDate);
  const [includeHealth, setIncludeHealth] = useState(true);
  const [includeMedication, setIncludeMedication] = useState(false);
  const [selected, setSelected] = useState<Report | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [rawHealth, rawReports] = await Promise.all([
        SecureStore.getItemAsync(healthKey(account)),
        SecureStore.getItemAsync(reportKey(account)),
      ]);
      setRecords(rawHealth ? JSON.parse(rawHealth) as HealthRecord[] : []);
      setReports(rawReports ? JSON.parse(rawReports) as Report[] : []);
    } catch { setError('Không đọc được dữ liệu sức khỏe hoặc báo cáo đã lưu.'); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const previewRecords = useMemo(() => records.filter(item => item.date >= from && item.date <= to), [records, from, to]);
  const preview = useMemo(() => summarize(previewRecords, from, to, period), [previewRecords, from, to, period]);

  const setPeriodValue = (days: number) => {
    setPeriod(days);
    setTo(demoDate);
    setFrom(offsetDate(demoDate, 1 - days));
  };
  const reviewRequest = () => {
    setError('');
    const span = (Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000 + 1;
    if (!periods.includes(period) || !Number.isFinite(span) || span !== period || to > demoDate) {
      setError('Khoảng ngày phải khớp kỳ báo cáo và không vượt quá ngày dữ liệu mẫu 27/10/2026.');
      return;
    }
    if (!includeHealth) { setError('Báo cáo AI cần có dữ liệu sức khỏe.'); return; }
    setStage('review');
  };
  const createReport = async () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API tạo báo cáo AI.'); return; }
    try {
      const [rawReceipts, schedules] = await Promise.all([
        SecureStore.getItemAsync(receiptKey(account)),
        includeMedication ? medicationApi.list(account) : Promise.resolve({ items: [] }),
      ]);
      const healthRecords = includeHealth ? previewRecords : [];
      const report: Report = {
        id: 'RPT-AI-' + Date.now(),
        status: 'processing',
        period,
        from,
        to,
        created: '27/10/2026 · 20:45',
        healthRecords,
        medicationSchedules: includeMedication ? schedules.items : [],
        medicationReceipts: includeMedication && rawReceipts ? JSON.parse(rawReceipts) : [],
        summary: summarize(healthRecords, from, to, period),
      };
      const next = [report, ...reports];
      setReports(next);
      await SecureStore.setItemAsync(reportKey(account), JSON.stringify(next));
      setSelected(report);
      setStage('detail');
    } catch (cause) { setError((cause as Error).message || 'Không tạo được báo cáo mẫu.'); }
  };
  const poll = async (report: Report) => {
    const ready = { ...report, status: 'ready' as const };
    const next = reports.map(item => item.id === report.id ? ready : item);
    setReports(next); setSelected(ready);
    await SecureStore.setItemAsync(reportKey(account), JSON.stringify(next));
  };
  const shareReport = async () => {
    if (!selected || selected.status !== 'ready') return;
    try { await Share.share({ title: 'HealMata - Báo cáo sức khỏe', message: JSON.stringify(selected, null, 2) }); }
    catch (cause) { setError((cause as Error).message || 'Không chia sẻ được báo cáo.'); }
  };
  const headerTitle = stage === 'overview' ? 'Phân tích & báo cáo AI' : stage === 'create' ? 'Chuẩn bị báo cáo' : stage === 'review' ? 'Xem lại báo cáo' : stage === 'reports' ? 'Báo cáo của tôi' : 'Báo cáo sức khỏe AI';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'overview' ? router.back() : setStage('overview')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{headerTitle}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {stage === 'overview' && <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Dữ liệu có nguồn, theo kỳ</Text>
            <View style={styles.periods}>{periods.map(days => <Pressable key={days} onPress={() => setPeriodValue(days)} style={[styles.period, period === days && styles.periodOn]}><Text style={[styles.periodText, period === days && styles.periodTextOn]}>{days} ngày</Text></Pressable>)}</View>
            <Info label="Khoảng dữ liệu" value={from + ' → ' + to}/>
            <Info label="Độ phủ" value={preview.coveredDays + ' ngày có dữ liệu / ' + period + ' ngày'}/>
            <Text style={styles.note}>Bản phân tích dùng snapshot dữ liệu mẫu đã lưu. Ngày thiếu vẫn được giữ là thiếu dữ liệu, không tự bù bằng 0.</Text>
            <Action label="Xem trước báo cáo" onPress={() => setStage('create')}/>
            <Action label="Báo cáo của tôi" secondary onPress={() => setStage('reports')}/>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tóm tắt minh họa</Text>
            <Info label="Lượt hỏi đáp" value={String(preview.records)}/>
            <Info label="Ngày có dữ liệu" value={String(preview.coveredDays)}/>
            <Info label="Thời lượng ngủ trung bình" value={preview.avgSleep === null ? '—' : preview.avgSleep.toFixed(1) + ' giờ'}/>
            <Info label="Ngày ghi nhận đau đầu" value={String(preview.headacheDays)}/>
            <Info label="Ngày ghi nhận mệt mỏi" value={String(preview.fatigueDays)}/>
            <Info label="Điểm tổng hợp mẫu" value={preview.score === null ? 'Chưa đủ dữ liệu' : preview.score + '/100'}/>
          </View>
        </>}
        {stage === 'create' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xem lại nội dung sẽ đưa vào</Text>
          <Text style={styles.label}>Kỳ báo cáo</Text>
          <View style={styles.periods}>{periods.map(days => <Pressable key={days} onPress={() => setPeriodValue(days)} style={[styles.period, period === days && styles.periodOn]}><Text style={[styles.periodText, period === days && styles.periodTextOn]}>{days} ngày</Text></Pressable>)}</View>
          <Field label="Từ ngày" value={from} onChangeText={setFrom}/>
          <Field label="Đến ngày" value={to} onChangeText={setTo}/>
          <Toggle label="Số đo và câu trả lời sức khỏe" value={includeHealth} onChange={setIncludeHealth}/>
          <Toggle label="Ghi nhận thuốc và lịch sử tự báo" value={includeMedication} onChange={setIncludeMedication}/>
          <Info label="Mẫu báo cáo" value="Tóm tắt dữ liệu theo kỳ"/>
          <Action label="Xem lại yêu cầu" onPress={reviewRequest}/>
        </View>}
        {stage === 'review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xem lại nội dung sẽ đưa vào</Text>
          <Info label="Chủ dữ liệu" value={user?.fullName || 'HealMata'}/>
          <Info label="Khoảng dữ liệu" value={from + ' → ' + to}/>
          <Info label="Kỳ" value={period + ' ngày'}/>
          <Info label="Sức khỏe" value={includeHealth ? preview.records + ' lượt có dữ liệu' : 'Không đưa vào'}/>
          <Info label="Thuốc" value={includeMedication ? 'Có lịch và ghi nhận thuốc' : 'Không đưa vào'}/>
          <Text style={styles.note}>Báo cáo mô phỏng theo dữ liệu đã lưu. Không tạo chẩn đoán, điểm bệnh lý hoặc lời khuyên điều trị.</Text>
          <Action label="Tạo báo cáo" onPress={() => void createReport()}/>
          <Action label="Quay lại" secondary onPress={() => setStage('create')}/>
        </View>}
        {stage === 'reports' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Các bản đã yêu cầu</Text>
          {!reports.length ? <Text style={styles.note}>Chưa có báo cáo nào.</Text> : reports.map(report => <Pressable key={report.id} style={styles.reportRow} onPress={() => { setSelected(report); setStage('detail'); }}><View style={{flex:1}}><Text style={styles.reportTitle}>{report.id}</Text><Text style={styles.muted}>{report.period} ngày · {report.status === 'ready' ? 'Sẵn sàng' : 'Đang tạo'} · {report.created}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}
          <Action label="Tạo báo cáo mới" onPress={() => setStage('create')}/>
        </View>}
        {stage === 'detail' && selected && <View style={styles.card}>
          <Text style={styles.eyebrow}>BẢN MẪU · DỮ LIỆU SNAPSHOT</Text>
          <Text style={styles.cardTitle}>Báo cáo sức khỏe AI</Text>
          <Info label="Mã báo cáo" value={selected.id}/>
          <Info label="Khoảng dữ liệu" value={selected.from + ' → ' + selected.to}/>
          <Info label="Trạng thái" value={selected.status === 'ready' ? 'Sẵn sàng' : 'Đang tạo'}/>
          <View style={styles.score}><Text style={styles.scoreValue}>{selected.summary.score === null ? '—' : selected.summary.score}</Text><Text style={styles.scoreLabel}>/100 · Điểm tổng hợp minh họa</Text></View>
          <Info label="Lượt hỏi đáp" value={String(selected.summary.records)}/>
          <Info label="Ngày có dữ liệu" value={String(selected.summary.coveredDays)}/>
          <Info label="Ngủ trung bình" value={selected.summary.avgSleep === null ? '—' : selected.summary.avgSleep.toFixed(1) + ' giờ'}/>
          <Info label="Ngày đau đầu" value={String(selected.summary.headacheDays)}/>
          <Info label="Ngày mệt mỏi" value={String(selected.summary.fatigueDays)}/>
          <Text style={styles.note}>Các mối liên hệ chỉ là thống kê mô tả trong dữ liệu mẫu, không chứng minh nguyên nhân hoặc dự đoán bệnh. Kỳ có ngày thiếu được thể hiện đúng độ phủ.</Text>
          <Action label="Kiểm tra trạng thái" secondary onPress={() => void poll(selected)}/>
          <Action label="Chia sẻ báo cáo" onPress={() => void shareReport()}/>
          <Action label="Đặt lịch với bác sĩ" ghost onPress={() => router.push('/appointments')}/>
          <Action label="Xem dữ liệu nguồn" secondary onPress={() => router.push('/health')}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText}:{label:string;value:string;onChangeText:(value:string)=>void}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} style={styles.input}/></View>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(value:boolean)=>void}){return <Pressable onPress={()=>onChange(!value)} style={styles.toggleRow}><Text style={styles.toggleLabel}>{label}</Text><View style={[styles.checkbox,value&&styles.checkboxOn]}>{value?<Text style={styles.check}>✓</Text>:null}</View></Pressable>}
function Action({label,onPress,secondary=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;ghost?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:12},periods:{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:9},period:{paddingHorizontal:12,paddingVertical:9,borderRadius:15,borderWidth:1,borderColor:'#DCE9E2'},periodOn:{backgroundColor:'#E5F5EE',borderColor:green},periodText:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular'},periodTextOn:{color:green,fontFamily:'LatoBold'},info:{minHeight:40,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.3,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:10},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},toggleRow:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#EFF3EF'},toggleLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},checkbox:{width:22,height:22,borderRadius:6,borderWidth:1.5,borderColor:'#B8C9BF',alignItems:'center',justifyContent:'center'},checkboxOn:{backgroundColor:green,borderColor:green},check:{color:'#fff',fontSize:14,fontFamily:'LatoBold'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},ghost:{backgroundColor:'transparent'},reportRow:{minHeight:56,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF',paddingVertical:9},reportTitle:{color:ink,fontFamily:'LatoBold',fontSize:14},muted:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:18,marginTop:4},chevron:{fontSize:26,color:'#A1B1A7'},eyebrow:{color:'#738781',fontFamily:'LatoBold',fontSize:10,letterSpacing:1,marginBottom:8},score:{alignItems:'center',justifyContent:'center',backgroundColor:'#E5F5EE',borderRadius:18,padding:18,marginVertical:14},scoreValue:{color:green,fontFamily:'LatoBold',fontSize:36},scoreLabel:{color:'#526D63',fontFamily:'LatoRegular',fontSize:12},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
