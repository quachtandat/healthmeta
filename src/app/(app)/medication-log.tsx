import { useCallback, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineIcon } from '../../components/LineIcon';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule } from '../../features/medications/medicationApi';
import { useLanguage } from '../../i18n/LanguageProvider';
import type { HistoryEvent, MedicationReceipt } from '../../features/medication-log/types/medicationLogTypes';
import { MedicationDoseDetailScreen } from '../../features/medication-log/screens/MedicationDoseDetailScreen';
import { MedicationHistoryScreen } from '../../features/medication-log/screens/MedicationHistoryScreen';
import { MedicationAmendmentScreen } from '../../features/medication-log/screens/MedicationAmendmentScreen';
import { MedicationReviewSheet } from '../../features/medication-log/components/MedicationReviewSheet';

type Stage = 'detail' | 'history' | 'amend' | 'empty';
const ink = '#29483E';
const green = '#087B68';
const storageKey = (id: string) => `HEALMATA_MEDICATION_RECEIPTS_${id}`;
const dateKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const clockNow = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
const displayTime = (value: string) => {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour) || !minute) return value;
  return `${String(hour % 12 || 12).padStart(2, '0')}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export default function MedicationLogScreen() {
  const { scheduleId } = useLocalSearchParams<{ scheduleId?: string }>();
  const requestedScheduleId = typeof scheduleId === 'string' ? scheduleId : '';
  const { language, setLanguage } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore((x) => x.currentUser);
  const account = user?.userId ?? '';
  const actor = user?.fullName || user?.email || (en ? 'User' : 'Người dùng');

  const [selected, setSelected] = useState<MedicationSchedule | null>(null);
  const [receipts, setReceipts] = useState<MedicationReceipt[]>([]);
  const [stage, setStage] = useState<Stage>('detail');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showAmendReview, setShowAmendReview] = useState(false);
  const [reportedAt, setReportedAt] = useState(clockNow());
  const [proposedTime, setProposedTime] = useState(clockNow());
  const [proposedStatus, setProposedStatus] = useState<'taken' | 'not-taken'>('taken');
  const [reason, setReason] = useState(en ? 'Corrected an incorrectly entered time' : 'Sửa thời điểm nhập nhầm');

  const load = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    setError('');
    try {
      const [list, raw] = await Promise.all([
        medicationApi.list(account),
        SecureStore.getItemAsync(storageKey(account)),
      ]);
      const requestedSchedule = requestedScheduleId
        ? list.items.find((item) => item.schedule_id === requestedScheduleId) ?? null
        : null;
      const activeSchedule = requestedScheduleId ? requestedSchedule : (list.items.find((item) => item.status === 'ACTIVE') ?? null);
      setSelected(activeSchedule);
      setReceipts(raw ? JSON.parse(raw) as MedicationReceipt[] : []);
      setStage(activeSchedule ? 'detail' : 'empty');
      if (requestedScheduleId && !requestedSchedule) {
        setError(en ? 'The selected medication schedule could not be found.' : 'Không tìm thấy lịch thuốc được chọn.');
      }
    } catch (cause) {
      setError((cause as Error).message || (en ? 'Could not load medication schedules.' : 'Không tải được lịch thuốc.'));
    } finally {
      setLoading(false);
    }
  }, [account, en, requestedScheduleId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const receipt = useMemo(
    () => receipts.find((item) => item.scheduleId === selected?.schedule_id && item.date === dateKey()),
    [receipts, selected],
  );
  const events = receipt?.events ?? [];
  const latest: HistoryEvent | undefined = events[events.length - 1];

  const saveReceipts = async (next: MedicationReceipt[]) => {
    await SecureStore.setItemAsync(storageKey(account), JSON.stringify(next));
    setReceipts(next);
  };

  const saveConfirmation = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const current = receipts.find((item) => item.scheduleId === selected.schedule_id && item.date === dateKey())
        ?? { scheduleId: selected.schedule_id, date: dateKey(), events: [] };
      const event: HistoryEvent = {
        id: `evt-${Date.now()}`, type: 'confirmed', time: reportedAt, status: 'taken',
        createdAt: new Date().toISOString(), actor,
      };
      const next = [
        ...receipts.filter((item) => !(item.scheduleId === current.scheduleId && item.date === current.date)),
        { ...current, events: [...current.events, event] },
      ];
      await saveReceipts(next);
      setShowConfirm(false);
      setStage('detail');
    } catch {
      setError(en ? 'Could not save this entry on the device.' : 'Không lưu được ghi nhận trên thiết bị.');
    } finally {
      setBusy(false);
    }
  };

  const openConfirmation = () => {
    setReportedAt(clockNow());
    setShowConfirm(true);
  };

  const openAmendment = () => {
    setProposedTime(latest?.time ?? reportedAt);
    setProposedStatus('taken');
    setReason(en ? 'Corrected an incorrectly entered time' : 'Sửa thời điểm nhập nhầm');
    setStage('amend');
  };

  const saveAmendment = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const current = receipts.find((item) => item.scheduleId === selected.schedule_id && item.date === dateKey())
        ?? { scheduleId: selected.schedule_id, date: dateKey(), events: [] };
      const event: HistoryEvent = {
        id: `evt-${Date.now()}`, type: 'amended', time: proposedTime, status: proposedStatus,
        reason: reason.trim(), createdAt: new Date().toISOString(), actor,
      };
      const next = [
        ...receipts.filter((item) => !(item.scheduleId === current.scheduleId && item.date === current.date)),
        { ...current, events: [...current.events, event] },
      ];
      await saveReceipts(next);
      setShowAmendReview(false);
      setStage('history');
    } catch {
      setError(en ? 'Could not save the correction.' : 'Không lưu được hiệu chỉnh.');
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (showConfirm) { setShowConfirm(false); return; }
    if (showAmendReview) { setShowAmendReview(false); return; }
    if (stage === 'amend') setStage('history');
    else if (stage === 'history') setStage('detail');
    else router.back();
  };

  const title = stage === 'history'
    ? (en ? 'Medication history' : 'Lịch sử dùng thuốc')
    : stage === 'amend'
      ? (en ? 'Edit dose' : 'Hiệu chỉnh lần dùng')
      : stage === 'empty'
        ? (en ? 'Medication use' : 'Lần dùng thuốc')
        : (en ? 'Medication use' : 'Lần dùng thuốc');

  const beforeStatus = latest
    ? `${displayTime(latest.time)} · ${latest.status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Not confirmed' : 'Chưa xác nhận')}`
    : `${displayTime(reportedAt)} · ${en ? 'Not confirmed' : 'Chưa xác nhận'}`;

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}><SafeAreaView style={styles.safe} edges={['top']}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={back} style={styles.backButton}><Text style={styles.back}>‹</Text></Pressable>
      <Text numberOfLines={1} style={styles.title}>{title}</Text>
      <View style={styles.headerActions}>
        <Pressable accessibilityRole="button" onPress={() => Alert.alert(en ? 'HealMata help' : 'Trợ giúp HealMata', en ? 'Medication self-reports can be reviewed and amended.' : 'Bạn có thể xem lại và hiệu chỉnh bản tự báo thuốc.')} style={styles.help}><Text style={styles.helpText}>?</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => setLanguage(en ? 'vi' : 'en')} style={styles.language}><Text style={styles.languageText}>◎ {en ? 'EN' : 'VI'}⌄</Text></Pressable>
      </View>
    </View>
    <View style={styles.profileStrip}>
      <View><Text style={styles.profileName}>{user?.fullName || (en ? 'My profile' : 'Ngọc Mai')}</Text><Text style={styles.profileCaption}>{en ? `Switch profile · ${user?.fullName || 'My profile'}` : `Đổi hồ sơ · ${user?.fullName || 'Ngọc Mai'}`}</Text></View>
      <Text style={styles.profileChevron}>›</Text>
    </View>

    {loading ? <ActivityIndicator color={green} style={{ marginTop: 20 }} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {stage === 'detail' && selected ? <MedicationDoseDetailScreen
        schedule={selected} latest={latest} en={en} date={dateKey()} actor={actor}
        saveState={en ? 'On device · Pending sync' : 'Trên máy · Chờ đồng bộ'}
        onConfirm={openConfirmation}
        onHistory={() => setStage('history')}
        onSchedule={() => router.push('/medications')}
      /> : null}
      {stage === 'history' && selected ? <MedicationHistoryScreen
        schedule={selected} events={events} en={en} date={dateKey()} onAmend={openAmendment}
      /> : null}
      {stage === 'amend' ? <MedicationAmendmentScreen
        en={en} time={proposedTime} status={proposedStatus} reason={reason}
        onTimeChange={setProposedTime} onStatusChange={setProposedStatus} onReasonChange={setReason}
        onReview={() => setShowAmendReview(true)}
      /> : null}
      {stage === 'empty' ? <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>{en ? 'No active medication schedule' : 'Chưa có lịch thuốc đang dùng'}</Text>
        <Text style={styles.emptyText}>{en ? 'Create a medication schedule first, then return to record a dose.' : 'Hãy tạo lịch thuốc trước rồi quay lại để ghi nhận lần dùng.'}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/medications')} style={styles.emptyAction}><Text style={styles.emptyActionText}>{en ? 'Open medication schedules' : 'Mở lịch thuốc'}</Text></Pressable>
      </View> : null}
    </ScrollView>
    <View style={styles.tabBar}>
      {[
        { label: en ? 'Today' : 'Hôm nay', icon: 'home', route: '/home' },
        { label: en ? 'Medicine' : 'Thuốc', icon: 'pill', route: '/medications', active: true },
        { label: en ? 'Health' : 'Sức khỏe', icon: 'heart', route: '/health' },
        { label: en ? 'Family' : 'Gia đình', icon: 'family', route: '/family' },
        { label: en ? 'Profile' : 'Cá nhân', icon: 'user', route: '/personal' },
      ].map((item) => <Pressable key={item.route} accessibilityRole="button" onPress={() => router.push(item.route as never)} style={styles.tabItem}>
        <LineIcon name={item.icon as 'home' | 'pill' | 'heart' | 'family' | 'user'} size={21} color={item.active ? green : '#526B61'} />
        <Text style={[styles.tabLabel, item.active && styles.tabActive]}>{item.label}</Text>
      </Pressable>)}
    </View>

    <MedicationReviewSheet
      visible={showConfirm}
      eyebrow={en ? 'REVIEW BEFORE CONTINUING' : 'XEM LẠI TRƯỚC KHI TIẾP TỤC'}
      title={en ? 'Review medication entry' : 'Xem lại ghi nhận'}
      rows={[
        { label: en ? 'Profile' : 'Hồ sơ', value: en ? 'My profile' : 'Của tôi' },
        { label: en ? 'Medication' : 'Thuốc', value: selected?.medication_name ?? '—' },
        { label: en ? 'Scheduled time' : 'Giờ theo lịch', value: `${selected?.recurrence.local_times.join(', ') ?? '—'} ${en ? 'today' : 'hôm nay'}` },
        { label: en ? 'Self-reported at' : 'Thời điểm tự báo', value: displayTime(reportedAt) },
        { label: en ? 'Operator' : 'Người thao tác', value: actor },
      ]}
      note={en ? 'This is a self-report. Opening or dismissing a reminder does not create an entry.' : 'Đây là thông tin tự báo. Mở hoặc bỏ lời nhắc không tạo ghi nhận.'}
      confirmLabel={busy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Confirm entry' : 'Xác nhận ghi nhận')}
      backLabel={en ? 'Back' : 'Quay lại'} busy={busy}
      onConfirm={() => void saveConfirmation()} onBack={() => setShowConfirm(false)}
    />
    <MedicationReviewSheet
      visible={showAmendReview}
      eyebrow={en ? 'REVIEW BEFORE CONTINUING' : 'XEM LẠI TRƯỚC KHI TIẾP TỤC'}
      title={en ? 'Save amendment?' : 'Lưu hiệu chỉnh?'}
      rows={[
        { label: en ? 'Before' : 'Trước', value: beforeStatus },
        { label: en ? 'After' : 'Sau', value: `${displayTime(proposedTime)} · ${proposedStatus === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Not confirmed' : 'Chưa xác nhận')}` },
      ]}
      note={en ? 'Undoing a mistaken confirmation does not conclude that the dose was not taken.' : 'Bỏ xác nhận nhầm không kết luận rằng bạn chưa dùng thuốc.'}
      confirmLabel={busy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save amendment' : 'Lưu hiệu chỉnh')}
      backLabel={en ? 'Back' : 'Quay lại'} busy={busy}
      onConfirm={() => void saveAmendment()} onBack={() => setShowAmendReview(false)}
    />
  <View style={styles.homeArea}><View style={styles.homeIndicator} /></View></SafeAreaView></ImageBackground>;
}

const styles = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  homeArea: { height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFED' }, homeIndicator: { width: 126, height: 5, borderRadius: 6, backgroundColor: '#283F34' },
  header: { height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 10 },
  backButton: { width: 24, justifyContent: 'center' },
  back: { color: green, fontSize: 32, lineHeight: 36 },
  title: { color: ink, fontFamily: 'LatoBold', fontSize: 21, flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  help: { width: 27, height: 27, borderWidth: 1.5, borderColor: green, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  helpText: { color: green, fontFamily: 'LatoBold', fontSize: 15 },
  language: { minWidth: 70, height: 40, paddingHorizontal: 10, borderWidth: 1, borderColor: '#DCE9E0', borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  languageText: { color: green, fontFamily: 'LatoBold', fontSize: 12 },
  profileStrip: { minHeight: 23, marginHorizontal: 19, marginBottom: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profileName: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 16 },
  profileCaption: { display: 'none' },
  profileChevron: { color: '#34584A', fontSize: 26 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22, flexGrow: 1 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: '#E5EEE8', padding: 20, marginTop: 10 },
  emptyTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17 },
  emptyText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 8 },
  emptyAction: { minHeight: 48, backgroundColor: green, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  emptyActionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
  tabBar: { height: 68, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E5ECE7', paddingHorizontal: 7, paddingTop: 5 },
  tabItem: { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabIcon: { color: '#526B61', fontSize: 23, lineHeight: 26 },
  tabLabel: { color: '#526B61', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14 },
  tabActive: { color: green },
  error: { color: '#9E281D', backgroundColor: '#FBECE9', padding: 12, borderRadius: 12, fontFamily: 'LatoRegular', marginBottom: 10 },
});
