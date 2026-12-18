import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useEffect, useState } from 'react';
import { AppCard } from '../../components/AppCard';
import { formatDateDisplay } from '../../utils/dateFormat';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Alert, Image, ImageBackground, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LineIcon } from '../../components/LineIcon';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { HealthEntryHistory } from '../../features/health/components/HealthEntryHistory';
import { HealthCheckInQuestionCard } from '../../features/health/components/HealthCheckInQuestionCard';
import { HealthEntryDetailCard } from '../../features/health/components/HealthEntryDetailCard';
import { buildBloodPressureChart, buildHealthAnalysis } from '../../features/health/services/healthAnalytics';
import { healthApi, mapHealthRecord, type CheckInSession, type HealthRecord, type HealthAnalysis } from '../../features/health/api/healthApi';
import { ApiClientError } from '../../services/apiClient';
import { getHealthCheckInQuestions, HEALTH_CHECK_IN_QUESTION_VALUES } from '../../features/health/services/healthCheckIn';
import { amendHealthEntry, createHealthCheckInEntry, createHealthMeasurementEntry, validateHealthMeasurement } from '../../features/health/services/healthEntryActions';
import { getFamilyPermissions } from '../../features/family/services/familyPermissions';
import { clearHealthCheckInDraft, loadHealthEntries, saveHealthCheckInDraft, saveHealthEntries, type HealthEntry } from '../../features/health/services/healthEntryStorage';

type Entry = HealthEntry;
const green = colors.brand;
const mascot = require('../../assets/healmata-mascot.png');
const healthDate = () => new Intl.DateTimeFormat('en-CA').format(new Date());
const clockNow=()=> new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
const toReportedAt = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();
const metricTypeFor = (metric: string) => metric === 'Blood pressure' || metric === 'Huyết áp' ? 'BLOOD_PRESSURE'
  : metric === 'Heart rate' || metric === 'Nhịp tim' ? 'HEART_RATE'
  : metric === 'Weight' || metric === 'Cân nặng' ? 'WEIGHT' : 'TEMPERATURE';
const parseMeasurement = (raw: string, isPressure: boolean) => {
  const values = raw.split('/').map((part) => Number(part.trim().replace(',', '.')));
  return { primary: values[0], secondary: isPressure ? values[1] : undefined };
};

export default function HealthScreen() {
  const params = useLocalSearchParams<{ mode?: string; profileId?: string; proxy?: string }>();
  const { language } = useLanguage(); const en = language === 'en';
  const user = useAuthStore((state) => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  const [activeProfileId, setActiveProfileId] = useState((typeof params.profileId === 'string' && params.profileId) || (isCaregiver ? 'prototype-mai' : user?.profileId ?? 'local'));
  const viewingSharedProfile = isCaregiver && activeProfileId === 'prototype-mai';
  const proxyEntry = params.proxy === '1';
  const account = activeProfileId;
  const apiProfileId = activeProfileId && activeProfileId !== 'local' && !activeProfileId.startsWith('prototype-') ? activeProfileId : null;
  const profileName = viewingSharedProfile ? (en ? 'Ngoc Mai' : 'Ngọc Mai') : (user?.fullName || (en ? 'My profile' : 'Của tôi'));
  const actorName = user?.role === 'caregiver2' ? 'Lan' : (user?.fullName || 'Minh');
  const [canRead, setCanRead] = useState(!viewingSharedProfile); const [canWrite, setCanWrite] = useState(!viewingSharedProfile); const [canEdit, setCanEdit] = useState(!viewingSharedProfile); const [accessLoading, setAccessLoading] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]); const [showAllEntries, setShowAllEntries] = useState(false); const [mode, setMode] = useState<'list'|'choose'|'profile'|'analysis'|'feeling'|'measure'|'review'|'ai'|'ai-review'|'detail'|'edit'|'edit-review'|'chart'>(params.mode === 'measure' ? 'measure' : params.mode === 'choose' ? 'choose' : 'list');
  const [analysisPeriodDays,setAnalysisPeriodDays]=useState(30);const [analysisPeriodOpen,setAnalysisPeriodOpen]=useState(false);const [analysisReturnMode,setAnalysisReturnMode]=useState<'list'|'chart'|'detail'>('list');
  const [metric, setMetric] = useState(en ? 'Blood pressure' : 'Huyết áp'); const [value, setValue] = useState(''); const [unit, setUnit] = useState('mmHg'); const [time, setTime] = useState('09:30'); const [source, setSource] = useState(proxyEntry ? (en ? 'Family member entry' : 'Người thân nhập hộ') : (en ? 'Self-reported' : 'Tự nhập'));
  const [metricOpen, setMetricOpen] = useState(false); const [unitOpen, setUnitOpen] = useState(false); const [sourceOpen, setSourceOpen] = useState(false); const [timePickerOpen,setTimePickerOpen]=useState(false); const [timeDraftDate,setTimeDraftDate]=useState(()=>{const date=new Date();date.setHours(9,30,0,0);return date}); const [selectedHour,setSelectedHour]=useState('09'); const [selectedMinute,setSelectedMinute]=useState('30'); const [selectedPeriod,setSelectedPeriod]=useState<'SA'|'CH'>('SA');
  const [chartPeriod,setChartPeriod]=useState('Tuần'); const [chartPeriodOpen,setChartPeriodOpen]=useState(false);
  const [aiIndex,setAiIndex]=useState(0);const [answers,setAnswers]=useState<Record<string,number|string|null>>({});const [checkInSession,setCheckInSession]=useState<CheckInSession|null>(null);const [backendAnalysis,setBackendAnalysis]=useState<HealthAnalysis|null>(null);const [selectedEntry,setSelectedEntry]=useState<Entry|null>(null);const [editValue,setEditValue]=useState('');const [editTime,setEditTime]=useState('');const [editReason,setEditReason]=useState('');
  const questions = getHealthCheckInQuestions(en);
  const questionValues = HEALTH_CHECK_IN_QUESTION_VALUES;
  const load = useCallback(async () => {
    setAccessLoading(true);
    try {
      let readAllowed = true, writeAllowed = true, editAllowed = true;
      if (viewingSharedProfile) {
        const permissions = await getFamilyPermissions();
        readAllowed = permissions.healthRecords.read;
        writeAllowed = permissions.healthRecords.write;
        editAllowed = permissions.healthRecords.edit;
      }
      setCanRead(readAllowed); setCanWrite(writeAllowed); setCanEdit(editAllowed);
      if (!readAllowed) { setEntries([]); return; }

      const { draft } = await loadHealthEntries(account, user?.fullName || 'Ngọc Mai', !apiProfileId);
      if (apiProfileId) {
        setCheckInSession(null); setAnswers({}); setAiIndex(0); setBackendAnalysis(null);
        const records: HealthRecord[] = [];
        let cursor: string | undefined;
        let hasMore = true;
        for (let page = 0; page < 10 && hasMore; page += 1) {
          const result = await healthApi.listRecords(apiProfileId, { cursor, limit: 20 });
          records.push(...result.items);
          cursor = result.next_cursor ?? undefined;
          hasMore = result.has_more && Boolean(cursor);
        }
        setEntries(records.map((record) => mapHealthRecord(record, en ? 'en' : 'vi', user?.fullName || '—')));
        if (draft?.sessionId) {
          const session = await healthApi.getCheckIn(apiProfileId, draft.sessionId, en ? 'en' : 'vi');
          if (session.status === 'DRAFT') {
            setCheckInSession(session);
            setAnswers(Object.fromEntries(session.answers.map((answer) => [answer.question_id, answer.skipped ? null : answer.answer_label ?? answer.label ?? answer.numeric_value ?? answer.answer_code ?? null])));
            setAiIndex(session.answered_count);
          } else {
            setCheckInSession(null);
            await clearHealthCheckInDraft(account);
          }
        }
      } else {
        const local = await loadHealthEntries(account, user?.fullName || 'Ngọc Mai', true);
        setEntries(local.entries);
        setCheckInSession(null);
      }
      if (draft) {
        if (!apiProfileId) { setAnswers(draft.answers || {}); setAiIndex(Math.max(0, draft.index || 0)); }
        if (draft.time) setTime(draft.time);
      }
    } catch (error) {
      setEntries([]);
      if (apiProfileId) Alert.alert(en ? 'Health data unavailable' : 'Không tải được dữ liệu sức khỏe', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally { setAccessLoading(false); }
  }, [account, apiProfileId, en, user?.fullName, viewingSharedProfile]);
  useEffect(() => {
    if (!apiProfileId || (mode !== 'analysis' && mode !== 'chart')) return;
    let active = true;
    void healthApi.getAnalysis(apiProfileId, mode === 'chart' ? ({ 'Ngày': 3, 'Tuần': 7, 'Tháng': 30, 'Quý': 90, 'Năm': 90 } as Record<string, number>)[chartPeriod] : analysisPeriodDays, healthDate(), en ? 'en' : 'vi')
      .then((result) => { if (active) setBackendAnalysis(result); })
      .catch((error) => { if (active) Alert.alert(en ? 'Analysis unavailable' : 'Chưa tải được phân tích', error instanceof Error ? error.message : ''); });
    return () => { active = false; };
  }, [apiProfileId, analysisPeriodDays, chartPeriod, en, mode]);
  useEffect(() => {
    if (typeof params.profileId === 'string' && params.profileId && activeProfileId !== params.profileId) {
      setActiveProfileId(params.profileId);
      return;
    }
    if (isCaregiver && activeProfileId === 'local' && typeof params.profileId !== 'string') {
      setActiveProfileId('prototype-mai');
      return;
    }
    if (!isCaregiver && user?.profileId && (activeProfileId === 'local' || activeProfileId === user.userId)) {
      setActiveProfileId(user.profileId);
    }
  }, [activeProfileId, isCaregiver, params.profileId, user?.profileId, user?.userId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => {
    if (params.mode === 'choose') setMode('choose');
    else if (params.mode === 'chart') setMode('chart');
    else if (params.mode === 'list') setMode('list');
  }, [params.mode]);
  const formatTime=(raw:string)=>{const [h,m]=raw.split(':').map(Number);if(!Number.isFinite(h)||!Number.isFinite(m))return raw;return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'SA':'CH'}`};
  const dateFromTime=(raw:string)=>{const [hours,minutes]=raw.split(':').map(Number);const date=new Date();date.setHours(Number.isFinite(hours)?hours:9,Number.isFinite(minutes)?minutes:30,0,0);return date};
  const timeFromDate=(date:Date)=>`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
  const openTimePicker=()=>{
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
    try {
    if (apiProfileId) {
      const isPressure = metricTypeFor(m) === 'BLOOD_PRESSURE';
      const parsed = parseMeasurement(v, isPressure);
      const record = await healthApi.createMeasurement(apiProfileId, {
        metric_type: metricTypeFor(m),
        value_primary: parsed.primary,
        ...(parsed.secondary !== undefined ? { value_secondary: parsed.secondary } : {}),
        unit: u,
        recorded_for_at: toReportedAt(healthDate(), time),
        note: src,
      });
      const entry = mapHealthRecord(record, en ? 'en' : 'vi', user?.fullName || '—');
      setEntries((current) => [entry, ...current]);
      setSelectedEntry(null);
      setMode('list');
      return;
    }
    const entry = createHealthMeasurementEntry({
      id: String(Date.now()), metric: m, value: v, unit: u, time, source: src,
      date: healthDate(), actor: user?.fullName || user?.email || '—',
    });
    const next = [entry, ...entries];
    setEntries(next);
    await saveHealthEntries(account, next);
    setMode('list');
    } catch (error) { Alert.alert(en ? 'Could not save measurement' : 'Không lưu được số đo', error instanceof Error ? error.message : ''); }
  };
  const saveAI = async () => {
    try {
    if (!/^\d{2}:\d{2}$/.test(time)) {
      Alert.alert(en ? 'Check the time' : 'Kiểm tra thời điểm', en ? 'Use HH:mm format.' : 'Nhập giờ theo định dạng HH:mm.');
      return;
    }
    if (apiProfileId && checkInSession) {
      const submitted = await healthApi.submitCheckIn(apiProfileId, checkInSession.session_id, checkInSession.version, en ? 'en' : 'vi', toReportedAt(healthDate(), time));
      await clearHealthCheckInDraft(account);
      setCheckInSession(null); setAnswers({}); setAiIndex(0); setMode('list');
      if (submitted.health_record_id) {
        try {
          const record = await healthApi.getRecord(apiProfileId, submitted.health_record_id, en ? 'en' : 'vi');
          setEntries((current) => [mapHealthRecord(record, en ? 'en' : 'vi', user?.fullName || '—'), ...current]);
        } catch {
          const refreshed = await healthApi.listRecords(apiProfileId, { limit: 100 });
          setEntries(refreshed.items.map((record) => mapHealthRecord(record, en ? 'en' : 'vi', user?.fullName || '—')));
        }
      }
      return;
    }
    const answersToSave = { ...answers };
    await clearHealthCheckInDraft(account);
    setAnswers({}); setAiIndex(0);
    const entry = createHealthCheckInEntry({
      id: String(Date.now()), answers: answersToSave, time, date: healthDate(),
      actor: user?.fullName || user?.email || '—', isEnglish: en,
    });
    if (!entry) { setMode('list'); return; }
    const next = [entry, ...entries];
    setEntries(next);
    await saveHealthEntries(account, next);
    setMode('list');
    } catch (error) { Alert.alert(en ? 'Could not submit check-in' : 'Không gửi được phiên hỏi đáp', error instanceof Error ? error.message : ''); }
  };
  const saveEdit = async () => {
    if (!selectedEntry) return;
    const editValidation = validateHealthMeasurement(editValue, selectedEntry.metric, selectedEntry.unit, editTime || selectedEntry.time);
    if (editValidation) { Alert.alert(en ? 'Check the new value' : 'Kiểm tra giá trị mới', en ? 'Enter a valid value and unit.' : 'Giá trị hoặc đơn vị chưa hợp lệ.'); return; }
    try {
    if (apiProfileId) {
      const isPressure = metricTypeFor(selectedEntry.metric) === 'BLOOD_PRESSURE';
      const parsed = parseMeasurement(editValue, isPressure);
      const amended = await healthApi.amendMeasurement(apiProfileId, selectedEntry.id, {
        expected_version: selectedEntry.version,
        value_primary: parsed.primary,
        ...(parsed.secondary !== undefined ? { value_secondary: parsed.secondary } : {}),
        reason: editReason,
      });
      const mapped = { ...mapHealthRecord(amended, en ? 'en' : 'vi', user?.fullName || '—'), previous: selectedEntry, reason: editReason };
      setEntries((current) => current.map((entry) => entry.id === selectedEntry.id ? mapped : entry));
      setSelectedEntry(mapped);
      setMode('detail');
      return;
    }
    const amended = amendHealthEntry(selectedEntry, {
      value: editValue, time: editTime, reason: editReason,
      actor: user?.fullName || user?.email || '—',
    });
    const next = entries.map((entry) => entry.id === selectedEntry.id ? amended : entry);
    setEntries(next);
    await saveHealthEntries(account, next);
    setSelectedEntry(amended);
    setMode('detail');
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'VERSION_CONFLICT' && apiProfileId && selectedEntry) {
        try {
          const latest = await healthApi.getRecord(apiProfileId, selectedEntry.id, en ? 'en' : 'vi');
          const mapped = mapHealthRecord(latest, en ? 'en' : 'vi', user?.fullName || '—');
          setSelectedEntry(mapped);
          setEntries((current) => current.map((entry) => entry.id === mapped.id ? mapped : entry));
          Alert.alert(en ? 'Record updated elsewhere' : 'Bản ghi đã được cập nhật', en ? 'The latest version has been loaded.' : 'Đã tải phiên bản mới nhất từ máy chủ.');
          return;
        } catch { /* show the original error below */ }
      }
      Alert.alert(en ? 'Could not amend record' : 'Không hiệu chỉnh được bản ghi', error instanceof Error ? error.message : '');
    }
  };
  const activeApiQuestion = checkInSession?.next_question ?? null;
  const activeQuestion = activeApiQuestion ? {
    key: activeApiQuestion.question_id,
    title: activeApiQuestion.prompt,
    options: (activeApiQuestion.options ?? []).map((option) => option.label),
    inputType: activeApiQuestion.input_type,
  } : questions[aiIndex];
  const activeOptionValues = activeApiQuestion
    ? (activeApiQuestion.options ?? []).map((option) =>
        activeApiQuestion.input_type.toUpperCase().includes('NUMBER')
          || activeApiQuestion.question_id === 'sleepHours'
          || activeApiQuestion.question_id === 'activityMinutes'
          ? option.numeric_value ?? option.code ?? option.label
          : option.code ?? option.numeric_value ?? option.label)
    : questionValues[aiIndex];
  const answerQuestion=(answer:number|string|null)=>{
    const key = activeApiQuestion?.question_id ?? questions[aiIndex].key;
    const next={...answers,[key]:answer}; setAnswers(next);
    void saveHealthCheckInDraft(account, {
      answers: next, index: aiIndex, time,
      ...(checkInSession ? { sessionId: checkInSession.session_id, version: checkInSession.version,
        answeredCount: checkInSession.answered_count, totalActiveQuestions: checkInSession.total_active_questions,
        readyForReview: checkInSession.ready_for_review, locale: en ? 'en' : 'vi' } : {}),
    });
  };
  const previousQuestion=()=>{
    if (apiProfileId) return;
    const nextIndex=Math.max(0,aiIndex-1); setAiIndex(nextIndex);
    void saveHealthCheckInDraft(account, { answers, index: nextIndex, time });
  };
  const continueQuestion=async (override?:number|string|null)=>{
    try {
    const question = activeApiQuestion;
    const answer = override===undefined ? answers[question?.question_id ?? questions[aiIndex].key] : override;
    const numericQuestion = Boolean(question && (question.input_type.toUpperCase().includes('NUMBER')
      || question.question_id === 'sleepHours' || question.question_id === 'activityMinutes'));
    if(answer===undefined || (numericQuestion && answer !== null && (answer === '' || !Number.isFinite(Number(answer))))){
      Alert.alert(en?'Enter an answer':'Hãy nhập câu trả lời',en?'Enter a valid number or skip this question.':'Nhập một con số hợp lệ hoặc bỏ qua câu hỏi.');return;
    }
    if (apiProfileId && checkInSession && question) {
      const option = question.options?.find((item) =>
        (numericQuestion ? item.numeric_value ?? item.code ?? item.label : item.code ?? item.numeric_value ?? item.label) === answer);
      const result = await healthApi.answerCheckIn(apiProfileId, checkInSession.session_id, {
        question_id: question.question_id,
        ...(answer !== null && numericQuestion ? { numeric_value: option?.numeric_value ?? Number(answer) } : {}),
        ...(answer !== null && !numericQuestion ? { answer_code: option?.code ?? String(answer) } : {}),
        skipped: answer === null,
        expected_version: checkInSession.version,
        locale: en ? 'en' : 'vi',
      });
      setCheckInSession(result);
      const nextAnswers = { ...answers, [question.question_id]: option?.label ?? answer };
      setAnswers(nextAnswers);
      setAiIndex(result.answered_count);
      await saveHealthCheckInDraft(account, {
        answers: nextAnswers, index: result.answered_count, time,
        sessionId: result.session_id, version: result.version,
        answeredCount: result.answered_count, totalActiveQuestions: result.total_active_questions,
        readyForReview: result.ready_for_review, locale: en ? 'en' : 'vi',
      });
      if (result.ready_for_review || !result.next_question) setMode('ai-review');
      return;
    }
    const q=questions[aiIndex];
    const next={...answers,[q.key]:answer};
    if(q.key==='symptom'&&(answer===null||answer==='none'))delete next.severity;
    setAnswers(next);
    const limit=next.symptom&&next.symptom!=='none'?7:6;
    const nextIndex=aiIndex+1>=limit?aiIndex:aiIndex+1;
    void saveHealthCheckInDraft(account, { answers: next, index: nextIndex, time });
    if(aiIndex+1>=limit)setMode('ai-review');else setAiIndex(aiIndex+1);
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'VERSION_CONFLICT' && apiProfileId && checkInSession) {
        try {
          const latest = await healthApi.getCheckIn(apiProfileId, checkInSession.session_id, en ? 'en' : 'vi');
          setCheckInSession(latest);
          setAnswers(Object.fromEntries(latest.answers.map((answer) => [answer.question_id, answer.skipped ? null : answer.answer_label ?? answer.label ?? answer.numeric_value ?? answer.answer_code ?? null])));
          setAiIndex(latest.answered_count);
          Alert.alert(en ? 'Check-in updated' : 'Phiên hỏi đáp đã thay đổi', en ? 'The latest server state has been reloaded.' : 'Đã tải lại tiến độ mới nhất từ máy chủ.');
          return;
        } catch { /* show the original error below */ }
      }
      Alert.alert(en ? 'Could not save answer' : 'Không lưu được câu trả lời', error instanceof Error ? error.message : '');
    }
  };
  const startAI=async()=>{
    try {
    if (apiProfileId) {
      const session = checkInSession?.status === 'DRAFT'
        ? await healthApi.getCheckIn(apiProfileId, checkInSession.session_id, en ? 'en' : 'vi')
        : await healthApi.createCheckIn(apiProfileId, en ? 'en' : 'vi');
      setCheckInSession(session);
      const sessionTime = checkInSession?.status === 'DRAFT' ? time : clockNow();
      setTime(sessionTime);
      setAiIndex(session.answered_count);
      const sessionAnswers = Object.fromEntries(session.answers.map((answer) => [
        answer.question_id, answer.skipped ? null : answer.numeric_value ?? answer.answer_code ?? null,
      ]));
      setAnswers(sessionAnswers);
      await saveHealthCheckInDraft(account, {
        answers: sessionAnswers, index: session.answered_count, time: sessionTime,
        sessionId: session.session_id, version: session.version,
        answeredCount: session.answered_count, totalActiveQuestions: session.total_active_questions,
        readyForReview: session.ready_for_review, locale: en ? 'en' : 'vi',
      });
      setMode(session.ready_for_review ? 'ai-review' : 'ai');
      return;
    }
    if(!Object.keys(answers).length){setAnswers({});setAiIndex(0);setTime(clockNow());}
    setMode('ai');
    } catch (error) { Alert.alert(en ? 'Could not start check-in' : 'Không bắt đầu được phiên hỏi đáp', error instanceof Error ? error.message : ''); }
  };
  const review = () => {
    const validationError = validateHealthMeasurement(value, metric, unit, time);
    if (validationError === 'empty-value') {
      Alert.alert(en ? 'Enter a value' : 'Nhập giá trị', en ? 'Add a value before reviewing.' : 'Hãy nhập giá trị trước khi xem lại.');
      return;
    }
    if (validationError === 'invalid-time') {
      Alert.alert(en ? 'Check the time' : 'Kiểm tra thời điểm', en ? 'Use 24-hour HH:mm format.' : 'Nhập giờ theo định dạng 24 giờ HH:mm.');
      return;
    }
    if (validationError === 'unit-mismatch') {
      Alert.alert(en ? 'Check the unit' : 'Kiểm tra đơn vị', en ? 'Choose the unit that matches the measurement.' : 'Đơn vị chưa phù hợp với chỉ số đã chọn.');
      return;
    }
    if (validationError === 'invalid-pressure') {
      Alert.alert(en ? 'Check the value' : 'Kiểm tra giá trị', en ? 'Enter both values, for example 118 / 76.' : 'Nhập đủ hai số, ví dụ 118 / 76.');
      return;
    }
    if (validationError === 'invalid-number') {
      Alert.alert(en ? 'Check the value' : 'Kiểm tra giá trị', en ? 'Enter a valid number.' : 'Nhập một số hợp lệ.');
      return;
    }
    setMode('review');
  };
  const title = en ? 'Health' : (viewingSharedProfile ? 'Sức khỏe của mẹ' : 'Sức khỏe của tôi');
  const modeTitle=mode==='list'?title:mode==='profile'?(en?'Choose profile':'Chọn hồ sơ'):mode==='analysis'?(en?'AI analysis & reports':'Phân tích & báo cáo AI'):mode==='choose'?(en?'AI health check-in':'AI hỏi thăm sức khỏe'):mode==='ai'?(en?'Health check-in':'AI hỏi thăm sức khỏe'):mode==='ai-review'?(en?'Review answers':'Xem lại câu trả lời'):mode==='measure'?(en?'Add a measurement':'Nhập số đo'):mode==='review'?(en?'Review entry':'Xem lại ghi nhận'):mode==='detail'?(en?'Health record':'Chi tiết sức khỏe'):mode==='edit'||mode==='edit-review'?(en?'Amend record':'Hiệu chỉnh sức khỏe'):mode==='chart'?(en?'Health chart':'Biểu đồ sức khỏe'):(en?'How are you feeling?':'Bạn cảm thấy thế nào?');
const goBack=()=>{if(mode==='list')router.back();else if(mode==='profile')setMode('list');else if(mode==='analysis')setMode(analysisReturnMode);else if(mode==='choose')router.back();else if(mode==='ai-review')setMode('ai');else if(mode==='ai'){if(aiIndex>0)previousQuestion();else setMode('choose')}else if(mode==='measure'||mode==='feeling')setMode('choose');else if(mode==='edit')setMode('detail');else if(mode==='detail')setMode('list');else if(mode==='chart')setMode('list');else setMode(mode==='review'?'measure':'list')};
  const answerLabel=(key:string,raw:number|string|null|undefined)=>{if(raw===null||raw===undefined)return en?'Skipped':'Đã bỏ qua';const index=questions.findIndex(q=>q.key===key);if(index<0)return String(raw).replace(/\s*\(\d+\/5\)\s*$/,'');if(key==='sleepHours')return String(raw)+' '+(en?'hours':'giờ');if(key==='activityMinutes')return String(raw)+' '+(en?'minutes':'phút');const optionIndex=questionValues[index].findIndex(value=>String(value)===String(raw));const label=optionIndex>=0?questions[index].options[optionIndex]:String(raw);return label.replace(/\s*\(\d+\/5\)\s*$/,'')};
  const selectHealthEntry = async (entry: Entry) => {
    try {
    if (apiProfileId) {
      const detail = await healthApi.getRecord(apiProfileId, entry.id, en ? 'en' : 'vi');
      setSelectedEntry(mapHealthRecord(detail, en ? 'en' : 'vi', user?.fullName || '—'));
    } else {
      setSelectedEntry(entry);
    }
    setMode('detail');
    } catch (error) { Alert.alert(en ? 'Could not load record' : 'Không tải được chi tiết bản ghi', error instanceof Error ? error.message : ''); }
  };
  const answerLabels=(entry:Pick<Entry,'answers'>)=>{
    if(!entry.answers)return null;
    const extraLabels:Record<string,string>={
      symptomOnset:en?'When symptoms started':'Thời điểm bắt đầu biểu hiện',
      symptomContext:en?'Symptom context':'Hoàn cảnh xuất hiện biểu hiện',
      sleepDisruption:en?'Sleep disruption':'Ảnh hưởng đến giấc ngủ',
      stressSource:en?'Main source of stress':'Nguồn gây căng thẳng',
      hydrationNutrition:en?'Hydration and nutrition':'Nước uống và dinh dưỡng',
      activityBarrier:en?'Activity barriers':'Trở ngại vận động',
    };
    return Object.entries(entry.answers)
      .filter(([key,value])=>value!==undefined&&(key!=='severity'||Boolean(entry.answers?.symptom&&entry.answers.symptom!=='none')))
      .map(([key,value])=>{
        const question=questions.find((item)=>item.key===key);
        return <View key={key} style={s.answerRow}>
          <Text style={s.answerQuestion}>{question?.title ?? extraLabels[key] ?? key}</Text>
          <Text style={s.answerText}>{answerLabel(key,value)}</Text>
        </View>;
      });
  };
  const {
    chartFrom,
    chartTo,
    chartRows,
    chartLow,
    chartHigh,
    chartY,
    chartPoints,
  } = buildBloodPressureChart(entries, chartPeriod as 'Ngày' | 'Tuần' | 'Tháng' | 'Quý' | 'Năm', healthDate());
  const chartPeriodLabel = en
    ? ({ Ngày: 'Day', Tuần: 'Week', Tháng: 'Month', Quý: 'Quarter', Năm: 'Year' } as Record<string, string>)[chartPeriod]
    : chartPeriod;
  const {
    analysisEntries,
    analysisCoveredDays,
    analysisAverage,
    analysisSymptomDays,
    analysisFatigueDays,
  } = buildHealthAnalysis(entries, analysisPeriodDays, healthDate());
  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={s.background}><SafeAreaView style={s.safe} edges={[]}><AppScreenHeader variant="standard"><Pressable onPress={goBack} style={s.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: "180deg" }] }} /></Pressable><Text style={s.head}>{modeTitle}</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/help' as never)} style={s.help}><Text style={s.helpText}>?</Text></Pressable><LanguagePicker placement="home" /></AppScreenHeader>
  <View style={s.contextStrip}><Pressable accessibilityRole="button" onPress={()=>setMode('profile')} style={s.profileSwitch}><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={s.profileName}>{profileName}</Text><Text numberOfLines={1} style={s.profileSubtitle}>{en?'Switch profile · '+actorName:'Đổi hồ sơ · '+actorName}</Text></View><LineIcon name="chevron" size={16} color={colors.textMuted} /></Pressable></View>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    {mode === 'profile' && <AppCard variant="soft"><Text style={s.cardTitle}>{en?'Who are you viewing?':'Bạn đang xem ai?'}</Text><Pressable style={s.secondary} onPress={()=>{setActiveProfileId(user?.profileId||'local');setMode('list')}}><Text style={s.secondaryText}>{en?'My profile':'Hồ sơ của tôi'}</Text></Pressable>{isCaregiver?<Pressable style={s.secondary} onPress={()=>{setActiveProfileId('prototype-mai');setMode('list')}}><Text style={s.secondaryText}>{en?'Ngoc Mai':'Ngọc Mai'}</Text></Pressable>:null}<Text style={s.muted}>{en?'Records and drafts remain separate for each profile.':'Dữ liệu và bản nháp được giữ riêng theo từng hồ sơ.'}</Text></AppCard>}
    {mode === 'list' && <>
      <Pressable onPress={startAI}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}><Text style={s.gradientActionText}>{en?'Start AI check-in':'Bắt đầu hỏi đáp'}</Text></ImageBackground></Pressable>
      <Pressable style={s.secondary} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}><Text style={s.secondaryText}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text></Pressable>
      <View style={s.sectionHeading}><Text style={s.section}>{en?'Recent health entries':'Các ghi nhận gần đây'}</Text></View>
      <HealthEntryHistory
        entries={entries}
        showAll={showAllEntries}
        english={en}
        answerLabel={answerLabel}
        onToggle={() => setShowAllEntries(value => !value)}
        onSelect={(entry) => { void selectHealthEntry(entry); }}
      />
      <Pressable onPress={() => router.push({ pathname: '/health-reports', params: { profileId: account, proxy: proxyEntry ? '1' : '0' } } as never)}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={[s.gradientAction,{marginTop:10}]}><Text style={s.gradientActionText}>{en?'AI analysis & reports':'Phân tích & báo cáo AI'}</Text></ImageBackground></Pressable>
      <Pressable style={s.secondary} onPress={()=>setMode('chart')}><Text style={s.secondaryText}>{en?'View basic chart':'Xem biểu đồ cơ bản'}</Text></Pressable>
    </>}
    {mode === 'choose' && <>
      <AppCard variant="soft">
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
      </AppCard>
      <AppCard variant="soft">
        <Pressable style={s.historyAction} onPress={()=>selectMetric(en?'Blood pressure':'Huyết áp','mmHg')}>
          <View style={s.historyIcon}>
            <View style={s.plusMark}><View style={s.plusHorizontal}/><View style={s.plusVertical}/></View>
          </View>
          <View style={{flex:1}}>
            <Text style={s.rowTitle}>{en?'Enter an existing measurement':'Nhập số đo đã có'}</Text>
            <Text style={s.rowSubtitle}>{en?'Value, unit and source are recorded':'Giá trị, đơn vị và nguồn rõ ràng'}</Text>
          </View>
          <LineIcon name="chevron" size={16} color={colors.iconMuted} />
        </Pressable>
      </AppCard>
      <Text style={s.disclaimer}>{en?'Sample questions branch based on your answers. You can skip any question.':'Câu hỏi mẫu có nhánh theo câu trả lời. Bạn có thể bỏ qua từng câu.'}</Text>
    </>}
    {mode === 'ai' && <HealthCheckInQuestionCard
       question={activeQuestion}
       questionIndex={aiIndex}
       questionCount={checkInSession?.total_active_questions ?? (answers.symptom && answers.symptom !== 'none' ? 7 : 6)}
       answerValue={answers[activeApiQuestion?.question_id ?? questions[aiIndex]?.key]}
       optionValues={activeOptionValues}
       showPrevious={!apiProfileId}
       english={en}
       onAnswer={answerQuestion}
       onContinue={() => continueQuestion()}
       onSkip={() => continueQuestion(null)}
       onPrevious={previousQuestion}
     />}
    {mode === 'feeling' && <><Text style={s.muted}>{en?'Choose the closest description.':'Chọn mô tả gần với bạn nhất.'}</Text>{(en?['Doing okay','A little tired','Need to rest']:['Bình thường','Hơi mệt','Cần nghỉ ngơi']).map((x,i)=><Pressable key={x} style={s.card} onPress={() => {setValue(x);setMetric(en?'How I feel':'Cảm nhận');setUnit('');setSource(en?'Self reported':'Tự báo');setMode('review')}}><Text style={s.cardTitle}>{x}</Text></Pressable>)}</>}
    {mode === 'measure' && <AppCard variant="soft">
      <Text style={s.fieldLabel}>{en?'Measurement':'Chỉ số'}</Text>
      <Pressable style={s.selectBox} onPress={()=>setMetricOpen(!metricOpen)}><Text style={s.selectText}>{metric}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {metricOpen?<View style={s.selectOptions}>{(en?[['Blood pressure','mmHg'],['Heart rate','bpm'],['Weight','kg'],['Temperature','°C']]:[['Huyết áp','mmHg'],['Nhịp tim','bpm'],['Cân nặng','kg'],['Nhiệt độ','°C']]).map(([name,u])=><Pressable key={name} onPress={()=>selectMetric(name,u)} style={[s.selectOption,metric===name&&s.selectOptionSelected]}><Text style={s.selectText}>{name}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Value':'Giá trị'}</Text><TextInput value={value} onChangeText={setValue} placeholder={metric === 'Blood pressure' || metric === 'Huyết áp' ? '118 / 76' : '72'} keyboardType="numbers-and-punctuation" style={s.input}/>
      <Text style={s.fieldLabel}>{en?'Unit':'Đơn vị'}</Text><Pressable style={s.selectBox} onPress={()=>setUnitOpen(!unitOpen)}><Text style={s.selectText}>{unit}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {unitOpen?<View style={s.selectOptions}>{['mmHg','bpm','kg','°C'].map(u=><Pressable key={u} onPress={()=>{setUnit(u);setUnitOpen(false)}} style={[s.selectOption,unit===u&&s.selectOptionSelected]}><Text style={s.selectText}>{u}</Text></Pressable>)}</View>:null}
      <Text style={s.fieldLabel}>{en?'Measurement time':'Thời điểm đo'}</Text><View style={s.timeSelectWrap}><View style={s.timeSelect}><Pressable accessibilityRole="button" accessibilityLabel={en?'Choose measurement time':'Chọn thời điểm đo'} style={s.timeValueTouch} onPress={openTimePicker}><Text style={s.timeSelectText}>{formatTime(time)}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={en?'Open time picker':'Mở bảng chỉnh giờ'} hitSlop={8} style={s.clockButton} onPress={openTimePicker}><View style={s.clockIcon}><View style={s.clockHandVertical}/><View style={s.clockHandHorizontal}/></View></Pressable></View>{Platform.OS==='android'&&timePickerOpen?<View style={s.timeDropdown}><View style={s.timeDropdownColumns}><ScrollView style={s.timeDropdownColumn} showsVerticalScrollIndicator={false} contentOffset={{x:0,y:Math.max(0,(Number(selectedHour)===12?0:Number(selectedHour))*44-44)}}><Pressable style={[s.timeDropdownOption,selectedHour==='12'&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime('12',selectedMinute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedHour==='12'&&s.timeDropdownTextSelected]}>12</Text></Pressable>{Array.from({length:11},(_,index)=>String(index+1).padStart(2,'0')).map(hour=><Pressable key={hour} style={[s.timeDropdownOption,selectedHour===hour&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(hour,selectedMinute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedHour===hour&&s.timeDropdownTextSelected]}>{hour}</Text></Pressable>)}</ScrollView><ScrollView style={s.timeDropdownColumn} showsVerticalScrollIndicator={false} contentOffset={{x:0,y:Math.max(0,Number(selectedMinute)*44-44)}}>{Array.from({length:60},(_,index)=>String(index).padStart(2,'0')).map(minute=><Pressable key={minute} style={[s.timeDropdownOption,selectedMinute===minute&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(selectedHour,minute,selectedPeriod)}><Text style={[s.timeDropdownText,selectedMinute===minute&&s.timeDropdownTextSelected]}>{minute}</Text></Pressable>)}</ScrollView><View style={s.timeDropdownPeriod}>{(['SA','CH'] as const).map(period=><Pressable key={period} style={[s.timeDropdownOption,s.timeDropdownPeriodOption,selectedPeriod===period&&s.timeDropdownOptionSelected]} onPress={()=>chooseMeasurementTime(selectedHour,selectedMinute,period)}><Text style={[s.timeDropdownText,selectedPeriod===period&&s.timeDropdownTextSelected]}>{period}</Text></Pressable>)}</View></View></View>:null}</View>
      <Text style={s.fieldLabel}>{en?'Data source':'Nguồn dữ liệu'}</Text><Pressable style={s.selectBox} onPress={()=>setSourceOpen(!sourceOpen)}><Text style={s.selectText}>{source}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
      {sourceOpen?<View style={s.selectOptions}>{(en?['Self reported','External device','Family member']:['Tự nhập','Thiết bị đo ngoài app','Người thân nhập hộ']).map(x=><Pressable key={x} onPress={()=>{setSource(x);setSourceOpen(false)}} style={[s.selectOption,source===x&&s.selectOptionSelected]}><Text style={s.selectText}>{x}</Text></Pressable>)}</View>:null}
      <Pressable style={s.primary} onPress={review}><Text style={s.primaryText}>{en?'Review entry':'Xem lại dữ liệu'}</Text></Pressable>
    </AppCard>}

      {Platform.OS === 'ios' && <Modal transparent visible={timePickerOpen} animationType="fade" onRequestClose={()=>setTimePickerOpen(false)}>
        <View style={s.timeModalBackdrop}><View style={s.timeModalCard}>
          <Text style={s.timePickerLabel}>{en?'MEASUREMENT TIME':'THỜI ĐIỂM ĐO'}</Text>
          <DateTimePicker value={timeDraftDate} mode="time" display="spinner" onChange={(event, selectedDate)=>{if(selectedDate)setTimeDraftDate(selectedDate)}} />
          <View style={s.timeModalActions}><Pressable style={s.timeCancelButton} onPress={()=>setTimePickerOpen(false)}><Text style={s.timeCancelText}>{en?'Cancel':'Hủy'}</Text></Pressable><Pressable style={s.timeConfirmButton} onPress={confirmTimePicker}><Text style={s.timeConfirmText}>{en?'Done':'Xong'}</Text></Pressable></View>
        </View></View>
      </Modal>}
    {mode === 'review' && <AppCard variant="soft"><Text style={s.cardTitle}>{en?'Data for':'Dữ liệu của'} {user?.fullName || 'Ngọc Mai'}</Text><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Type':'Loại'}</Text><Text style={s.answerText}>{metric}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Value':'Giá trị'}</Text><Text style={s.answerText}>{value} {unit}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Time':'Thời điểm'}</Text><Text style={s.answerText}>{formatTime(time)}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Source':'Nguồn'}</Text><Text style={s.answerText}>{source}</Text></View><View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Operator':'Người thao tác'}</Text><Text style={s.answerText}>{user?.fullName || user?.email || '—'}</Text></View><Pressable style={s.primary} onPress={() => void save()}><Text style={s.primaryText}>{en?'Confirm save':'Xác nhận lưu'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>setMode('measure')}><Text style={s.secondaryText}>{en?'Back':'Quay lại'}</Text></Pressable></AppCard>}
    {mode === 'ai-review' && <AppCard variant="soft"><Text style={s.cardTitle}>{en?'Review your answers':'Xem lại câu trả lời'}</Text>{answerLabels({answers})}<Text style={s.fieldLabel}>{en?'Check-in time':'Thời điểm ghi nhận'}</Text><TextInput value={time} onChangeText={setTime} style={s.input} placeholder="20:45"/><Pressable style={s.primary} onPress={()=>void saveAI()}><Text style={s.primaryText}>{en?'Confirm and save answers':'Xác nhận lưu câu trả lời'}</Text></Pressable><Pressable style={s.secondary} onPress={()=>{setAiIndex(0);setMode('ai')}}><Text style={s.secondaryText}>{en?'Edit answers':'Chỉnh lại câu trả lời'}</Text></Pressable></AppCard>}
    {mode === 'detail' && selectedEntry && (
      <HealthEntryDetailCard
        entry={selectedEntry}
        english={en}
        formattedDate={formatDateDisplay(selectedEntry.date)}
        answerLabels={answerLabels(selectedEntry)}
        onBackToHistory={() => setMode('list')}
        onAmend={() => {
          setEditValue(selectedEntry.value);
          setEditTime(selectedEntry.time);
          setEditReason('Nhập nhầm giá trị');
          setMode('edit');
        }}
        onViewChart={() => setMode('chart')}
        onViewAnalysis={() => router.push({ pathname: '/health-reports', params: { profileId: account, proxy: proxyEntry ? '1' : '0' } } as never)}
      />
    )}
    {mode==='edit'&&selectedEntry&&<AppCard variant="soft"><Text style={s.cardTitle}>{en?'Before and after':'Dữ liệu trước / sau'}</Text><Text style={s.muted}>{en?'The original remains in the history.':'Bản gốc vẫn được giữ trong lịch sử.'}</Text><Text style={s.fieldLabel}>{en?'New value':'Giá trị mới'}</Text><TextInput value={editValue} onChangeText={setEditValue} style={s.input}/>{!apiProfileId ? <><Text style={s.fieldLabel}>{en?'Measurement time':'Thời điểm đo'}</Text><TextInput value={editTime} onChangeText={setEditTime} style={s.input}/></> : null}<Text style={s.fieldLabel}>{en?'Reason':'Lý do sửa'}</Text><TextInput value={editReason} onChangeText={setEditReason} style={s.input}/><Pressable style={s.primary} onPress={()=>void saveEdit()}><Text style={s.primaryText}>{en?'Save amendment':'Lưu hiệu chỉnh'}</Text></Pressable></AppCard>}
    {mode==='chart'&&<>
      <AppCard variant="soft">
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
            {chartPoints.flatMap(point=>point.values.map((value,valueIndex)=><View key={point.entry.id+'-'+valueIndex} style={[s.chartDot,{left:point.x-4,top:chartY(value)-4,borderColor:valueIndex===0?colors.brand:'#805600',backgroundColor:valueIndex===0?colors.brand:'#FFFFFF'}]}/>))}
            <Text style={[s.chartLabel,{left:43,bottom:0}]}>{chartPeriod==='Ngày'?'00:00':chartFrom.slice(5)}</Text>
            <Text style={[s.chartLabel,{left:174,bottom:0,textAlign:'center'}]}>{chartPeriod==='Ngày'?'12:00':''}</Text>
            <Text style={[s.chartLabel,{right:5,bottom:0}]}>{chartPeriod==='Ngày'?'23:59':chartTo.slice(5)}</Text>
            <Text style={[s.chartLabel,{left:43,top:0}]}>mmHg</Text>
          </View>
        </View>
        <Text style={s.chartNote}>{en?'Green markers: systolic. Brown markers: diastolic. Missing dates remain empty; they are not replaced with zero.':'Dấu xanh: thành phần thứ nhất. Dấu nâu: thành phần thứ hai. Ngày không có bản ghi được giữ trống; không bù bằng 0.'}</Text>
        {chartRows.length?<View style={s.table}><View style={s.tableHeader}><Text style={s.tableHeaderText}>{en?'Date / time':'Ngày / Giờ'}</Text><Text style={s.tableHeaderText}>{en?'Blood pressure':'Huyết áp'}</Text></View>{chartRows.map(entry=><Pressable key={entry.id} style={s.tableRow} onPress={()=>{void selectHealthEntry(entry)}}><Text style={s.tableCell}>{formatDateDisplay(entry.date)} · {entry.time}</Text><Text style={s.tableCell}>{entry.value} mmHg</Text></Pressable>)}</View>:<Text style={s.muted}>{en?'No measurements in this period.':'Chưa có ghi nhận trong kỳ này.'}</Text>}
      </AppCard>
      <Pressable style={s.secondary} onPress={()=>setMode('analysis')}><Text style={s.secondaryText}>{en?'View health analysis':'Xem phân tích sức khỏe'}</Text></Pressable>
      <Pressable onPress={() => router.push({ pathname: '/health-reports', params: { profileId: account, proxy: proxyEntry ? '1' : '0' } } as never)}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={s.gradientImage} style={s.gradientAction}><Text style={s.gradientActionText}>{en?'Multi-period analysis and reports':'Phân tích nhiều kỳ và báo cáo'}</Text></ImageBackground></Pressable>
    </>}
    {mode==='analysis'&&<>
      <AppCard variant="soft">
        <Text style={s.cardTitle}>{en?'AI analysis & reports':'Phân tích & báo cáo AI'}</Text>
        <Text style={s.fieldLabel}>{en?'Analysis period':'Kỳ phân tích'}</Text>
        <Pressable style={s.selectBox} onPress={()=>setAnalysisPeriodOpen(!analysisPeriodOpen)}><Text style={s.selectText}>{analysisPeriodDays} {en?'days':'ngày'}</Text><Text style={s.selectCaret}>⌄</Text></Pressable>
        {analysisPeriodOpen?<View style={s.selectOptions}>{[3,7,30,60,90].map(days=><Pressable key={days} onPress={()=>{setAnalysisPeriodDays(days);setAnalysisPeriodOpen(false)}} style={[s.selectOption,analysisPeriodDays===days&&s.selectOptionSelected]}><Text style={s.selectText}>{days} {en?'days':'ngày'}</Text></Pressable>)}</View>:null}
        <View style={s.recordBadge}><View style={s.pillDot}/><Text style={s.recordBadgeText}>{(backendAnalysis?.answered_days ?? analysisCoveredDays)+'/'+analysisPeriodDays+(en?' days with records':' ngày có dữ liệu')}</Text></View>
        <Text style={s.chartNote}>{en?'Analysis based on records saved to your profile.':'Phân tích dựa trên dữ liệu đã lưu trong hồ sơ của bạn.'}</Text>
        {backendAnalysis ? <>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Period':'Khoảng thời gian'}</Text><Text style={s.answerText}>{backendAnalysis.from_date} – {backendAnalysis.to_date}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Tracking score':'Điểm theo dõi'}</Text><Text style={s.answerText}>{typeof backendAnalysis.tracking_score === 'number' ? backendAnalysis.tracking_score : backendAnalysis.tracking_score?.value ?? '—'}{typeof backendAnalysis.tracking_score === 'object' && backendAnalysis.tracking_score?.is_demo_metric ? (en?' · demo metric':' · chỉ số mô phỏng') : ''}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Period comparison':'So sánh hai kỳ'}</Text><Text style={s.answerText}>{backendAnalysis.period_comparison?.eligible === true ? (en?'Available':'Đủ dữ liệu') : (en?'Not enough data':'Chưa đủ dữ liệu')}</Text></View>
        </> : null}
      </AppCard>
      <AppCard variant="soft">
        <Text style={s.cardTitle}>{en?'Overview':'Tổng quan'}</Text>
        <Text style={s.muted}>{en?'There are '+(backendAnalysis?.answered_days ?? analysisEntries.length)+' days with check-in data in this '+analysisPeriodDays+'-day period.':'Có '+(backendAnalysis?.answered_days ?? analysisEntries.length)+' ngày có dữ liệu hỏi đáp trong kỳ '+analysisPeriodDays+' ngày.'}</Text>
        <Text style={s.section}>{en?'Findings':'Phát hiện'}</Text>
        {apiProfileId ? <>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Check-in days':'Ngày có check-in'}</Text><Text style={s.answerText}>{backendAnalysis?.answered_days ?? '—'}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Daily series points':'Điểm dữ liệu theo ngày'}</Text><Text style={s.answerText}>{backendAnalysis?.daily_checkin_series?.length ?? '—'}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Measurement series points':'Điểm dữ liệu số đo'}</Text><Text style={s.answerText}>{backendAnalysis?.measurement_series?.length ?? '—'}</Text></View>
        </> : <>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average sleep':'Thời lượng ngủ trung bình'}</Text><Text style={s.answerText}>{analysisAverage('sleepHours')===null?'—':analysisAverage('sleepHours')!.toFixed(1)+' '+(en?'hours':'giờ')}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Symptom days':'Ngày có biểu hiện'}</Text><Text style={s.answerText}>{analysisSymptomDays}</Text></View>
          <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Fatigue days':'Ngày mệt mỏi'}</Text><Text style={s.answerText}>{analysisFatigueDays}</Text></View>
        </>}
        <Text style={s.section}>{en?'Focus':'Điểm cần chú ý'}</Text>
        <Text style={s.muted}>{en?'Review the recorded sleep and symptom patterns with a healthcare professional when needed.':'Theo dõi xu hướng giấc ngủ và biểu hiện đã ghi nhận; trao đổi với nhân viên y tế khi cần.'}</Text>
      </AppCard>
      {!apiProfileId ? <>
      <AppCard variant="soft">
        <Text style={s.cardTitle}>{en?'Daily wellbeing':'Sức khỏe hằng ngày'}</Text>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average energy':'Mức năng lượng trung bình'}</Text><Text style={s.answerText}>{analysisAverage('feeling')===null?'—':analysisAverage('feeling')!.toFixed(1)+' / 5'}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average sleep quality':'Chất lượng giấc ngủ trung bình'}</Text><Text style={s.answerText}>{analysisAverage('sleepQuality')===null?'—':analysisAverage('sleepQuality')!.toFixed(1)+' / 5'}</Text></View>
        <View style={s.answerRow}><Text style={s.answerQuestion}>{en?'Average stress':'Mức căng thẳng trung bình'}</Text><Text style={s.answerText}>{analysisAverage('stress')===null?'—':analysisAverage('stress')!.toFixed(1)+' / 5'}</Text></View>
        <Text style={s.chartNote}>{en?'These summaries describe recorded answers and are not a diagnosis.':'Các chỉ số chỉ tóm tắt câu trả lời đã ghi nhận, không phải kết luận chẩn đoán.'}</Text>
      </AppCard>

      </> : null}
      <Pressable style={s.secondary} onPress={()=>setMode('list')}><Text style={s.secondaryText}>{en?'Health history':'Lịch sử sức khỏe'}</Text></Pressable>
    </>}

  </ScrollView>
</SafeAreaView></ImageBackground>;
}
const s=StyleSheet.create({
card:{backgroundColor:'#fff',borderRadius:23,padding:18,borderWidth:1,borderColor:colors.borderCard,marginBottom:14,shadowColor:colors.shadowColor,shadowOpacity:0.05,shadowRadius:18,elevation:1},
timeSelectWrap:{position:'relative',zIndex:40,elevation:40},
timeDropdown:{position:'absolute',left:0,bottom:47,width:215,height:322,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#A7A7A7',zIndex:80,elevation:24},
timeDropdownColumns:{flex:1,flexDirection:'row'},
timeDropdownColumn:{flex:1},
timeDropdownPeriod:{width:68},
timeDropdownOption:{height:44,minHeight:44,alignItems:'center',justifyContent:'center'},
timeDropdownPeriodOption:{marginHorizontal:4},
timeDropdownOptionSelected:{backgroundColor:'#0D6EFA'},
timeDropdownText:{fontSize:18,lineHeight:24,color:'#111111',fontFamily:'LatoRegular'},
timeDropdownTextSelected:{color:'#FFFFFF',fontFamily:'LatoBold'},
timeModalBackdrop:{flex:1,backgroundColor:'#183C355C',justifyContent:'flex-end',padding:16},
timeModalCard:{backgroundColor:'#fff',borderRadius:22,padding:18,borderWidth:1,borderColor:colors.borderCard},
timePickerLabel:{fontSize:12,color:colors.textMuted,marginBottom:10,fontFamily:'LatoBold'},
timeModalActions:{flexDirection:'row',justifyContent:'flex-end',gap:10,marginTop:12},
timeCancelButton:{minHeight:42,paddingHorizontal:15,justifyContent:'center'},
timeCancelText:{fontSize:14,color:colors.textMuted},
timeConfirmButton:{minHeight:42,paddingHorizontal:18,borderRadius:12,backgroundColor:colors.brand,justifyContent:'center'},
timeConfirmText:{fontSize:14,color:'#fff',fontFamily:'LatoBold'},
timeSelect:{minHeight:47,borderWidth:1,borderColor:colors.fieldBorder,backgroundColor:'#fff',borderRadius:13,paddingLeft:13,paddingRight:5,flexDirection:'row',alignItems:'center'},
timeValueTouch:{flex:1,minHeight:47,justifyContent:'center'},
timeSelectText:{fontSize:16,color:colors.textHeading,fontFamily:'LatoRegular'},
clockButton:{width:40,height:40,alignItems:'center',justifyContent:'center'},
clockIcon:{width:18,height:18,borderRadius:9,borderWidth:1.5,borderColor:'#738781',alignItems:'center',justifyContent:'center',position:'relative'},
clockHandVertical:{position:'absolute',width:1.4,height:5,backgroundColor:'#738781',top:2.5},
clockHandHorizontal:{position:'absolute',width:4.5,height:1.4,backgroundColor:'#738781',left:7.8,top:7},
profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
profileName:{fontSize:14,lineHeight:20,color:'#34584A',fontFamily:'LatoBold'},
profileSubtitle:{fontSize:12,lineHeight:17,color:colors.textMuted,fontFamily:'LatoRegular'},
profileSwitch:{width:'100%',minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:5},
profileOption:{minHeight:48,justifyContent:'center',paddingVertical:12,borderBottomWidth:1,borderBottomColor:colors.borderDivider},
contextStrip:{minHeight:44,marginHorizontal:19,marginBottom:4,justifyContent:'center'},
contextText:{fontSize:12,lineHeight:18,color:colors.textMuted,fontFamily:'LatoRegular'},
sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},
historyIcon:{width:40,height:40,borderRadius:14,backgroundColor:colors.surfaceMint,alignItems:'center',justifyContent:'center'},
plusMark:{width:20,height:20,alignItems:'center',justifyContent:'center'},
plusHorizontal:{position:'absolute',width:16,height:2,borderRadius:2,backgroundColor:colors.iconBrand},
plusVertical:{position:'absolute',width:2,height:16,borderRadius:2,backgroundColor:colors.iconBrand},
historyAction:{backgroundColor:'transparent',borderRadius:0,borderWidth:0,paddingHorizontal:0,paddingVertical:13,marginTop:0,marginBottom:0,flexDirection:'row',alignItems:'center',gap:12},
background:{flex:1},
safe:{flex:1,backgroundColor:'transparent'},
backButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},
help:{position:'absolute',right:105,top:11,width:44,height:44,alignItems:'center',justifyContent:'center'},
helpText:{width:18,height:18,borderWidth:1.5,borderColor:green,borderRadius:9,textAlign:'center',textAlignVertical:'center',color:green,fontFamily:'LatoBold',fontSize:12,lineHeight:15},
head:{flex:1,fontSize:18,lineHeight:23,fontFamily:'LatoBold',color:colors.textHeading},
content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},
hero:{padding:0,marginBottom:0,flexDirection:'row',alignItems:'center',gap:12},
mascot:{width:74,height:78},
heroCopy:{flex:1,minWidth:0},
heroTitle:{fontSize:18,lineHeight:25,fontFamily:'LatoBold',color:colors.textHeading,marginBottom:4},
heroCaption:{fontSize:16,lineHeight:25,color:colors.textMuted,fontFamily:'LatoRegular'},
muted:{fontSize:14,lineHeight:22,color:colors.textMuted,fontFamily:'LatoRegular',marginTop:5},
gradientAction:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10,marginBottom:0,overflow:'hidden'},
gradientImage:{borderRadius:15},
gradientActionText:{color:'#254F3C',fontSize:16,lineHeight:23,fontFamily:'LatoBold'},
primary:{minHeight:48,backgroundColor:colors.brand,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10,marginBottom:0},
primaryText:{color:'#fff',fontSize:16,lineHeight:23,fontFamily:'LatoBold'},
section:{fontSize:16,color:colors.textSection,fontFamily:'LatoBold',marginTop:0,marginBottom:0},
cardTitle:{fontSize:18,lineHeight:25,fontFamily:'LatoBold',color:colors.textHeading},
rowTitle:{fontSize:16,lineHeight:24,fontFamily:'LatoBold',color:colors.textHeading},
rowSubtitle:{fontSize:14,lineHeight:22,color:colors.textMuted,fontFamily:'LatoRegular',marginTop:4},
time:{fontSize:14,color:colors.textMuted},
value:{fontSize:22,color:colors.brand,fontFamily:'LatoBold',marginTop:8},
fieldLabel:{fontSize:14,lineHeight:21,color:'#39594B',fontFamily:'LatoRegular',marginTop:14,marginBottom:7},
selectBox:{minHeight:47,borderWidth:1,borderColor:colors.fieldBorder,backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
selectText:{fontSize:16,color:colors.textHeading,fontFamily:'LatoRegular'},
selectCaret:{fontSize:18,color:colors.textMuted},
selectOptions:{borderWidth:1,borderColor:colors.fieldBorder,backgroundColor:'#fff',borderRadius:13,marginTop:6,overflow:'hidden'},
selectOption:{minHeight:44,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:colors.borderDivider},
selectOptionSelected:{backgroundColor:'#E5F5EE'},
input:{height:47,borderWidth:1,borderColor:colors.fieldBorder,backgroundColor:'#fff',borderRadius:13,paddingHorizontal:13,fontSize:16,color:colors.textHeading,fontFamily:'LatoRegular'},
secondary:{minHeight:48,borderWidth:1,borderColor:colors.fieldBorder,backgroundColor:colors.surfaceSoft,borderRadius:15,justifyContent:'center',alignItems:'center',paddingHorizontal:14,marginTop:10,marginBottom:0},
secondaryText:{fontSize:16,lineHeight:23,color:'#285E4C',fontFamily:'LatoBold'},
ghostAction:{minHeight:40,alignItems:'center',justifyContent:'center',paddingHorizontal:9,paddingVertical:9},
ghostActionText:{fontSize:16,lineHeight:23,color:colors.brandDark,fontFamily:'LatoRegular'},
pillDot:{width:6,height:6,borderRadius:3,backgroundColor:'#126747'},
disclaimer:{fontSize:14,lineHeight:22,color:colors.textMuted,fontFamily:'LatoRegular',marginTop:9,marginBottom:9},
answerRow:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:colors.borderDivider},
answerQuestion:{flex:1,minWidth:0,fontSize:14,lineHeight:21,color:colors.textMuted,fontFamily:'LatoRegular'},
answerText:{flex:1.3,minWidth:0,fontSize:14,lineHeight:21,color:colors.textHeading,fontFamily:'LatoBold',textAlign:'right',marginTop:0},
recordBadge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,backgroundColor:colors.surfaceSuccess,borderRadius:20,paddingHorizontal:9,paddingVertical:5,marginTop:10,marginBottom:8},
recordBadgeText:{fontSize:12,lineHeight:18,color:'#126747',fontFamily:'LatoBold'},
chartGraph:{height:185,width:'100%',position:'relative',marginTop:14,marginBottom:14},
chartGridLine:{position:'absolute',left:20,right:15,height:1,backgroundColor:'#E6EEE8'},
chartDot:{position:'absolute',width:8,height:8,borderRadius:4,backgroundColor:'#FFFFFF',borderWidth:2},
chartLabel:{position:'absolute',fontSize:12,lineHeight:17,color:'#4D695B'},
chartNote:{fontSize:14,lineHeight:22,color:colors.textMuted,fontFamily:'LatoRegular',marginTop:9,marginBottom:9},
table:{marginTop:12,borderTopWidth:1,borderTopColor:'#E5ECE7'},
tableHeader:{flexDirection:'row',justifyContent:'space-between',paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#E5ECE7'},
tableHeaderText:{fontSize:14,color:colors.textMuted,fontFamily:'LatoBold'},
tableRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.borderDivider},
tableCell:{fontSize:14,color:colors.textPrimary,fontFamily:'LatoRegular'},
error:{color:'#9E281D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12}
});
