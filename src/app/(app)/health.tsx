import { useCallback, useEffect, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Alert, Image, ImageBackground, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LineIcon } from '../../components/LineIcon';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Entry = { id: string; metric: string; value: string; unit: string; time: string; source: string; date: string; actor: string; version: number; sample?: boolean; answers?: Record<string, number | string | null>; previous?: Entry; reason?: string };
const keyFor = (id: string) => `HEALMATA_HEALTH_${id}`;
const draftKeyFor = (id: string) => `HEALMATA_HEALTH_DRAFT_${id}`;
const green = '#087B68';
const mascot = require('../../assets/healmata-mascot.png');
const PROTOTYPE_DATE = '2026-10-27';
const healthDate = () => PROTOTYPE_DATE;
const clockNow=()=> '20:45';
const displayDate=(date:string)=>date.split('-').reverse().join('/');
const dateOffset=(date:string,offset:number)=>{const value=new Date(date+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+offset);return value.toISOString().slice(0,10)};

const createPrototypeAIRecords=(actor:string):Entry[]=>{
  const rows:Entry[]=[];
  for(let index=0;index<180;index++){
    if(index%13===0&&index<177)continue;
    const stress=1+((index*3+Math.floor(index/8))%5);
    const sleepHours=5+((index+Math.floor(index/7))%5);
    const symptom=index%5===0?'headache':index%9===0?'fatigue':'none';
    rows.push({id:'AI-DEMO-MAI-'+index,metric:'AI hỏi đáp',value:'Lượt hỏi đáp sức khỏe',unit:'',date:dateOffset(PROTOTYPE_DATE,index-179),time:'20:30',source:'Dữ liệu mẫu',actor,version:1,sample:true,answers:{feeling:2+index%4,sleepHours,sleepQuality:2+index%4,activityMinutes:[0,15,30,45,60][index%5],stress,symptom,severity:symptom==='none'?null:1+index%3}});
  }
  return rows;
};
export default function HealthScreen() {
  const params = useLocalSearchParams<{ mode?: string; profileId?: string; proxy?: string }>();
  const { language } = useLanguage(); const en = language === 'en';
  const user = useAuthStore((state) => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  const [activeProfileId, setActiveProfileId] = useState((typeof params.profileId === 'string' && params.profileId) || (isCaregiver ? 'prototype-mai' : user?.userId ?? 'local'));
  const viewingSharedProfile = isCaregiver && activeProfileId === 'prototype-mai';
  const proxyEntry = params.proxy === '1';
  const account = activeProfileId;
  const profileName = viewingSharedProfile ? (en ? 'Ngoc Mai' : 'Ngọc Mai') : (user?.fullName || (en ? 'My profile' : 'Của tôi'));
  const actorName = user?.role === 'caregiver2' ? 'Lan' : (user?.fullName || 'Minh');
  const [canRead, setCanRead] = useState(!viewingSharedProfile); const [canWrite, setCanWrite] = useState(!viewingSharedProfile); const [canEdit, setCanEdit] = useState(!viewingSharedProfile); const [accessLoading, setAccessLoading] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]); const [showAllEntries, setShowAllEntries] = useState(false); const [mode, setMode] = useState<'list'|'choose'|'profile'|'analysis'|'feeling'|'measure'|'review'|'ai'|'ai-review'|'detail'|'edit'|'edit-review'|'chart'>(params.mode === 'measure' ? 'measure' : params.mode === 'choose' ? 'choose' : 'list');
  const [analysisPeriodDays,setAnalysisPeriodDays]=useState(30);const [analysisPeriodOpen,setAnalysisPeriodOpen]=useState(false);const [analysisReturnMode,setAnalysisReturnMode]=useState<'list'|'chart'>('list');
  const [metric, setMetric] = useState(en ? 'Blood pressure' : 'Huyết áp'); const [value, setValue] = useState(''); const [unit, setUnit] = useState('mmHg'); const [time, setTime] = useState('09:30'); const [measurementDate, setMeasurementDate] = useState(PROTOTYPE_DATE); const [source, setSource] = useState(proxyEntry ? (en ? 'Family member entry' : 'Người thân nhập hộ') : (en ? 'Self-reported' : 'Tự nhập'));
  const [metricOpen, setMetricOpen] = useState(false); const [unitOpen, setUnitOpen] = useState(false); const [sourceOpen, setSourceOpen] = useState(false); const [calendarOpen,setCalendarOpen]=useState(false); const [calendarMonth,setCalendarMonth]=useState(()=>new Date(PROTOTYPE_DATE+'T12:00:00')); const [timePickerOpen,setTimePickerOpen]=useState(false); const [timeDraftDate,setTimeDraftDate]=useState(()=>{const date=new Date();date.setHours(9,30,0,0);return date}); const [selectedHour,setSelectedHour]=useState('09'); const [selectedMinute,setSelectedMinute]=useState('30'); const [selectedPeriod,setSelectedPeriod]=useState<'SA'|'CH'>('SA');
  const [chartPeriod,setChartPeriod]=useState('Tuần'); const [chartPeriodOpen,setChartPeriodOpen]=useState(false);
  const [aiIndex,setAiIndex]=useState(0);const [answers,setAnswers]=useState<Record<string,number|string|null>>({});const [selectedEntry,setSelectedEntry]=useState<Entry|null>(null);const [editValue,setEditValue]=useState('');const [editTime,setEditTime]=useState('');const [editReason,setEditReason]=useState('');
  const questions=[{key:'feeling',title:en?'How do you feel today?':'Hôm nay bạn cảm thấy thế nào?',options:en?['Very energetic','Quite comfortable','Okay','A little tired','Very tired']:['Rất khỏe khoắn','Khá thoải mái','Bình thường','Hơi mệt','Rất mệt']},{key:'sleepHours',title:en?'About how long did you sleep last night?':'Đêm qua bạn ngủ khoảng bao lâu?',options:[4,5,6,7,8,9].map(value=>String(value)+(en?' hours':' giờ'))},{key:'sleepQuality',title:en?'How was your sleep last night?':'Bạn thấy giấc ngủ đêm qua thế nào?',options:en?['Very poor','Not restful','Fair','Quite good','Very good']:['Rất khó ngủ','Ngủ chưa ngon','Tạm ổn','Ngủ khá ngon','Rất ngon giấc']},{key:'activityMinutes',title:en?'About how long were you active today?':'Hôm nay bạn vận động khoảng bao lâu?',options:en?['0 minutes','15 minutes','30 minutes','45 minutes','60 minutes']:['0 phút','15 phút','30 phút','45 phút','60 phút']},{key:'stress',title:en?'How stressed did you feel today?':'Mức căng thẳng bạn cảm nhận hôm nay?',options:en?['Very relaxed','A little stressed','Moderately stressed','Quite stressed','Very stressed']:['Rất thư giãn','Ít căng thẳng','Căng thẳng vừa','Khá căng thẳng','Rất căng thẳng']},{key:'symptom',title:en?'What symptom would you like to record today?':'Bạn muốn ghi lại biểu hiện nào hôm nay?',options:en?['No symptom to record','Headache','Fatigue','Other discomfort']:['Không có biểu hiện muốn ghi','Đau đầu','Mệt mỏi','Khó chịu khác']},{key:'severity',title:en?'How uncomfortable was that symptom?':'Biểu hiện đó gây khó chịu ở mức nào?',options:en?['Very mild','Mild','Moderate','Quite a lot','Very strong']:['Rất nhẹ','Nhẹ','Vừa','Khá nhiều','Rất nhiều']}];
  const questionValues:(number|string)[][]=[[5,4,3,2,1],[4,5,6,7,8,9],[1,2,3,4,5],[0,15,30,45,60],[1,2,3,4,5],['none','headache','fatigue','other'],[1,2,3,4,5]];
  const load = useCallback(async () => {
    setAccessLoading(true);
    try {
      let readAllowed = true, writeAllowed = true, editAllowed = true;
      if (viewingSharedProfile) {
        const rawInvite = await SecureStore.getItemAsync('HEALMATA_FAMILY_SHARED_INVITE');
        const invite = rawInvite ? JSON.parse(rawInvite) as { status?: string; scopes?: string[] } : null;
        const scopes = (invite?.scopes || []).map(scope => scope.toLocaleLowerCase());
        const has = (...terms: string[]) => scopes.some(scope => terms.some(term => scope.includes(term)));
        readAllowed = invite?.status === 'active' && has('dữ liệu sức khỏe', 'health records');
        writeAllowed = readAllowed && has('nhập hộ', 'on your behalf');
        editAllowed = readAllowed && has('hiệu chỉnh', 'amend');
      }
      setCanRead(readAllowed); setCanWrite(writeAllowed); setCanEdit(editAllowed);
      if (!readAllowed) { setEntries([]); return; }
      const [rawEntries, rawDraft] = await Promise.all([
        SecureStore.getItemAsync(keyFor(account)),
        SecureStore.getItemAsync(draftKeyFor(account)),
      ]);
      const parsed = JSON.parse(rawEntries || '[]') as Partial<Entry>[];
      const normalized = Array.isArray(parsed) ? parsed.map(entry => ({ ...entry, id: entry.id || String(Date.now()), metric: entry.metric || 'Sức khỏe', value: entry.value || '', unit: entry.unit || '', time: entry.time || '—', source: entry.source || 'Tự báo', date: entry.date || new Date().toISOString().slice(0, 10), actor: entry.actor || '—', version: entry.version || 1 })) : [];
      // Restore the complete AI sample history from the mentor prototype (180-day range, 166 rows).
      const userEntries = normalized.filter(entry => !entry.id.startsWith('AI-DEMO-MAI-'));
      const baseEntries:Entry[] = userEntries.length ? userEntries : [
        { id:'h1',metric:'Huyết áp',value:'118 / 76',unit:'mmHg',date:PROTOTYPE_DATE,time:'07:30',source:'Tự nhập',actor:user?.fullName||'Ngọc Mai',version:1 },
        { id:'h2',metric:'Cảm nhận',value:'Bình thường',unit:'',date:PROTOTYPE_DATE,time:'08:15',source:'Tự báo',actor:user?.fullName||'Ngọc Mai',version:1 }
      ];
      const aiSamples=normalized.some(entry=>entry.id.startsWith('AI-DEMO-MAI-'))?normalized.filter(entry=>entry.id.startsWith('AI-DEMO-MAI-')):createPrototypeAIRecords(user?.fullName||'Ngọc Mai');
      const completeEntries=[...baseEntries,...aiSamples].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
      if(completeEntries.length!==normalized.length||completeEntries.some((entry,index)=>entry.id!==normalized[index]?.id))await SecureStore.setItemAsync(keyFor(account),JSON.stringify(completeEntries));
      setEntries(completeEntries);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as { answers?: Record<string, number | string | null>; index?: number; time?: string };
        setAnswers(draft.answers || {});
        setAiIndex(Math.max(0, draft.index || 0));
        if (draft.time) setTime(draft.time);
      }
    } catch { setEntries([]); }
    finally { setAccessLoading(false); }
  }, [account, viewingSharedProfile]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => {
    if (params.mode === 'choose') setMode('choose');
    else if (params.mode === 'chart') setMode('chart');
    else if (params.mode === 'list') setMode('list');
  }, [params.mode]);
  const formatTime=(raw:string)=>{const [h,m]=raw.split(':').map(Number);if(!Number.isFinite(h)||!Number.isFinite(m))return raw;return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'SA':'CH'}`};
  const dateFromTime=(raw:string)=>{const [hours,minutes]=raw.split(':').map(Number);const date=new Date();date.setHours(Number.isFinite(hours)?hours:9,Number.isFinite(minutes)?minutes:30,0,0);return date};
  const timeFromDate=(date:Date)=>`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
  const calendarYear=calendarMonth.getFullYear(); const calendarMonthIndex=calendarMonth.getMonth();
  const calendarMonthLabel=calendarMonth.toLocaleDateString(en?'en-US':'vi-VN',{month:'long',year:'numeric'});
  const calendarLeadingDays=new Date(calendarYear,calendarMonthIndex,1).getDay();
  const calendarDayCount=new Date(calendarYear,calendarMonthIndex+1,0).getDate();
  const calendarCells:(number|null)[]=[...Array.from({length:calendarLeadingDays},()=>null),...Array.from({length:calendarDayCount},(_,index)=>index+1)];
  while(calendarCells.length%7!==0)calendarCells.push(null);
  const chooseMeasurementDate=(day:number)=>{setMeasurementDate(`${calendarYear}-${String(calendarMonthIndex+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`);setCalendarOpen(false)};
  const openTimePicker=()=>{
    setCalendarOpen(false);
    const [rawHour,rawMinute]=time.split(':').map(Number);
    const hour=Number.isFinite(rawHour)?rawHour:9;
    const minute=Number.isFinite(rawMinute)?rawMinute:30;
    setSelectedHour(String(hour%12||12).padStart(2,'0'));
    setSelectedMinute(String(minute).padStart(2,'0'));
    setSelectedPeriod(hour>=12?'CH':'SA');
    const selected=dateFromTime(time);
    if(Platform.OS==='android'){
      setTimePickerOpen(open=>!open);
      return;
    }
    setTimeDraftDate(selected);setTimePickerOpen(true);
  };
  const chooseMeasurementTime=(hour:string,minute:string,period:'SA'|'CH')=>{
    setSelectedHour(hour);setSelectedMinute(minute);setSelectedPeriod(period);
    let hour24=Number(hour)%12;
    if(period==='CH')hour24+=12;
    setTime(`${String(hour24).padStart(2,'0')}:${minute}`);
  };
  const confirmTimePicker=()=>{setTime(timeFromDate(timeDraftDate));setTimePickerOpen(false)};
  const selectMetric = (name: string, u: string) => { setMetric(name); setUnit(u); setValue(name==='Blood pressure'||name==='Huyết áp'?'118 / 76':name==='Heart rate'||name==='Nhịp tim'?'72':name==='Weight'||name==='Cân nặng'?'65':'36.5'); setMode('measure'); setMetricOpen(false); };
  const save = async (v = value, m = metric, u = unit, src = source) => {
    const next = [{ id: String(Date.now()), metric: m, value: v, unit: u, time, source: src, date:measurementDate, actor:user?.fullName||user?.email||'—', version:1 }, ...entries];
    setEntries(next); await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next)); setMode('list');
  };
  const saveAI=async()=>{if(!/^\d{2}:\d{2}$/.test(time)){Alert.alert(en?'Check the time':'Kiểm tra thời điểm',en?'Use HH:mm format.':'Nhập giờ theo định dạng HH:mm.');return}const answersToSave={...answers};await SecureStore.deleteItemAsync(draftKeyFor(account));setAnswers({});setAiIndex(0);if(Object.values(answersToSave).every(answer=>answer===null)){setMode('list');return}const stamp=String(Date.now());const entry:Entry={id:stamp,metric:en?'AI check-in':'AI hỏi đáp',value:en?'Health check-in':'Lượt hỏi đáp sức khỏe',unit:'',time,source:en?'Self-reported':'Tự báo',date:healthDate(),actor:user?.fullName||user?.email||'—',version:1,answers:answersToSave};const next=[entry,...entries];setEntries(next);await SecureStore.setItemAsync(keyFor(account),JSON.stringify(next));setMode('list')};
  const saveEdit=async()=>{if(!selectedEntry)return;const amended:Entry={...selectedEntry,value:editValue,time:editTime,version:selectedEntry.version+1,previous:selectedEntry,reason:editReason,actor:user?.fullName||user?.email||'—'};const next=entries.map(x=>x.id===selectedEntry.id?amended:x);setEntries(next);await SecureStore.setItemAsync(keyFor(account),JSON.stringify(next));setSelectedEntry(amended);setMode('detail')};
  const answerQuestion=(answer:number|string|null)=>{const next={...answers,[questions[aiIndex].key]:answer};setAnswers(next);void SecureStore.setItemAsync(draftKeyFor(account),JSON.stringify({answers:next,index:aiIndex,time}));};
  const previousQuestion=()=>{const nextIndex=Math.max(0,aiIndex-1);setAiIndex(nextIndex);void SecureStore.setItemAsync(draftKeyFor(account),JSON.stringify({answers,index:nextIndex,time}));};
  const continueQuestion=(override?:number|string|null)=>{const q=questions[aiIndex];const answer=override===undefined?answers[q.key]:override;if(answer===undefined){Alert.alert(en?'Choose an answer':'Hãy chọn câu trả lời',en?'Select an answer or skip this question.':'Chọn câu trả lời hoặc bỏ qua câu hỏi.');return}const next={...answers,[q.key]:answer};if(q.key==='symptom'&&(answer===null||answer==='none'))delete next.severity;setAnswers(next);const limit=next.symptom&&next.symptom!=='none'?7:6;const nextIndex=aiIndex+1>=limit?aiIndex:aiIndex+1;void SecureStore.setItemAsync(draftKeyFor(account),JSON.stringify({answers:next,index:nextIndex,time}));if(aiIndex+1>=limit)setMode('ai-review');else setAiIndex(aiIndex+1)};
  const startAI=()=>{if(!Object.keys(answers).length){setAnswers({});setAiIndex(0);setTime(clockNow());}setMode('ai')};
  const review = () => {
    if (!value.trim()) { Alert.alert(en ? 'Enter a value' : 'Nhập giá trị', en ? 'Add a value before reviewing.' : 'Hãy nhập giá trị trước khi xem lại.'); return; }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { Alert.alert(en ? 'Check the time' : 'Kiểm tra thời điểm', en ? 'Use 24-hour HH:mm format.' : 'Nhập giờ theo định dạng 24 giờ HH:mm.'); return; }
    const expectedUnit:Record<string,string>={'Blood pressure':'mmHg','Huyết áp':'mmHg','Heart rate':'bpm','Nhịp tim':'bpm','Weight':'kg','Cân nặng':'kg','Temperature':'°C','Nhiệt độ':'°C'};
    if(expectedUnit[metric]!==unit){Alert.alert(en?'Check the unit':'Kiểm tra đơn vị',en?'Choose the unit that matches the measurement.':'Đơn vị chưa phù hợp với chỉ số đã chọn.');return}
    const isPressure=metric==='Blood pressure'||metric==='Huyết áp';
    if (isPressure && !/^\d+\s*\/\s*\d+$/.test(value)) { Alert.alert(en ? 'Check the value' : 'Kiểm tra giá trị', en ? 'Enter both values, for example 118 / 76.' : 'Nhập đủ hai số, ví dụ 118 / 76.'); return; }
    if (!isPressure && !Number.isFinite(Number(value.replace(',', '.')))) { Alert.alert(en ? 'Check the value' : 'Kiểm tra giá trị', en ? 'Enter a valid number.' : 'Nhập một số hợp lệ.'); return; }
    setMode('review');
  };
  const title = en ? 'Health' : (viewingSharedProfile ? 'Sức khỏe của mẹ' : 'Sức khỏe của tôi');
  const modeTitle=mode==='list'?title:mode==='profile'?(en?'Choose profile':'Chọn hồ sơ'):mode==='analysis'?(en?'AI analysis & reports':'Phân tích & báo cáo AI'):mode==='choose'?(en?'AI health check-in':'AI hỏi thăm sức khỏe'):mode==='ai'?(en?'Health check-in':'AI hỏi thăm sức khỏe'):mode==='ai-review'?(en?'Review answers':'Xem lại câu trả lời'):mode==='measure'?(en?'Add a measurement':'Nhập số đo'):mode==='review'?(en?'Review entry':'Xem lại ghi nhận'):mode==='detail'?(en?'Health record':'Chi tiết sức khỏe'):mode==='edit'||mode==='edit-review'?(en?'Amend record':'Hiệu chỉnh sức khỏe'):mode==='chart'?(en?'Health chart':'Biểu đồ sức khỏe'):(en?'How are you feeling?':'Bạn cảm thấy thế nào?');
const goBack=()=>{if(mode==='list')router.back();else if(mode==='profile')setMode('list');else if(mode==='analysis')setMode(analysisReturnMode);else if(mode==='choose')router.back();else if(mode==='ai-review')setMode('ai');else if(mode==='ai'){if(aiIndex>0)previousQuestion();else setMode('choose')}else if(mode==='measure'||mode==='feeling')setMode('choose');else if(mode==='edit')setMode('detail');else if(mode==='detail')setMode('list');else if(mode==='chart')setMode('list');else setMode(mode==='review'?'measure':'list')};
  const answerLabel=(key:string,raw:number|string|null|undefined)=>{if(raw===null||raw===undefined)return en?'Skipped':'Đã bỏ qua';const index=questions.findIndex(q=>q.key===key);if(index<0)return String(raw);if(key==='sleepHours')return String(raw)+' '+(en?'hours':'giờ');if(key==='activityMinutes')return String(raw)+' '+(en?'minutes':'phút');const optionIndex=questionValues[index].findIndex(value=>String(value)===String(raw));return optionIndex>=0?questions[index].options[optionIndex]:String(raw)};
  const answerLabels=(entry:Pick<Entry,'answers'>)=>{if(!entry.answers)return null;return questions.filter(q=>entry.answers?.[q.key]!==undefined&&(q.key!=='severity'||entry.answers?.symptom&&entry.answers.symptom!=='none')).map(q=><View key={q.key} style={s.answerRow}><Text style={s.answerQuestion}>{q.title}</Text><Text style={s.answerText}>{answerLabel(q.key,entry.answers?.[q.key])}</Text></View>)};
  const chartTo=PROTOTYPE_DATE;
  const chartStart=new Date(chartTo+'T12:00:00Z');
  if(chartPeriod==='Ngày'){}else if(chartPeriod==='Tuần')chartStart.setUTCDate(chartStart.getUTCDate()-6);else if(chartPeriod==='Tháng')chartStart.setUTCDate(1);else if(chartPeriod==='Quý')chartStart.setUTCMonth(Math.floor(chartStart.getUTCMonth()/3)*3,1);else if(chartPeriod==='Năm')chartStart.setUTCMonth(0,1);
  const chartFrom=chartStart.toISOString().slice(0,10);
  const chartPeriodLabel=en?({'Ngày':'Day','Tuần':'Week','Tháng':'Month','Quý':'Quarter','Năm':'Year'} as Record<string,string>)[chartPeriod]:chartPeriod;
  const chartRows=entries.filter(entry=>(entry.metric==='Huyết áp'||entry.metric==='Blood pressure')&&entry.date>=chartFrom&&entry.date<=chartTo&&/^\d+\s*\/\s*\d+$/.test(entry.value)).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const chartMinutes=Math.max(1,(Date.parse(chartTo)-Date.parse(chartFrom))/60000+1439);
  const chartValues=chartRows.flatMap(entry=>entry.value.split('/').map(Number));
  const chartLow=Math.floor(Math.min(50,...chartValues)/10)*10-10,chartHigh=Math.ceil(Math.max(140,...chartValues)/10)*10+10;
  const chartY=(value:number)=>135-100*(value-chartLow)/(chartHigh-chartLow);
  const chartPoints=chartRows.map(entry=>{const values=entry.value.split('/').map(Number);const [hours,mins]=entry.time.split(':').map(Number);const offset=(Date.parse(entry.date)-Date.parse(chartFrom))/60000+hours*60+mins;return {entry,x:45+250*offset/chartMinutes,values,top:chartY(values[0]),bottom:chartY(values[1])}});
  const analysisFrom=dateOffset(PROTOTYPE_DATE,1-analysisPeriodDays);
  const analysisEntries=entries.filter(entry=>entry.answers&&entry.date>=analysisFrom&&entry.date<=PROTOTYPE_DATE);
  const analysisCoveredDays=new Set(analysisEntries.map(entry=>entry.date)).size;
  const analysisAverage=(key:string)=>{const values=analysisEntries.map(entry=>Number(entry.answers?.[key])).filter(value=>Number.isFinite(value));return values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null};
  const analysisSymptomDays=new Set(analysisEntries.filter(entry=>entry.answers?.symptom&&entry.answers.symptom!=='none').map(entry=>entry.date)).size;
  const analysisFatigueDays=new Set(analysisEntries.filter(entry=>entry.answers?.symptom==='fatigue').map(entry=>entry.date)).size;
  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={s.background}><SafeAreaView style={s.safe} edges={[]}><View style={s.header}><Pressable onPress={goBack} style={s.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: "180deg" }] }} /></Pressable><Text style={s.head}>{modeTitle}</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/help' as never)} style={s.help}><Text style={s.helpText}>?</Text></Pressable><LanguagePicker placement="home" /></View>
  <View style={s.contextStrip}><Pressable accessibilityRole="button" onPress={()=>setMode('profile')} style={s.profileSwitch}><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={s.profileName}>{profileName}</Text><Text numberOfLines={1} style={s.profileSubtitle}>{en?'Switch profile · '+actorName:'Đổi hồ sơ · '+actorName}</Text></View><LineIcon name="chevron" size={16} color="#526D63" /></Pressable></View>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    {mode === 'profile' && <View style={s.card}><Text style={s.cardTitle}>{en?'Who are you viewing?':'Bạn đang xem ai?'}</Text><Pressable style={s.secondary} onPress={()=>{setActiveProfileId(user?.userId||'local');setMode('list')}}><Text style={s.secondaryText}>{en?'My profile':'Hồ sơ của tôi'}</Text></Pressable>{isCaregiver?<Pressable style={s.secondary} onPress={()=>{setActiveProfileId('prototype-mai');setMode('list')}}><Text style={s.secondaryText}>{en?'Ngoc Mai':'Ngọc Mai'}</Text></Pressable>:null}<Text style={s.muted}>{en?'Records and drafts remain separate for each profile.':'Dữ liệu và bản nháp được giữ riêng theo từng hồ sơ.'}</Text></View>}
    {mode === 'list' && <>
      <Pressable onPress={startAI}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}><Text style={s.gradientActionText}>{en?'Start AI check-in':'Bắt đầu hỏi đáp'}</Text></ImageBackground></Pressable>
      <Pressable style={s.secondary} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}><Text style={s.secondaryText}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text></Pressable>
      <View style={s.sectionHeading}><Text style={s.section}>{en?'Recent health entries':'Các ghi nhận gần đây'}</Text></View>
      {entries.length ? <View style={s.historyCard}>{(showAllEntries?entries:entries.slice(0,8)).map((e,index,visible) => <Pressable key={e.id} style={[s.historyRow,index===visible.length-1&&{borderBottomWidth:0}]} onPress={()=>{setSelectedEntry(e);setMode('detail')}}>
        <View style={s.historyIcon}><LineIcon name="heart" size={20} color="#46AA93" /></View>
        <View style={{flex:1,minWidth:0}}><Text style={s.historyTitle}>{e.metric}</Text><Text style={s.historyMeta}>{e.date} · {e.time}</Text><Text style={s.historyMeta}>{e.answers?answerLabel('feeling',e.answers.feeling):e.value+(e.unit?' '+e.unit:'')}</Text></View><LineIcon name="chevron" size={15} color="#A1B1A7" />
      </Pressable>)}</View> : <View style={s.card}><Text style={s.cardTitle}>{en?'No entries in this period':'Chưa có ghi nhận trong kỳ này'}</Text></View>}
      {entries.length>8&&<Pressable style={s.link} onPress={()=>setShowAllEntries(!showAllEntries)}><Text style={s.linkText}>{showAllEntries?(en?'Show less history':'Thu gọn lịch sử'):(en?'Show all '+entries.length+' records':'Xem tất cả '+entries.length+' ghi nhận')}</Text></Pressable>}
      <Pressable style={s.secondary} onPress={()=>setMode('chart')}><Text style={s.secondaryText}>{en?'View basic chart':'Xem biểu đồ cơ bản'}</Text></Pressable>
      <ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={[s.gradientAction,{marginTop:10}]}><Text style={s.gradientActionText}>{en?'AI analysis & reports':'Phân tích & báo cáo AI'}</Text></ImageBackground>
    </>}
    {mode === 'choose' && <>
      <View style={s.card}>
        <View style={s.hero}>
          <Image source={mascot} resizeMode="contain" style={s.mascot}/>
          <View style={s.heroCopy}>
            <Text style={s.heroTitle}>{en?'AI health check-in':'AI hỏi thăm sức khỏe'}</Text>
            <Text style={s.heroCaption}>{en?'Answer a few short questions to record how you feel and your daily activities.':'Trả lời vài câu ngắn để ghi lại cảm nhận và sinh hoạt hôm nay.'}</Text>
          </View>
        </View>
        <Pressable onPress={startAI}>
          <ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}>
            <Text style={s.gradientActionText}>{en?'Start check-in':'Bắt đầu hỏi đáp'}</Text>
          </ImageBackground>
        </Pressable>
      </View>
      <View style={s.card}>
        <Pressable style={s.historyAction} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}>
          <View style={s.historyIcon}>
            <View style={s.plusMark}><View style={s.plusHorizontal}/><View style={s.plusVertical}/></View>
          </View>
          <View style={{flex:1}}>
            <Text style={s.rowTitle}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text>
            <Text style={s.rowSubtitle}>{en?'Value, unit and source are recorded':'Giá trị, đơn vị và nguồn rõ ràng'}</Text>
          </View>
          <LineIcon name="chevron" size={16} color="#A1B1A7" />
        </Pressable>
      </View>
      <Text style={s.disclaimer}>{en?'Sample questions branch based on your answers. You can skip any question.':'Câu hỏi mẫu có nhánh theo câu trả lời. Bạn có thể bỏ qua từng câu.'}</Text>
    </>}
    {mode === 'ai' && <><View style={s.aiQuestionTop}><Image source={mascot} resizeMode="contain" style={s.aiMascot}/><View style={{flex:1}}><View style={s.progressPill}><View style={s.pillDot}/><Text style={s.progressText}>{en?`Question ${aiIndex+1} of ${answers.symptom&&answers.symptom!=='none'?7:6}`:`Câu ${aiIndex+1} / ${answers.symptom&&answers.symptom!=='none'?7:6}`}</Text></View><Text style={s.muted}>{en?'Sample questions branch based on your answers. You can skip any question.':'Câu hỏi mẫu có nhánh theo câu trả lời. Bạn có thể bỏ qua từng câu.'}</Text></View></View><View style={s.progressTrack}><View style={[s.progressFill,{width:`${(aiIndex+1)/(answers.symptom&&answers.symptom!=='none'?7:6)*100}%`}]}/></View><View style={s.card}><Text style={s.aiQuestionTitle}>{questions[aiIndex].title}</Text>{aiIndex===6?<Text style={s.muted}>{en?'A follow-up about the symptom you selected.':'Câu hỏi thêm theo biểu hiện bạn vừa chọn.'}</Text>:null}{questions[aiIndex].options.map((option,optionIndex)=>{const optionValue=questionValues[aiIndex][optionIndex];return <Pressable key={String(optionValue)} style={[s.answerOption,optionIndex===0&&{marginTop:0},answers[questions[aiIndex].key]===optionValue&&s.answerOptionSelected]} onPress={()=>answerQuestion(optionValue)}><View style={[s.answerRadio,answers[questions[aiIndex].key]===optionValue&&s.answerRadioSelected]}>{answers[questions[aiIndex].key]===optionValue?<View style={s.answerRadioDot}/>:null}</View><Text style={[s.answerOptionText,answers[questions[aiIndex].key]===optionValue&&s.answerOptionTextSelected]}>{option}</Text></Pressable>})}<Pressable style={s.primary} onPress={()=>continueQuestion()}><Text style={s.primaryText}>{en?(aiIndex+1>=(answers.symptom&&answers.symptom!=='none'?7:6)?'Review answers':'Next question'):(aiIndex+1>=(answers.symptom&&answers.symptom!=='none'?7:6)?'Xem lại câu trả lời':'Câu tiếp theo')}</Text></Pressable><Pressable style={s.ghostAction} onPress={()=>continueQuestion(null)}><Text style={s.ghostActionText}>{en?'Skip this question':'Bỏ qua câu này'}</Text></Pressable>{aiIndex>0&&<Pressable style={s.secondary} onPress={previousQuestion}><Text style={s.secondaryText}>{en?'Previous question':'Câu trước'}</Text></Pressable>}</View></>}
    {mode === 'feeling' && <><Text style={s.muted}>{en?'Choose the closest description.':'Chọn mô tả gần với bạn nhất.'}</Text>{(en?['Doing okay','A little tired','Need to rest']:['Bình thường','Hơi mệt','Cần nghỉ ngơi']).map((x,i)=><Pressable key={x} style={s.card} onPress={() => {setValue(x);setMetric(en?'How I feel':'Cảm nhận');setUnit('');setSource(en?'Self reported':'Tự báo');setMode('review')}}><Text style={s.cardTitle}>{x}</Text></Pressable>)}</>}
    {mode === 'measure' && <View style={s.card}>
      <Text style={s.fieldLabel}>{en?'Measurement':'Chỉ số'}</Text>
      <Pressable style={s.selectBox} onPress={()=>setMetricOpen(!metricOpen)}><Text style={s.selectText}>{metric}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {metricOpen?<View style={s.selectOptions}>{(en?[['Blood pressure','mmHg'],['Heart rate','bpm'],['Weight','kg'],['Temperature','°C']]:[['Huyết áp','mmHg'],['Nhịp tim','bpm'],['Cân nặng','kg'],['Nhiệt độ','°C']]).map(([name,u])=><Pressable key={name} onPress={()=>selectMetric(name,u)} style={[s.selectOption,metric===name&&s.selectOptionSelected]}><Text style={s.selectText}>{name}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Value':'Giá trị'}</Text><TextInput value={value} onChangeText={setValue} placeholder={metric === 'Blood pressure' || metric === 'Huyết áp' ? '118 / 76' : '72'} keyboardType="numbers-and-punctuation" style={s.input}/>
      <Text style={s.fieldLabel}>{en?'Unit':'Đơn vị'}</Text><Pressable style={s.selectBox} onPress={()=>setUnitOpen(!unitOpen)}><Text style={s.selectText}>{unit}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {unitOpen?<View style={s.selectOptions}>{['mmHg','bpm','kg','°C'].map(u=><Pressable key={u} onPress={()=>{setUnit(u);setUnitOpen(false)}} style={[s.selectOption,unit===u&&s.selectOptionSelected]}><Text style={s.selectText}>{u}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Measurement time':'Thời điểm đo'}</Text><View style={s.timeSelectWrap}><View style={s.timeSelect}><Pressable accessibilityRole="button" accessibilityLabel={en?'Choose measurement time':'Chọn thời điểm đo'} style={s.timeValueTouch} onPress={openTimePicker}><Text style={s.timeSelectText}>{formatTime(time)}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={en?'Open time picker':'Mở bảng chỉnh giờ'} hitSlop={8} style={s.clockButton} onPress={openTimePicker}><View style={s.clockIcon}><View style={s.clockHandVertical}/><View style={s.clockHandHorizontal}/></View></Pressable></View>{Platform.OS==='android'&&timePickerOpen?<View style={s.timeDropdown}><View style={s.timeDropdownColumns}><ScrollView style={s.timeDropdownColumn} showsVerticalScrollIndicator={false} contentOffset={{x:0,y:Math.max(0,(Number(selectedHour)===12?0:Number(selectedHour))*44-44)}}><Pressable style={[s.timeDropdownOption,selectedHour==='12'&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime('12',selectedMinute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedHour==='12'&&s.timeDropdownTextSelected]}>12</Text></Pressable>{Array.from({length:11},(_,index)=>String(index+1).padStart(2,'0')).map(hour=><Pressable key={hour} style={[s.timeDropdownOption,selectedHour===hour&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(hour,selectedMinute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedHour===hour&&s.timeDropdownTextSelected]}>{hour}</Text></Pressable>)}</ScrollView><ScrollView style={s.timeDropdownColumn} showsVerticalScrollIndicator={false} contentOffset={{x:0,y:Math.max(0,Number(selectedMinute)*44-44)}}>{Array.from({length:60},(_,index)=>String(index).padStart(2,'0')).map(minute=><Pressable key={minute} style={[s.timeDropdownOption,selectedMinute===minute&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(selectedHour,minute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedMinute===minute&&s.timeDropdownTextSelected]}>{minute}</Text></Pressable>)}</ScrollView><View style={s.timeDropdownPeriod}>{(['SA','CH'] as const).map(period=><Pressable key={period} style={[s.timeDropdownOption,s.timeDropdownPeriodOption,selectedPeriod===period&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(selectedHour,selectedMinute,period)}><Text style={[s.timeDropdownText,selectedPeriod===period&&s.timeDropdownTextSelected]}>{period}</Text></Pressable>)}</View></View></View>:null}</View>
      <Text style={s.fieldLabel}>{en?'Measurement date':'Ngày đo'}</Text><View style={s.calendarSelectWrap}><View style={s.timeSelect}><Pressable accessibilityRole="button" accessibilityLabel={en?'Choose measurement date':'Chọn ngày đo'} style={s.timeValueTouch} onPress={()=>{setTimePickerOpen(false);setCalendarMonth(new Date(measurementDate+'T12:00:00'));setCalendarOpen(open=>!open)}}><Text style={s.timeSelectText}>{displayDate(measurementDate)}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={en?'Open calendar':'Mở lịch chọn ngày'} hitSlop={8} style={s.clockButton} onPress={()=>{setTimePickerOpen(false);setCalendarMonth(new Date(measurementDate+'T12:00:00'));setCalendarOpen(open=>!open)}}><View style={s.calendarIcon}><View style={s.calendarIconTop}/><View style={s.calendarIconRingLeft}/><View style={s.calendarIconRingRight}/><View style={s.calendarIconGrid}/></View></Pressable></View>{calendarOpen?<View style={s.calendarDropdown}><View style={s.calendarHeader}><Pressable accessibilityRole="button" accessibilityLabel={en?'Previous month':'Tháng trước'} style={s.calendarNav} onPress={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex-1,1))}><Text style={s.calendarNavText}>‹</Text></Pressable><Text style={s.calendarMonthText}>{calendarMonthLabel}</Text><Pressable accessibilityRole="button" accessibilityLabel={en?'Next month':'Tháng sau'} style={s.calendarNav} onPress={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex+1,1))}><Text style={s.calendarNavText}>›</Text></Pressable></View><View style={s.calendarGrid}>{(en?['Su','Mo','Tu','We','Th','Fr','Sa']:['CN','T2','T3','T4','T5','T6','T7']).map(day=><Text key={day} style={s.calendarWeekday}>{day}</Text>)}{calendarCells.map((day,index)=>day===null?<View key={'blank-'+index} style={s.calendarDayCell}/>:<Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}/${calendarMonthIndex+1}/${calendarYear}`} onPress={()=>chooseMeasurementDate(day)} style={[s.calendarDayCell,s.calendarDayButton,measurementDate===`${calendarYear}-${String(calendarMonthIndex+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`&&s.calendarDaySelected]}><Text style={[s.calendarDayText,measurementDate===`${calendarYear}-${String(calendarMonthIndex+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`&&s.calendarDayTextSelected]}>{day}</Text></Pressable>)}</View></View>:null}</View>
      <Text style={s.fieldLabel}>{en?'Data source':'Nguồn dữ liệu'}</Text><Pressable style={s.selectBox} onPress={()=>setSourceOpen(!sourceOpen)}><Text style={s.selectText}>{source}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {sourceOpen?<View style={s.selectOptions}>{(en?['Self reported','External device','Family member']:['Tự nhập','Thiết bị đo ngoài app','Người thân nhập hộ']).map(x=><Pressable key={x} onPress={()=>{setSource(x);setSourceOpen(false)}} style={[s.selectOption,source===x&&s.selectOptionSelected]}><Text style={s.selectText}>{x}</Text></Pressable>)}</View>:null}
      <Pressable style={s.primary} onPress={review}><Text style={s.primaryText}>{en?'Review entry':'Xem lại dữ liệu'}</Text></Pressable>
    </View>}

      {Platform.OS === 'ios' && <Modal transparent visible={timePickerOpen} animationType="fade" onRequestClose={()=>setTimePickerOpen(false)}>
        <View style={s.timeModalBackdrop}><View style={s.timeModalCard}>
          <Text style={s.timePickerLabel}>{en?'MEASUREMENT TIME':'THỜI ĐIỂM ĐO'}</Text>
          <DateTimePicker value={timeDraftDate} mode="time" display="spinner" onChange={(event, selectedDate)=>{if(selectedDate)setTimeDraftDate(selectedDate)}} />
          <View style={s.timeModalActions}><Pressable style={s.timeCancelButton} onPress={()=>setTimePickerOpen(false)}><Text style={s.timeCancelText}>{en?'Cancel':'Hủy'}</Text></Pressable><Pressable style={s.timeConfirmButton} onPress={confirmTimePicker}><Text style={s.timeConfirmText}>{en?'Done':'Xong'}</Text></Pressable></View>
        </View></View>
      </Modal>}
    {mode === 'review' && <View style={s.card}><Text style={s.cardTitle}>{en?'Data for':'Dữ liệu của'} {user?.fullName || 'Ngọc Mai'}</Text><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Type':'Loại'}</Text><Text style={s.answerText}>{metric}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Value':'Giá trị'}</Text><Text style={s.answerText}>{value} {unit}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Date':'Ngày đo'}</Text><Text style={s.answerText}>{displayDate(measurementDate)}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Time':'Thời điểm'}</Text><Text style={s.answerText}>{formatTime(time)}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Source':'Nguồn'}</Text><Text style={s.answerText}>{source}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Operator':'Người thao tác'}</Text><Text style={s.answerText}>{user?.fullName || user?.email || '—'}</Text></View><Pressable style={s.primary} onPress={() => void save()}><Text style={s.primaryText}>{en?'Confirm save':'Xác nhận lưu'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>setMode('measure')}><Text style={s.secondaryText}>{en?'Back':'Quay lại'}</Text></Pressable></View>}
    {mode === 'ai-review' && <View style={s.card}><Text style={s.cardTitle}>{en?'Review your answers':'Xem lại câu trả lời'}</Text>{answerLabels({answers})}<Text style={s.fieldLabel}>{en?'Check-in time':'Thời điểm ghi nhận'}</Text><TextInput value={time} onChangeText={setTime} style={s.input} placeholder="20:45"/><Pressable style={s.primary} onPress={()=>void saveAI()}><Text style={s.primaryText}>{en?'Confirm and save answers':'Xác nhận lưu câu trả lời'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>{setAiIndex(0);setMode('ai')}}><Text style={s.secondaryText}>{en?'Edit answers':'Chỉnh lại câu trả lời'}</Text></Pressable></View>}
    {mode === 'detail'&&selectedEntry&&(selectedEntry.answers ? <View style={s.card}>
      <Text style={s.cardTitle}>{en?'AI health check-in':'AI hỏi thăm sức khỏe'}</Text>
      <View style={s.recordBadge}><View style={s.pillDot}/><Text style={s.recordBadgeText}>{selectedEntry.sample?(en?'AI simulation · Sample data':'AI mô phỏng · Dữ liệu mẫu'):(en?`Answered ${Object.values(selectedEntry.answers).filter(answer=>answer!==null).length} questions`:`Đã trả lời ${Object.values(selectedEntry.answers).filter(answer=>answer!==null).length} câu`)}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Record ID':'Mã bản ghi'}</Text><Text style={s.answerText}>{selectedEntry.id}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Date and time':'Ngày và giờ'}</Text><Text style={s.answerText}>{displayDate(selectedEntry.date)} · {selectedEntry.time}</Text></View>
      {answerLabels(selectedEntry)}
      <Pressable style={s.secondary} onPress={()=>setMode('list')}><Text style={s.secondaryText}>{en?'Health history':'Lịch sử sức khỏe'}</Text></Pressable>
    </View> : <View style={s.card}>
      <Text style={s.cardTitle}>{selectedEntry.metric}</Text>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Value':'Giá trị'}</Text><Text style={s.answerText}>{selectedEntry.value} {selectedEntry.unit}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Time':'Thời điểm'}</Text><Text style={s.answerText}>{selectedEntry.date} · {selectedEntry.time}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Source':'Nguồn'}</Text><Text style={s.answerText}>{selectedEntry.source}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Author':'Tác giả'}</Text><Text style={s.answerText}>{selectedEntry.actor}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Version':'Phiên bản'}</Text><Text style={s.answerText}>v{selectedEntry.version}</Text></View>
      {selectedEntry.previous?<><Text style={s.section}>{en?'Previous version':'Bản trước'}</Text><Text style={s.muted}>{selectedEntry.previous.value} · {selectedEntry.previous.time} · {selectedEntry.reason}</Text></>:null}
      <Pressable style={s.primary} onPress={()=>{setEditValue(selectedEntry.value);setEditTime(selectedEntry.time);setEditReason('Nhập nhầm giá trị');setMode('edit')}}><Text style={s.primaryText}>{en?'Amend record':'Hiệu chỉnh dữ liệu'}</Text></Pressable>
      <Pressable style={s.secondary} onPress={()=>setMode('chart')}><Text style={s.secondaryText}>{en?'View chart':'Về biểu đồ'}</Text></Pressable>
    </View>)}
    {mode==='edit'&&selectedEntry&&<View style={s.card}><Text style={s.cardTitle}>{en?'Before and after':'Dữ liệu trước / sau'}</Text><Text style={s.muted}>{en?'The original remains in the history.':'Bản gốc vẫn được giữ trong lịch sử.'}</Text><Text style={s.fieldLabel}>{en?'New value':'Giá trị mới'}</Text><TextInput value={editValue} onChangeText={setEditValue} style={s.input}/><Text style={s.fieldLabel}>{en?'Measurement time':'Thời điểm đo'}</Text><TextInput value={editTime} onChangeText={setEditTime} style={s.input}/><Text style={s.fieldLabel}>{en?'Reason':'Lý do sửa'}</Text><TextInput value={editReason} onChangeText={setEditReason} style={s.input}/><Pressable style={s.primary} onPress={()=>void saveEdit()}><Text style={s.primaryText}>{en?'Save amendment':'Lưu hiệu chỉnh'}</Text></Pressable></View>}
    {mode==='chart'&&<>
      <View style={s.card}>
        <Text style={s.cardTitle}>{en?'Measurements in period':'Số đo trong kỳ'}</Text>
        <Text style={s.fieldLabel}>{en?'Period':'Kỳ đang xem'}</Text>
        <Pressable style={s.selectBox} onPress={()=>setChartPeriodOpen(!chartPeriodOpen)}><Text style={s.selectText}>{chartPeriodLabel}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
        {chartPeriodOpen?<View style={s.selectOptions}>{(en?['Day','Week','Month','Quarter','Year']:['Ngày','Tuần','Tháng','Quý','Năm']).map(period=>{const vi=['Ngày','Tuần','Tháng','Quý','Năm'][['Day','Week','Month','Quarter','Year'].indexOf(period)]||period;return <Pressable key={period} onPress={()=>{setChartPeriod(vi);setChartPeriodOpen(false)}} style={[s.selectOption,chartPeriod===vi&&s.selectOptionSelected]}><Text style={s.selectText}>{period}</Text></Pressable>})}</View>:null}
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'From':'Từ ngày'}</Text><Text style={s.answerText}>{chartFrom}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'To':'Đến ngày'}</Text><Text style={s.answerText}>{chartTo}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Records':'Số bản ghi'}</Text><Text style={s.answerText}>{chartRows.length}</Text></View>
        <View style={s.chartGraph}>
          <View style={{width:310,maxWidth:'100%',height:185,alignSelf:'center',position:'relative'}}>
            {[chartLow,(chartLow+chartHigh)/2,chartHigh].map((value,index)=><View key={index} style={[s.chartGridLine,{top:chartY(value),left:43,right:5}]}/>)}
            {[chartLow,(chartLow+chartHigh)/2,chartHigh].map((value,index)=><Text key={index} style={[s.chartLabel,{left:0,top:chartY(value)-9}]}>{Math.round(value)}</Text>)}
            {chartPoints.flatMap(point=>point.values.map((value,valueIndex)=><View key={point.entry.id+'-'+valueIndex} style={[s.chartDot,{left:point.x-4,top:chartY(value)-4,borderColor:valueIndex===0?'#087B68':'#805600',backgroundColor:valueIndex===0?'#087B68':'#FFFFFF'}]}/>))}
            <Text style={[s.chartLabel,{left:43,bottom:0}]}>{chartPeriod==='Ngày'?'00:00':chartFrom.slice(5)}</Text>
            <Text style={[s.chartLabel,{left:174,bottom:0,textAlign:'center'}]}>{chartPeriod==='Ngày'?'12:00':''}</Text>
            <Text style={[s.chartLabel,{right:5,bottom:0}]}>{chartPeriod==='Ngày'?'23:59':chartTo.slice(5)}</Text>
            <Text style={[s.chartLabel,{left:43,top:0}]}>mmHg</Text>
          </View>
        </View>
        <Text style={s.chartNote}>{en?'Green markers: systolic. Brown markers: diastolic. Missing dates remain empty; they are not replaced with zero.':'Dấu xanh: thành phần thứ nhất. Dấu nâu: thành phần thứ hai. Ngày không có bản ghi được giữ trống; không bù bằng 0.'}</Text>
        {chartRows.length?<View style={s.table}><View style={s.tableHeader}><Text style={s.tableHeaderText}>{en?'Date / time':'Ngày / Giờ'}</Text><Text style={s.tableHeaderText}>{en?'Blood pressure':'Huyết áp'}</Text></View>{chartRows.map(entry=><Pressable key={entry.id} style={s.tableRow} onPress={()=>{setSelectedEntry(entry);setMode('detail')}}><Text style={s.tableCell}>{displayDate(entry.date)} · {entry.time}</Text><Text style={s.tableCell}>{entry.value} mmHg</Text></Pressable>)}</View>:<Text style={s.muted}>{en?'No measurements in this period.':'Chưa có ghi nhận trong kỳ này.'}</Text>}
      </View>
      <ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}><Text style={s.gradientActionText}>{en?'Multi-period analysis and reports':'Phân tích nhiều kỳ và báo cáo'}</Text></ImageBackground>
    </>}
    {mode==='analysis'&&<>
      <View style={s.card}>
        <Text style={s.cardTitle}>{en?'AI analysis & reports':'Phân tích & báo cáo AI'}</Text>
        <Text style={s.fieldLabel}>{en?'Analysis period':'Kỳ phân tích'}</Text>
        <Pressable style={s.selectBox} onPress={()=>setAnalysisPeriodOpen(!analysisPeriodOpen)}><Text style={s.selectText}>{analysisPeriodDays} {en?'days':'ngày'}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
        {analysisPeriodOpen?<View style={s.selectOptions}>{[3,7,30,60,90].map(days=><Pressable key={days} onPress={()=>{setAnalysisPeriodDays(days);setAnalysisPeriodOpen(false)}} style={[s.selectOption,analysisPeriodDays===days&&s.selectOptionSelected]}><Text style={s.selectText}>{days} {en?'days':'ngày'}</Text></Pressable>)}</View>:null}
        <View style={s.recordBadge}><View style={s.pillDot}/><Text style={s.recordBadgeText}>{analysisCoveredDays+'/'+analysisPeriodDays+(en?' days with records':' ngày có dữ liệu')}</Text></View>
        <Text style={s.chartNote}>{en?'Sample analysis based on saved check-ins through 27/10/2026.':'Phân tích mẫu dựa trên các lượt hỏi đáp đã lưu đến ngày 27/10/2026.'}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>{en?'Overview':'Tổng quan'}</Text>
        <Text style={s.muted}>{en?'There are '+analysisEntries.length+' check-ins across '+analysisCoveredDays+' recorded days in this '+analysisPeriodDays+'-day period.':'Có '+analysisEntries.length+' lượt hỏi đáp trong '+analysisCoveredDays+' ngày có dữ liệu thuộc kỳ '+analysisPeriodDays+' ngày.'}</Text>
        <Text style={s.section}>{en?'Findings':'Phát hiện'}</Text>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average sleep':'Thời lượng ngủ trung bình'}</Text><Text style={s.answerText}>{analysisAverage('sleepHours')===null?'—':analysisAverage('sleepHours')!.toFixed(1)+' '+(en?'hours':'giờ')}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Symptom days':'Ngày có biểu hiện'}</Text><Text style={s.answerText}>{analysisSymptomDays}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Fatigue days':'Ngày mệt mỏi'}</Text><Text style={s.answerText}>{analysisFatigueDays}</Text></View>
        <Text style={s.section}>{en?'Focus':'Điểm cần chú ý'}</Text>
        <Text style={s.muted}>{en?'Review the recorded sleep and symptom patterns with a healthcare professional when needed.':'Theo dõi xu hướng giấc ngủ và biểu hiện đã ghi nhận; trao đổi với nhân viên y tế khi cần.'}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>{en?'Daily wellbeing':'Sức khỏe hằng ngày'}</Text>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average energy':'Mức năng lượng trung bình'}</Text><Text style={s.answerText}>{analysisAverage('feeling')===null?'—':analysisAverage('feeling')!.toFixed(1)+' / 5'}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average sleep quality':'Chất lượng giấc ngủ trung bình'}</Text><Text style={s.answerText}>{analysisAverage('sleepQuality')===null?'—':analysisAverage('sleepQuality')!.toFixed(1)+' / 5'}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average stress':'Mức căng thẳng trung bình'}</Text><Text style={s.answerText}>{analysisAverage('stress')===null?'—':analysisAverage('stress')!.toFixed(1)+' / 5'}</Text></View>
        <Text style={s.chartNote}>{en?'These summaries describe recorded answers and are not a diagnosis.':'Các chỉ số chỉ tóm tắt câu trả lời đã ghi nhận, không phải kết luận chẩn đoán.'}</Text>
      </View>
      <Pressable style={s.secondary} onPress={()=>setMode('list')}><Text style={s.secondaryText}>{en?'Health history':'Lịch sử sức khỏe'}</Text></Pressable>
    </>}

  </ScrollView>
</SafeAreaView></ImageBackground>;
}
const s=StyleSheet.create({
 timeSelectWrap:{position:'relative',zIndex:40,elevation:40},calendarSelectWrap:{position:'relative',zIndex:35,elevation:35},calendarDropdown:{position:'absolute',left:0,bottom:47,width:286,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DFE9E3',borderRadius:14,padding:10,zIndex:80,elevation:24,shadowColor:'#25483A',shadowOpacity:0.12,shadowRadius:12},calendarHeader:{height:38,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:7},calendarNav:{width:36,height:34,alignItems:'center',justifyContent:'center',borderRadius:9,backgroundColor:'#F0F6F2'},calendarNavText:{fontSize:25,lineHeight:28,color:'#087B68'},calendarMonthText:{fontSize:15,color:'#29483E',fontFamily:'LatoBold',textTransform:'capitalize'},calendarGrid:{flexDirection:'row',flexWrap:'wrap'},calendarWeekday:{width:'14.2857%',height:32,textAlign:'center',textAlignVertical:'center',fontSize:11,color:'#738781',fontFamily:'LatoBold'},calendarDayCell:{width:'14.2857%',height:34,alignItems:'center',justifyContent:'center'},calendarDayButton:{borderRadius:9},calendarDaySelected:{backgroundColor:'#0D6EFA'},calendarDayText:{fontSize:13,color:'#29483E',fontFamily:'LatoRegular'},calendarDayTextSelected:{color:'#FFFFFF',fontFamily:'LatoBold'},calendarIcon:{width:18,height:17,borderWidth:1.4,borderColor:'#738781',borderRadius:3,position:'relative'},calendarIconTop:{position:'absolute',left:0,right:0,top:4,borderTopWidth:1.2,borderColor:'#738781'},calendarIconRingLeft:{position:'absolute',left:4,top:-3,width:1.4,height:5,backgroundColor:'#738781'},calendarIconRingRight:{position:'absolute',right:4,top:-3,width:1.4,height:5,backgroundColor:'#738781'},calendarIconGrid:{position:'absolute',left:4,right:4,top:8,bottom:3,borderTopWidth:1,borderLeftWidth:1,borderColor:'#A3B1AA'},timeDropdown:{position:'absolute',left:0,bottom:47,width:215,height:322,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#A7A7A7',zIndex:80,elevation:24},timeDropdownColumns:{flex:1,flexDirection:'row'},timeDropdownColumn:{flex:1},timeDropdownPeriod:{width:68},timeDropdownOption:{height:44,minHeight:44,alignItems:'center',justifyContent:'center'},timeDropdownPeriodOption:{marginHorizontal:4},timeDropdownOptionSelected:{backgroundColor:'#0D6EFA'},timeDropdownText:{fontSize:18,lineHeight:24,color:'#111111',fontFamily:'LatoRegular'},timeDropdownTextSelected:{color:'#FFFFFF',fontFamily:'LatoBold'},timeModalBackdrop:{flex:1,backgroundColor:'#183C355C',justifyContent:'flex-end',padding:16},timeModalCard:{backgroundColor:'#fff',borderRadius:22,padding:18,borderWidth:1,borderColor:'#EDF1ED'},timePickerLabel:{fontSize:12,color:'#526D63',marginBottom:10,fontFamily:'LatoBold'},timeModalActions:{flexDirection:'row',justifyContent:'flex-end',gap:10,marginTop:12},timeCancelButton:{minHeight:42,paddingHorizontal:15,justifyContent:'center'},timeCancelText:{fontSize:14,color:'#526D63'},timeConfirmButton:{minHeight:42,paddingHorizontal:18,borderRadius:12,backgroundColor:'#087B68',justifyContent:'center'},timeConfirmText:{fontSize:14,color:'#fff',fontFamily:'LatoBold'},timeSelect:{minHeight:47,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,paddingLeft:13,paddingRight:5,flexDirection:'row',alignItems:'center'},timeValueTouch:{flex:1,minHeight:47,justifyContent:'center'},timeSelectText:{fontSize:16,color:'#29483E',fontFamily:'LatoRegular'},clockButton:{width:40,height:40,alignItems:'center',justifyContent:'center'},clockIcon:{width:18,height:18,borderRadius:9,borderWidth:1.5,borderColor:'#738781',alignItems:'center',justifyContent:'center',position:'relative'},clockHandVertical:{position:'absolute',width:1.4,height:5,backgroundColor:'#738781',top:2.5},clockHandHorizontal:{position:'absolute',width:4.5,height:1.4,backgroundColor:'#738781',left:7.8,top:7},profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},profileName:{fontSize:14,lineHeight:20,color:'#34584A',fontFamily:'LatoBold'},profileSubtitle:{fontSize:12,lineHeight:17,color:'#526D63',fontFamily:'LatoRegular'},profileSwitch:{width:'100%',minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:5},profileOption:{minHeight:48,justifyContent:'center',paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},
 contextStrip:{minHeight:44,marginHorizontal:19,marginBottom:4,justifyContent:'center'},contextText:{fontSize:12,lineHeight:18,color:'#526D63',fontFamily:'LatoRegular'},sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},historyCard:{backgroundColor:'#fff',borderRadius:23,borderWidth:1,borderColor:'#EDF1ED',padding:18,marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,shadowOffset:{width:0,height:4},elevation:1},historyRow:{minHeight:55,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderBottomWidth:1,borderBottomColor:'#EDF1EE'},historyIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},plusMark:{width:20,height:20,alignItems:'center',justifyContent:'center'},plusHorizontal:{position:'absolute',width:16,height:2,borderRadius:2,backgroundColor:'#46AA93'},plusVertical:{position:'absolute',width:2,height:16,borderRadius:2,backgroundColor:'#46AA93'},historyMeta:{fontSize:14,color:'#526D63',fontFamily:'LatoRegular',marginTop:3},historyAction:{backgroundColor:'transparent',borderRadius:0,borderWidth:0,paddingHorizontal:0,paddingVertical:13,marginTop:0,marginBottom:0,flexDirection:'row',alignItems:'center',gap:12},
 background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:66,flexDirection:'row',alignItems:'center',paddingHorizontal:19,paddingRight:105,gap:7},backButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},help:{width:44,height:44,alignItems:'center',justifyContent:'center'},helpText:{width:24,height:24,textAlign:'center',textAlignVertical:'center',borderWidth:1.4,borderColor:'#087B68',borderRadius:14,color:'#087B68',fontFamily:'LatoBold',fontSize:15},head:{flex:1,fontSize:18,lineHeight:23,fontFamily:'LatoBold',color:'#29483E'},content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},
 hero:{padding:0,marginBottom:0,flexDirection:'row',alignItems:'center',gap:12},mascot:{width:74,height:78},heroCopy:{flex:1,minWidth:0},heroTitle:{fontSize:18,lineHeight:25,fontFamily:'LatoBold',color:'#29483E',marginBottom:4},heroCaption:{fontSize:16,lineHeight:25,color:'#526D63',fontFamily:'LatoRegular'},aiQuestionTop:{flexDirection:'row',alignItems:'center',gap:12,marginTop:4,marginBottom:12},aiMascot:{width:58,height:64},muted:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},
 gradientAction:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10,marginBottom:0,overflow:'hidden'},gradientImage:{borderRadius:15},gradientActionText:{color:'#254F3C',fontSize:16,lineHeight:23,fontFamily:'LatoBold'},primary:{minHeight:48,backgroundColor:'#087B68',borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10,marginBottom:0},primaryText:{color:'#fff',fontSize:16,lineHeight:23,fontFamily:'LatoBold'},section:{fontSize:16,color:'#385748',fontFamily:'LatoBold',marginTop:0,marginBottom:0},
 card:{backgroundColor:'#fff',borderRadius:23,padding:18,borderWidth:1,borderColor:'#EDF1ED',marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,elevation:1},cardTitle:{fontSize:18,lineHeight:25,fontFamily:'LatoBold',color:'#29483E'},historyTitle:{fontSize:16,lineHeight:24,fontFamily:'LatoBold',color:'#29483E'},rowTitle:{fontSize:16,lineHeight:24,fontFamily:'LatoBold',color:'#29483E'},rowSubtitle:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginTop:4},time:{fontSize:14,color:'#526D63'},value:{fontSize:22,color:'#087B68',fontFamily:'LatoBold',marginTop:8},
 fieldLabel:{fontSize:14,lineHeight:21,color:'#39594B',fontFamily:'LatoRegular',marginTop:14,marginBottom:7},selectBox:{minHeight:47,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},selectText:{fontSize:16,color:'#29483E',fontFamily:'LatoRegular'},selectCaret:{fontSize:18,color:'#526D63'},selectOptions:{borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,marginTop:6,overflow:'hidden'},selectOption:{minHeight:44,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionSelected:{backgroundColor:'#E5F5EE'},input:{height:47,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,fontSize:16,color:'#29483E',fontFamily:'LatoRegular'},
 secondary:{minHeight:48,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#EDF5EF',borderRadius:15,justifyContent:'center',alignItems:'center',paddingHorizontal:14,marginTop:10,marginBottom:0},secondaryText:{fontSize:16,lineHeight:23,color:'#285E4C',fontFamily:'LatoBold'},link:{alignItems:'center',padding:10},linkText:{fontSize:16,lineHeight:23,color:'#096957',fontFamily:'LatoRegular'},ghostAction:{minHeight:40,alignItems:'center',justifyContent:'center',paddingHorizontal:9,paddingVertical:9},ghostActionText:{fontSize:16,lineHeight:23,color:'#096957',fontFamily:'LatoRegular'},
 progressPill:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,paddingVertical:5,borderRadius:20,backgroundColor:'#E4F1E8'},pillDot:{width:6,height:6,borderRadius:3,backgroundColor:'#126747'},progressText:{fontSize:12,lineHeight:18,color:'#126747',fontFamily:'LatoBold'},progressTrack:{height:7,backgroundColor:'#D8EEE6',borderRadius:5,overflow:'hidden',marginTop:12,marginBottom:20},progressFill:{height:7,backgroundColor:'#168775',borderRadius:5},aiQuestionTitle:{fontSize:20,lineHeight:29,fontFamily:'LatoBold',color:'#29483E',marginBottom:18},answerOption:{minHeight:50,padding:12,borderWidth:1,borderColor:'#B9D7CD',borderRadius:13,marginTop:10,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#FFFFFF'},answerOptionSelected:{backgroundColor:'#E1F5EB',borderColor:'#14775E',borderWidth:2},answerRadio:{width:20,height:20,borderRadius:10,borderWidth:2,borderColor:'#B9D7CD',alignItems:'center',justifyContent:'center',flexShrink:0},answerRadioSelected:{borderColor:'#14775E'},answerRadioDot:{width:10,height:10,borderRadius:5,backgroundColor:'#14775E'},answerOptionText:{flex:1,fontSize:16,lineHeight:23,color:'#284E40'},answerOptionTextSelected:{color:'#14775E',fontFamily:'LatoBold'},disclaimer:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginTop:9,marginBottom:9},
 answerRow:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},answerQuestion:{flex:1,minWidth:0,fontSize:14,lineHeight:21,color:'#526D63',fontFamily:'LatoRegular'},answerText:{flex:1.3,minWidth:0,fontSize:14,lineHeight:21,color:'#29483E',fontFamily:'LatoBold',textAlign:'right',marginTop:0},recordBadge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#E4F1E8',borderRadius:20,paddingHorizontal:9,paddingVertical:5,marginTop:10,marginBottom:8},recordBadgeText:{fontSize:12,lineHeight:18,color:'#126747',fontFamily:'LatoBold'},
 chartGraph:{height:185,width:'100%',position:'relative',marginTop:14,marginBottom:14},chartGridLine:{position:'absolute',left:20,right:15,height:1,backgroundColor:'#E6EEE8'},chartDot:{position:'absolute',width:8,height:8,borderRadius:4,backgroundColor:'#FFFFFF',borderWidth:2},chartLabel:{position:'absolute',fontSize:12,lineHeight:17,color:'#4D695B'},chartNote:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginTop:9,marginBottom:9},table:{marginTop:12,borderTopWidth:1,borderTopColor:'#E5ECE7'},tableHeader:{flexDirection:'row',justifyContent:'space-between',paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#E5ECE7'},tableHeaderText:{fontSize:14,color:'#526D63',fontFamily:'LatoBold'},tableRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},tableCell:{fontSize:14,color:'#334844',fontFamily:'LatoRegular'},error:{color:'#9E281D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12}
});
