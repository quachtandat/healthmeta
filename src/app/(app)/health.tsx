import { useCallback, useEffect, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LineIcon } from '../../components/LineIcon';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Entry = { id: string; metric: string; value: string; unit: string; time: string; source: string; date: string; actor: string; version: number; sample?: boolean; answers?: Record<string, number | string | null>; previous?: Entry; reason?: string };
const keyFor = (id: string) => `HEALMATA_HEALTH_${id}`;
const draftKeyFor = (id: string) => `HEALMATA_HEALTH_DRAFT_${id}`;
const ink = '#334844'; const green = '#167C70';
const mascot = require('../../assets/healmata-mascot.png');
const PROTOTYPE_DATE = '2026-10-27';
const healthDate = () => PROTOTYPE_DATE;
const clockNow=()=> '20:45';
const displayDate=(date:string)=>date.split('-').reverse().join('/');
const dateOffset=(date:string,offset:number)=>{const value=new Date(date+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+offset);return value.toISOString().slice(0,10)};

export default function HealthScreen() {
  const params = useLocalSearchParams<{ mode?: string; profileId?: string; proxy?: string }>();
  const { language } = useLanguage(); const en = language === 'en';
  const user = useAuthStore((state) => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.userId === 'prototype-minh';
  const proxyEntry = params.proxy === '1';
  const account = (typeof params.profileId === 'string' && params.profileId) || (isCaregiver ? 'prototype-mai' : user?.userId ?? 'local');
  const profileName = isCaregiver ? (en ? 'Ngoc Mai' : 'Ngọc Mai') : (user?.fullName || (en ? 'My profile' : 'Của tôi'));
  const [canRead, setCanRead] = useState(!isCaregiver); const [canWrite, setCanWrite] = useState(!isCaregiver); const [canEdit, setCanEdit] = useState(!isCaregiver); const [accessLoading, setAccessLoading] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]); const [showAllEntries, setShowAllEntries] = useState(false); const [mode, setMode] = useState<'list'|'choose'|'feeling'|'measure'|'review'|'ai'|'ai-review'|'detail'|'edit'|'edit-review'|'chart'>(params.mode === 'measure' ? 'measure' : params.mode === 'choose' ? 'choose' : 'list');
  const [metric, setMetric] = useState(en ? 'Blood pressure' : 'Huyết áp'); const [value, setValue] = useState(''); const [unit, setUnit] = useState('mmHg'); const [time, setTime] = useState('09:30'); const [source, setSource] = useState(proxyEntry ? (en ? 'Family member entry' : 'Người thân nhập hộ') : (en ? 'Self-reported' : 'Tự nhập'));
  const [metricOpen, setMetricOpen] = useState(false); const [unitOpen, setUnitOpen] = useState(false); const [sourceOpen, setSourceOpen] = useState(false);
  const [chartPeriod,setChartPeriod]=useState('Tuần'); const [chartPeriodOpen,setChartPeriodOpen]=useState(false);
  const [aiIndex,setAiIndex]=useState(0);const [answers,setAnswers]=useState<Record<string,number|string|null>>({});const [selectedEntry,setSelectedEntry]=useState<Entry|null>(null);const [editValue,setEditValue]=useState('');const [editTime,setEditTime]=useState('');const [editReason,setEditReason]=useState('');
  const questions=[{key:'feeling',title:en?'How do you feel today?':'Hôm nay bạn cảm thấy thế nào?',options:en?['Very energetic','Quite comfortable','Okay','A little tired','Very tired']:['Rất khỏe khoắn','Khá thoải mái','Bình thường','Hơi mệt','Rất mệt']},{key:'sleepHours',title:en?'About how long did you sleep last night?':'Đêm qua bạn ngủ khoảng bao lâu?',options:['4','5','6','7','8','9']},{key:'sleepQuality',title:en?'How was your sleep last night?':'Bạn thấy giấc ngủ đêm qua thế nào?',options:en?['Very poor','Not restful','Fair','Quite good','Very good']:['Rất khó ngủ','Ngủ chưa ngon','Tạm ổn','Ngủ khá ngon','Rất ngon giấc']},{key:'activityMinutes',title:en?'About how long were you active today?':'Hôm nay bạn vận động khoảng bao lâu?',options:en?['0 minutes','15 minutes','30 minutes','45 minutes','60 minutes']:['0 phút','15 phút','30 phút','45 phút','60 phút']},{key:'stress',title:en?'How stressed did you feel today?':'Mức căng thẳng bạn cảm nhận hôm nay?',options:en?['Very relaxed','A little stressed','Moderately stressed','Quite stressed','Very stressed']:['Rất thư giãn','Ít căng thẳng','Căng thẳng vừa','Khá căng thẳng','Rất căng thẳng']},{key:'symptom',title:en?'What symptom would you like to record today?':'Bạn muốn ghi lại biểu hiện nào hôm nay?',options:en?['No symptom to record','Headache','Fatigue','Other discomfort']:['Không có biểu hiện muốn ghi','Đau đầu','Mệt mỏi','Khó chịu khác']},{key:'severity',title:en?'How uncomfortable was that symptom?':'Biểu hiện đó gây khó chịu ở mức nào?',options:en?['Very mild','Mild','Moderate','Quite a lot','Very strong']:['Rất nhẹ','Nhẹ','Vừa','Khá nhiều','Rất nhiều']}];
  const questionValues:(number|string)[][]=[[5,4,3,2,1],[4,5,6,7,8,9],[1,2,3,4,5],[0,15,30,45,60],[1,2,3,4,5],['none','headache','fatigue','other'],[1,2,3,4,5]];
  const load = useCallback(async () => {
    setAccessLoading(true);
    try {
      let readAllowed = true, writeAllowed = true, editAllowed = true;
      if (isCaregiver) {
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
      // Prototype fixtures: seed once only when this account has no saved health records.
      if (normalized.length === 0) {
        const today = new Date(`${PROTOTYPE_DATE}T12:00:00`);
        const dateOffset = (offset: number) => { const date = new Date(today); date.setDate(date.getDate() + offset); return date.toISOString().slice(0, 10); };
        const demoEntries: Entry[] = [
          { id: 'h1', metric: 'Huyết áp', value: '118 / 76', unit: 'mmHg', date: PROTOTYPE_DATE, time: '07:30', source: 'Tự nhập', actor: user?.fullName || 'Ngọc Mai', version: 1 },
          { id: 'h2', metric: 'Cảm nhận', value: 'Bình thường', unit: '', date: PROTOTYPE_DATE, time: '08:15', source: 'Tự báo', actor: user?.fullName || 'Ngọc Mai', version: 1 },
        ];
        for (let index = 0; index < 180; index += 1) {
          if (index % 13 === 0 && index < 177) continue;
          const stress = 1 + ((index * 3 + Math.floor(index / 8)) % 5);
          const sleepHours = 5 + ((index + Math.floor(index / 7)) % 5);
          const symptom = index % 5 === 0 ? 'headache' : index % 9 === 0 ? 'fatigue' : 'none';
          demoEntries.push({
            id: 'AI-DEMO-MAI-' + index, metric: 'AI hỏi đáp', value: 'Lượt hỏi đáp sức khỏe', unit: '',
            date: dateOffset(index - 179), time: '20:30', source: 'Dữ liệu mẫu',
            actor: user?.fullName || 'Mai', version: 1, sample: true,
            answers: {
              feeling: 2 + index % 4, sleepHours, sleepQuality: 2 + index % 4,
              activityMinutes: [0, 15, 30, 45, 60][index % 5], stress, symptom,
              severity: symptom === 'none' ? null : 1 + index % 3,
            },
          });
        }
        await SecureStore.setItemAsync(keyFor(account), JSON.stringify(demoEntries));
        setEntries(demoEntries.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)));
      } else {
        setEntries(normalized.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)));
      }
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as { answers?: Record<string, number | string | null>; index?: number; time?: string };
        setAnswers(draft.answers || {});
        setAiIndex(Math.max(0, draft.index || 0));
        if (draft.time) setTime(draft.time);
      }
    } catch { setEntries([]); }
  } finally { setAccessLoading(false); }
  }, [account, isCaregiver]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => {
    if (params.mode === 'choose') setMode('choose');
    else if (params.mode === 'chart') setMode('chart');
    else if (params.mode === 'list') setMode('list');
  }, [params.mode]);
  const selectMetric = (name: string, u: string) => { setMetric(name); setUnit(u); setValue(name==='Blood pressure'||name==='Huyết áp'?'118 / 76':name==='Heart rate'||name==='Nhịp tim'?'72':name==='Weight'||name==='Cân nặng'?'65':'36.5'); setMode('measure'); setMetricOpen(false); };
  const save = async (v = value, m = metric, u = unit, src = source) => {
    const next = [{ id: String(Date.now()), metric: m, value: v, unit: u, time, source: src, date:healthDate(), actor:user?.fullName||user?.email||'—', version:1 }, ...entries];
    setEntries(next); await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next)); setMode('list');
  };
  const saveAI=async()=>{if(!/^\d{2}:\d{2}$/.test(time)){Alert.alert(en?'Check the time':'Kiểm tra thời điểm',en?'Use HH:mm format.':'Nhập giờ theo định dạng HH:mm.');return}const answersToSave={...answers};await SecureStore.deleteItemAsync(draftKeyFor(account));setAnswers({});setAiIndex(0);if(Object.values(answersToSave).every(answer=>answer===null)){setMode('list');return}const stamp=String(Date.now());const entry:Entry={id:stamp,metric:en?'AI check-in':'AI hỏi đáp',value:en?'Health check-in':'Lượt hỏi đáp sức khỏe',unit:'',time,source:en?'Self-reported':'Tự báo',date:healthDate(),actor:user?.fullName||user?.email||'—',version:1,answers:answersToSave};const next=[entry,...entries];setEntries(next);await SecureStore.setItemAsync(keyFor(account),JSON.stringify(next));setMode('list')};
  const saveEdit=async()=>{if(!selectedEntry)return;const amended:Entry={...selectedEntry,value:editValue,time:editTime,version:selectedEntry.version+1,previous:selectedEntry,reason:editReason,actor:user?.fullName||user?.email||'—'};const next=entries.map(x=>x.id===selectedEntry.id?amended:x);setEntries(next);await SecureStore.setItemAsync(keyFor(account),JSON.stringify(next));setSelectedEntry(amended);setMode('detail')};
  const answerQuestion=(answer:number|string|null)=>{const next={...answers,[questions[aiIndex].key]:answer};setAnswers(next);void SecureStore.setItemAsync(draftKeyFor(account),JSON.stringify({answers:next,index:aiIndex,time}));};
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
  const title = en ? 'Health' : (isCaregiver ? 'Sức khỏe của mẹ' : 'Sức khỏe của tôi');
  const modeTitle=mode==='list'?title:mode==='choose'?(en?'Health entry':'Ghi nhận sức khỏe'):mode==='ai'?(en?'Health check-in':'AI hỏi thăm sức khỏe'):mode==='ai-review'?(en?'Review answers':'Xem lại câu trả lời'):mode==='measure'?(en?'Add a measurement':'Nhập số đo'):mode==='review'?(en?'Review entry':'Xem lại ghi nhận'):mode==='detail'?(en?'Health record':'Chi tiết sức khỏe'):mode==='edit'||mode==='edit-review'?(en?'Amend record':'Hiệu chỉnh sức khỏe'):mode==='chart'?(en?'Health chart':'Biểu đồ sức khỏe'):(en?'How are you feeling?':'Bạn cảm thấy thế nào?');
  const goBack=()=>{if(mode==='list')router.back();else if(mode==='ai-review')setMode('ai');else if(mode==='ai'){if(aiIndex>0)setAiIndex(aiIndex-1);else setMode('choose')}else if(mode==='measure'||mode==='feeling')setMode('choose');else if(mode==='edit')setMode('detail');else if(mode==='detail')setMode('list');else if(mode==='chart')setMode('list');else setMode(mode==='review'?'measure':'list')};
  const answerLabel=(key:string,raw:number|string|null|undefined)=>{if(raw===null||raw===undefined)return en?'Skipped':'Đã bỏ qua';const index=questions.findIndex(q=>q.key===key);if(index<0)return String(raw);if(key==='sleepHours')return String(raw)+' '+(en?'hours':'giờ');if(key==='activityMinutes')return String(raw)+' '+(en?'minutes':'phút');const optionIndex=questionValues[index].findIndex(value=>String(value)===String(raw));return optionIndex>=0?questions[index].options[optionIndex]:String(raw)};
  const answerLabels=(entry:Pick<Entry,'answers'>)=>{if(!entry.answers)return null;return questions.filter(q=>entry.answers?.[q.key]!==undefined&&(q.key!=='severity'||entry.answers?.symptom&&entry.answers.symptom!=='none')).map(q=><View key={q.key} style={s.answerRow}><Text style={s.answerQuestion}>{q.title}</Text><Text style={s.answerText}>{answerLabel(q.key,entry.answers?.[q.key])}</Text></View>)};
  const periodDays:Record<string,number>={Ngày:1,Tuần:7,Tháng:30,Quý:90,Năm:365};
  const chartTo=PROTOTYPE_DATE;
  const chartFrom=dateOffset(chartTo,1-(periodDays[chartPeriod]||7));
  const chartRows=entries.filter(entry=>(entry.metric==='Huyết áp'||entry.metric==='Blood pressure')&&entry.date>=chartFrom&&entry.date<=chartTo&&/^\d+\s*\/\s*\d+$/.test(entry.value)).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const chartDays=Math.max(1,(Date.parse(chartTo)-Date.parse(chartFrom))/86400000);
  const chartValues=chartRows.flatMap(entry=>entry.value.split('/').map(Number));
  const chartLow=Math.min(50,...chartValues)-10,chartHigh=Math.max(140,...chartValues)+10;
  const chartPoints=chartRows.map(entry=>{const values=entry.value.split('/').map(Number);const x=30+250*((Date.parse(entry.date)-Date.parse(chartFrom))/86400000)/chartDays;const y=(value:number)=>120-100*(value-chartLow)/(chartHigh-chartLow);return {entry,x,top:y(values[0]),bottom:y(values[1])}});
  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={s.background}><SafeAreaView style={s.safe} edges={[]}><View style={[s.header,{paddingRight:105}]}><Pressable onPress={goBack}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: "180deg" }] }} /></Pressable><Text style={s.head}>{modeTitle}</Text><Pressable accessibilityRole="button" onPress={()=>Alert.alert(en?'HealMata help':'Trợ giúp HealMata',en?'Health records are self-reported and are not a diagnosis.':'Dữ liệu sức khỏe do bạn tự ghi nhận và không thay thế chẩn đoán y tế.')} style={[s.help,{marginRight:78}]}><Text style={s.helpText}>?</Text></Pressable><LanguagePicker placement="home" /></View>
  <AppProfileStrip />
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    {mode === 'list' && <>
      <Pressable onPress={startAI}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}><Text style={s.gradientActionText}>{en?'Start health check-in':'Bắt đầu hỏi đáp'}</Text></ImageBackground></Pressable>
      <Pressable style={s.secondary} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}><Text style={s.secondaryText}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text></Pressable>
      <View style={s.sectionHeading}><Text style={s.section}>{en?'Recent records':'Các ghi nhận gần đây'}</Text><Text style={s.historyCount}>{entries.length}</Text></View>
      {entries.length ? <View style={s.historyCard}>{(showAllEntries?entries:entries.slice(0,8)).map((e) => <Pressable key={e.id} style={s.historyRow} onPress={()=>{setSelectedEntry(e);setMode('detail')}}>
        <View style={s.historyIcon}><LineIcon name="heart" size={21} color="#46AA93" /></View>
        <View style={{flex:1,minWidth:0}}><Text style={s.historyTitle}>{e.metric}</Text><Text style={s.historyMeta}>{displayDate(e.date)} · {e.time}</Text><Text style={s.historyMeta}>{e.answers?answerLabel('feeling',e.answers.feeling):`${e.value}${e.unit?' '+e.unit:''}`}</Text></View><LineIcon name="chevron" size={16} color="#A1B1A7" />
      </Pressable>)}</View> : <View style={s.card}><Text style={s.cardTitle}>{en?'No entries yet':'Chưa có ghi nhận'}</Text><Text style={s.muted}>{en?'Start a check-in or add a measurement you already have.':'Bắt đầu hỏi thăm hoặc nhập số đo bạn đã có.'}</Text></View>}
      {entries.length>8?<Pressable style={s.link} onPress={()=>setShowAllEntries(!showAllEntries)}><Text style={s.linkText}>{showAllEntries?(en?'Show less':'Thu gọn'):(en?`Show all ${entries.length} entries`:`Xem tất cả ${entries.length} ghi nhận`)}</Text></Pressable>:null}
      <Pressable style={s.secondary} onPress={()=>setMode('chart')}><Text style={s.secondaryText}>{en?'View basic chart':'Xem biểu đồ cơ bản'}</Text></Pressable>
    </>}
    {mode === 'choose' && <>
      <View style={s.card}>
        <View style={s.hero}><Image source={mascot} resizeMode="contain" style={s.mascot}/><View style={s.heroCopy}><Text style={s.heroTitle}>{en?'AI health check-in':'AI hỏi thăm sức khỏe'}</Text><Text style={s.heroCaption}>{en?'Answer a few short questions about how you feel and your daily routine.':'Trả lời vài câu ngắn để ghi lại cảm nhận và sinh hoạt hôm nay.'}</Text></View></View>
        <Pressable style={s.primary} onPress={startAI}><Text style={s.primaryText}>{en?'Start check-in':'Bắt đầu hỏi đáp'}</Text></Pressable>
      </View>
      <View style={s.card}><Pressable style={s.historyAction} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}><View style={s.historyIcon}><View style={s.plusMark}><View style={s.plusHorizontal}/><View style={s.plusVertical}/></View></View><View style={{flex:1}}><Text style={s.rowTitle}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text><Text style={s.rowSubtitle}>{en?'Value, unit and source are recorded':'Giá trị, đơn vị và nguồn rõ ràng'}</Text></View><LineIcon name="chevron" size={16} color="#A1B1A7" /></Pressable></View>
      <Text style={s.disclaimer}>{en?'Sample questions branch based on your answers. You can skip any question.':'Câu hỏi mẫu có nhánh theo câu trả lời. Bạn có thể bỏ qua từng câu.'}</Text>
    </>}
    {mode === 'ai' && <><View style={s.aiQuestionTop}><Image source={mascot} resizeMode="contain" style={s.aiMascot}/><View style={{flex:1}}><Text style={s.progressText}>{en?`Question ${aiIndex+1} of ${answers.symptom&&answers.symptom!=='none'?7:6}`:`Câu ${aiIndex+1}/${answers.symptom&&answers.symptom!=='none'?7:6}`}</Text><Text style={s.muted}>{en?'Sample questions branch based on your answers. You can skip any question.':'Câu hỏi mẫu có nhánh theo câu trả lời. Bạn có thể bỏ qua từng câu.'}</Text></View></View><View style={s.progressTrack}><View style={[s.progressFill,{width:`${(aiIndex+1)/(answers.symptom&&answers.symptom!=='none'?7:6)*100}%`}]}/></View><View style={s.card}><Text style={s.aiQuestionTitle}>{questions[aiIndex].title}</Text>{aiIndex===6?<Text style={s.muted}>{en?'A follow-up about the symptom you selected.':'Câu hỏi tiếp theo về biểu hiện bạn đã chọn.'}</Text>:null}{questions[aiIndex].options.map((option,optionIndex)=>{const optionValue=questionValues[aiIndex][optionIndex];return <Pressable key={String(optionValue)} style={[s.answerOption,answers[questions[aiIndex].key]===optionValue&&s.answerOptionSelected]} onPress={()=>answerQuestion(optionValue)}><Text style={[s.answerOptionText,answers[questions[aiIndex].key]===optionValue&&s.answerOptionTextSelected]}>{option}</Text></Pressable>})}<Pressable style={s.primary} onPress={()=>continueQuestion()}><Text style={s.primaryText}>{en?'Next':'Tiếp tục'}</Text></Pressable><Pressable style={s.link} onPress={()=>continueQuestion(null)}><Text style={s.linkText}>{en?'Skip this question':'Bỏ qua câu hỏi này'}</Text></Pressable>{aiIndex>0&&<Pressable style={s.secondary} onPress={()=>setAiIndex(aiIndex-1)}><Text style={s.secondaryText}>{en?'Previous question':'Câu trước'}</Text></Pressable>}</View><Text style={s.disclaimer}>{en?'Demo questionnaire. It does not provide a diagnosis.':'Bộ câu hỏi minh họa, không đưa ra chẩn đoán.'}</Text></>}
    {mode === 'feeling' && <><Text style={s.muted}>{en?'Choose the closest description.':'Chọn mô tả gần với bạn nhất.'}</Text>{(en?['Doing okay','A little tired','Need to rest']:['Bình thường','Hơi mệt','Cần nghỉ ngơi']).map((x,i)=><Pressable key={x} style={s.card} onPress={() => {setValue(x);setMetric(en?'How I feel':'Cảm nhận');setUnit('');setSource(en?'Self reported':'Tự báo');setMode('review')}}><Text style={s.cardTitle}>{x}</Text></Pressable>)}</>}
    {mode === 'measure' && <View style={s.card}>
      <Text style={s.fieldLabel}>{en?'Measurement':'Chỉ số'}</Text>
      <Pressable style={s.selectBox} onPress={()=>setMetricOpen(!metricOpen)}><Text style={s.selectText}>{metric}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {metricOpen?<View style={s.selectOptions}>{(en?[['Blood pressure','mmHg'],['Heart rate','bpm'],['Weight','kg'],['Temperature','°C']]:[['Huyết áp','mmHg'],['Nhịp tim','bpm'],['Cân nặng','kg'],['Nhiệt độ','°C']]).map(([name,u])=><Pressable key={name} onPress={()=>selectMetric(name,u)} style={[s.selectOption,metric===name&&s.selectOptionSelected]}><Text style={s.selectText}>{name}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Value':'Giá trị'}</Text><TextInput value={value} onChangeText={setValue} placeholder={metric === 'Blood pressure' || metric === 'Huyết áp' ? '118 / 76' : '72'} keyboardType="numbers-and-punctuation" style={s.input}/>
      <Text style={s.fieldLabel}>{en?'Unit':'Đơn vị'}</Text><Pressable style={s.selectBox} onPress={()=>setUnitOpen(!unitOpen)}><Text style={s.selectText}>{unit}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {unitOpen?<View style={s.selectOptions}>{['mmHg','bpm','kg','°C'].map(u=><Pressable key={u} onPress={()=>{setUnit(u);setUnitOpen(false)}} style={[s.selectOption,unit===u&&s.selectOptionSelected]}><Text style={s.selectText}>{u}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Measurement time':'Thời điểm đo'}</Text><TextInput value={time} onChangeText={setTime} style={s.input}/>
      <Text style={s.fieldLabel}>{en?'Data source':'Nguồn dữ liệu'}</Text><Pressable style={s.selectBox} onPress={()=>setSourceOpen(!sourceOpen)}><Text style={s.selectText}>{source}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {sourceOpen?<View style={s.selectOptions}>{(en?['Self reported','External device','Family member']:['Tự nhập','Thiết bị đo ngoài app','Người thân nhập hộ']).map(x=><Pressable key={x} onPress={()=>{setSource(x);setSourceOpen(false)}} style={[s.selectOption,source===x&&s.selectOptionSelected]}><Text style={s.selectText}>{x}</Text></Pressable>)}</View>:null}
      <Pressable style={s.primary} onPress={review}><Text style={s.primaryText}>{en?'Review entry':'Xem lại dữ liệu'}</Text></Pressable>
    </View>}
    {mode === 'review' && <View style={s.card}><Text style={s.cardTitle}>{en?'Data for':'Dữ liệu của'} {user?.fullName || 'Ngọc Mai'}</Text><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Type':'Loại'}</Text><Text style={s.answerText}>{metric}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Value':'Giá trị'}</Text><Text style={s.answerText}>{value} {unit}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Time':'Thời điểm'}</Text><Text style={s.answerText}>{time}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Source':'Nguồn'}</Text><Text style={s.answerText}>{source}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Operator':'Người thao tác'}</Text><Text style={s.answerText}>{user?.fullName || user?.email || '—'}</Text></View><Pressable style={s.primary} onPress={() => void save()}><Text style={s.primaryText}>{en?'Confirm save':'Xác nhận lưu'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>setMode('measure')}><Text style={s.secondaryText}>{en?'Back':'Quay lại'}</Text></Pressable></View>}
    {mode === 'ai-review' && <View style={s.card}><Text style={s.cardTitle}>{en?'Review your answers':'Xem lại câu trả lời'}</Text>{answerLabels({answers})}<Text style={s.fieldLabel}>{en?'Check-in time':'Thời điểm ghi nhận'}</Text><TextInput value={time} onChangeText={setTime} style={s.input}/><Pressable style={s.primary} onPress={()=>void saveAI()}><Text style={s.primaryText}>{en?'Confirm and save answers':'Xác nhận lưu câu trả lời'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>{setAiIndex(0);setMode('ai')}}><Text style={s.secondaryText}>{en?'Edit answers':'Chỉnh lại câu trả lời'}</Text></Pressable></View>}
    {mode === 'detail'&&selectedEntry&&(selectedEntry.answers ? <View style={s.card}>
      <Text style={s.cardTitle}>{en?'AI health check-in':'AI hỏi thăm sức khỏe'}</Text>
      <View style={s.recordBadge}><Text style={s.recordBadgeText}>{selectedEntry.sample?(en?'AI simulation · Sample data':'AI mô phỏng · Dữ liệu mẫu'):(en?`Answered ${Object.values(selectedEntry.answers).filter(answer=>answer!==null).length} questions`:`Đã trả lời ${Object.values(selectedEntry.answers).filter(answer=>answer!==null).length} câu`)}</Text></View>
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
    {mode==='chart'&&<View style={s.card}>
      <Text style={s.cardTitle}>{en?'Measurements in period':'Số đo trong kỳ'}</Text>
      <Text style={s.fieldLabel}>{en?'Selected period':'Kỳ đang xem'}</Text>
      <Pressable style={s.selectBox} onPress={()=>setChartPeriodOpen(!chartPeriodOpen)}><Text style={s.selectText}>{en?({Ngày:'Day',Tuần:'Week',Tháng:'Month',Quý:'Quarter',Năm:'Year'} as Record<string,string>)[chartPeriod]:chartPeriod}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {chartPeriodOpen?<View style={s.selectOptions}>{['Ngày','Tuần','Tháng','Quý','Năm'].map(period=><Pressable key={period} style={[s.selectOption,chartPeriod===period&&s.selectOptionSelected]} onPress={()=>{setChartPeriod(period);setChartPeriodOpen(false)}}><Text style={s.selectText}>{en?({Ngày:'Day',Tuần:'Week',Tháng:'Month',Quý:'Quarter',Năm:'Year'} as Record<string,string>)[period]:period}</Text></Pressable>)}</View>:null}
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'From':'Từ ngày'}</Text><Text style={s.answerText}>{displayDate(chartFrom)}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'To':'Đến ngày'}</Text><Text style={s.answerText}>{displayDate(chartTo)}</Text></View>
      <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Records':'Số bản ghi'}</Text><Text style={s.answerText}>{chartRows.length}</Text></View>
      <View style={s.chartGraph}>
        {[20,70,120].map(y=><View key={y} style={[s.chartGridLine,{top:y}]}/>)}
        {chartPoints.map((point,index)=><View key={point.entry.id}>
          <View style={[s.chartDot,{left:`${point.x/310*100}%`,top:point.top-4,backgroundColor:'#086C5D',borderColor:'#086C5D'}]}/>
          <View style={[s.chartDot,{left:`${point.x/310*100}%`,top:point.bottom-4,backgroundColor:'#FFFFFF',borderColor:'#805600'}]}/>
        </View>)}
        <Text style={[s.chartLabel,{left:0,bottom:0}]}>{chartFrom.slice(5)}</Text>
        <Text style={[s.chartLabel,{right:0,bottom:0}]}>{chartTo.slice(5)}</Text>
        <Text style={[s.chartLabel,{left:0,top:0}]}>{'mmHg'}</Text>
      </View>
      <Text style={s.chartNote}>{en?'Green: first component. Brown: second component. Dates without records remain empty; they are not filled with zero.':'Dấu xanh: thành phần thứ nhất. Dấu nâu: thành phần thứ hai. Ngày không có bản ghi được giữ trống; không bù bằng 0.'}</Text>
      {chartRows.length? <View style={s.table}>
        <View style={s.tableHeader}><Text style={s.tableHeaderText}>{en?'Date / Time':'Ngày / Giờ'}</Text><Text style={s.tableHeaderText}>{en?'Blood pressure':'Huyết áp'}</Text></View>
        {chartRows.map(entry=><Pressable key={entry.id} style={s.tableRow} onPress={()=>{setSelectedEntry(entry);setMode('detail')}}><Text style={s.tableCell}>{displayDate(entry.date)} · {entry.time}</Text><Text style={s.tableCell}>{entry.value} mmHg</Text></Pressable>)}
      </View>:<Text style={s.chartNote}>{en?'No records in this period.':'Chưa có ghi nhận trong kỳ này.'}</Text>}
      <Pressable style={s.secondary} onPress={()=>setMode('list')}><Text style={s.secondaryText}>{en?'Back to health history':'Về lịch sử sức khỏe'}</Text></Pressable>
    </View>}
  </ScrollView>
</SafeAreaView></ImageBackground>;
}
const s=StyleSheet.create({
 profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},profileName:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular'},
 sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},historyCount:{display:'none'},historyCard:{backgroundColor:'#fff',borderRadius:23,borderWidth:1,borderColor:'#EDF1ED',paddingHorizontal:18,paddingVertical:4,marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,elevation:1},historyRow:{minHeight:55,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderBottomWidth:1,borderBottomColor:'#EDF1EE'},historyIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},plusMark:{width:18,height:18,alignItems:'center',justifyContent:'center'},plusHorizontal:{position:'absolute',width:16,height:2,borderRadius:2,backgroundColor:'#46AA93'},plusVertical:{position:'absolute',width:2,height:16,borderRadius:2,backgroundColor:'#46AA93'},historyIconText:{fontSize:21,color:'#46AA93'},historyMeta:{fontSize:11,color:'#526D63',fontFamily:'LatoRegular',marginTop:3},historyAction:{backgroundColor:'transparent',borderRadius:0,borderWidth:0,paddingHorizontal:0,paddingVertical:13,marginTop:0,marginBottom:0,borderBottomWidth:1,borderBottomColor:'#EDF1EE',flexDirection:'row',alignItems:'center',gap:12},chevron:{fontSize:24,color:'#A1B1A7'},tabBar:{height:68,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E5ECE7',paddingHorizontal:7,paddingTop:5},tabItem:{flex:1,minWidth:0,height:56,alignItems:'center',justifyContent:'center',gap:5},tabIcon:{fontSize:22,lineHeight:26,color:'#526B61'},tabLabel:{fontSize:9,lineHeight:12,color:'#8B9992',fontFamily:'LatoRegular'},tabActive:{color:'#20BFA5',fontFamily:'LatoBold'},
background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},homeArea:{height:24,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFFED'},homeIndicator:{width:126,height:5,borderRadius:6,backgroundColor:'#283F34'},header:{height:66,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:19,gap:9},back:{fontSize:34,color:green,lineHeight:38},help:{width:44,height:44,alignItems:'center',justifyContent:'center'},helpText:{width:27,height:27,textAlign:'center',textAlignVertical:'center',borderWidth:1.4,borderColor:green,borderRadius:14,color:green,fontFamily:'LatoBold',fontSize:15},head:{flex:1,fontSize:21,fontFamily:'LatoBold',color:ink},content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},aiQuestionTop:{flexDirection:'row',alignItems:'center',gap:12,marginTop:4,marginBottom:10},aiMascot:{width:58,height:64},hero:{padding:0,marginBottom:10,flexDirection:'row',alignItems:'center',gap:12},mascot:{width:74,height:78},heroCopy:{flex:1},heroTitle:{fontSize:18,fontFamily:'LatoBold',color:ink,marginBottom:4},heroCaption:{fontSize:13,lineHeight:20,color:'#526D63',fontFamily:'LatoRegular'},muted:{fontSize:13,lineHeight:20,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},gradientAction:{minHeight:46,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:0,marginBottom:10,overflow:'hidden'},gradientImage:{borderRadius:15},gradientActionText:{color:'#24675E',fontSize:13,fontFamily:'LatoBold'},primary:{height:46,backgroundColor:green,borderRadius:15,alignItems:'center',justifyContent:'center',marginVertical:14},primaryText:{color:'#fff',fontSize:13,fontFamily:'LatoBold'},section:{fontSize:17,color:'#385748',fontFamily:'LatoBold',marginTop:0,marginBottom:0},card:{backgroundColor:'#fff',borderRadius:23,padding:18,borderWidth:1,borderColor:'#EDF1ED',marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,elevation:1},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},cardTitle:{fontSize:17,lineHeight:24,fontFamily:'LatoBold',color:ink},historyTitle:{fontSize:13,lineHeight:19,fontFamily:'LatoBold',color:ink},rowTitle:{fontSize:13,fontFamily:'LatoBold',color:ink},rowSubtitle:{fontSize:11,lineHeight:16,color:'#526D63',fontFamily:'LatoRegular',marginTop:4},time:{fontSize:12,color:'#738781'},value:{fontSize:22,color:green,fontFamily:'LatoBold',marginTop:8},fieldLabel:{fontSize:12,color:'#657C70',fontFamily:'LatoRegular',marginTop:14,marginBottom:7},selectBox:{minHeight:47,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},selectText:{fontSize:14,color:ink,fontFamily:'LatoRegular'},selectCaret:{fontSize:18,color:'#738781'},selectOptions:{borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,marginTop:6,overflow:'hidden'},selectOption:{minHeight:44,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionSelected:{backgroundColor:'#E5F5EE'},input:{height:47,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,fontSize:14,color:ink},chips:{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:8},chip:{borderWidth:1,borderColor:'#DCE9E2',borderRadius:18,paddingVertical:9,paddingHorizontal:12},chipOn:{backgroundColor:'#E5F5EE',borderColor:green},chipText:{fontSize:12,color:'#526D63'},chipTextOn:{color:green,fontFamily:'LatoBold'},secondary:{minHeight:46,borderWidth:1,borderColor:'#DCE9E2',backgroundColor:'#fff',borderRadius:14,justifyContent:'center',alignItems:'center',padding:10,marginVertical:5},secondaryText:{fontSize:13,color:green,fontFamily:'LatoBold'},link:{alignItems:'center',padding:10},linkText:{fontSize:13,color:green},progressText:{fontSize:12,color:green,fontFamily:'LatoBold'},progressTrack:{height:7,backgroundColor:'#E4EEE7',borderRadius:5,overflow:'hidden',marginVertical:10},progressFill:{height:7,backgroundColor:green,borderRadius:5},aiQuestionTitle:{fontSize:20,lineHeight:29,fontFamily:'LatoBold',color:ink,marginBottom:18},answerOption:{minHeight:50,padding:12,borderWidth:1,borderColor:'#B9D7CD',borderRadius:13,marginTop:10,justifyContent:'center',backgroundColor:'#FFFFFF'},answerOptionSelected:{backgroundColor:'#E1F5EB',borderColor:'#14775E',borderWidth:2},answerOptionText:{fontSize:16,lineHeight:23,color:'#284E40'},answerOptionTextSelected:{color:'#14775E',fontFamily:'LatoBold'},disclaimer:{fontSize:11,lineHeight:17,color:'#8A9A91',marginTop:5},answerRow:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},answerQuestion:{fontSize:12,color:'#526D63',lineHeight:17},answerText:{fontSize:12,color:ink,fontFamily:'LatoBold',marginTop:4},recordBadge:{alignSelf:'flex-start',backgroundColor:'#F0F4F1',borderRadius:20,paddingHorizontal:10,paddingVertical:6,marginTop:10,marginBottom:8},recordBadgeText:{fontSize:10,color:'#657C70',fontFamily:'LatoBold'},chartGraph:{height:155,width:'100%',position:'relative',marginTop:8,marginBottom:4},chartGridLine:{position:'absolute',left:0,right:0,height:1,backgroundColor:'#D6E3DC'},chartDot:{position:'absolute',width:8,height:8,borderRadius:4,backgroundColor:'#FFFFFF',borderWidth:2},chartLabel:{position:'absolute',fontSize:9,color:'#738781'},chartNote:{fontSize:11,lineHeight:17,color:'#738781',marginTop:4,marginBottom:10},table:{marginTop:12,borderTopWidth:1,borderTopColor:'#E5ECE7'},tableHeader:{flexDirection:'row',justifyContent:'space-between',paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#E5ECE7'},tableHeaderText:{fontSize:11,color:'#738781',fontFamily:'LatoBold'},tableRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},tableCell:{fontSize:12,color:'#334844',fontFamily:'LatoRegular'},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12}});
