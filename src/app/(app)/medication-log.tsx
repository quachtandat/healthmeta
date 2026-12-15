import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useMemo, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { formatDateDisplay } from '../../utils/dateFormat';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineIcon } from '../../components/LineIcon';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, isMedicationMockModeActive, type MedicationSchedule } from '../../features/medications/medicationApi';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import type { HistoryEvent, MedicationReceipt } from '../../features/medication-log/types/medicationLogTypes';
import { MedicationDoseDetailScreen } from '../../features/medication-log/screens/MedicationDoseDetailScreen';
import { MedicationHistoryScreen } from '../../features/medication-log/screens/MedicationHistoryScreen';
import { MedicationAmendmentScreen } from '../../features/medication-log/screens/MedicationAmendmentScreen';
import { MedicationReviewSheet } from '../../features/medication-log/components/MedicationReviewSheet';

type Stage = 'detail' | 'history' | 'amend' | 'empty' | 'denied';
const ink = colors.textHeading;
const green = colors.brand;
const storageKey = (id: string) => `HEALMATA_MEDICATION_RECEIPTS_${id}`;
const dateKey = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
};
const clockNow = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${value('hour')}:${value('minute')}`;
};

const displayTime = (value: string) => {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour) || !minute) return value;
  return `${String(hour % 12 || 12).padStart(2, '0')}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export default function MedicationLogScreen() {
  const { scheduleId, profileId: requestedProfileId, view: requestedView, from: requestedFrom } = useLocalSearchParams<{ scheduleId?: string; profileId?: string; view?: string; from?: string }>();
  const requestedScheduleId = typeof scheduleId === 'string' ? scheduleId : '';
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore((x) => x.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.userId === 'prototype-minh';
  // Medication API and local dose receipts are scoped to a health profile, not a login account.
  const account = (typeof requestedProfileId === 'string' && requestedProfileId) || user?.profileId || '';
  const actor = user?.fullName || user?.email || (en ? 'User' : 'Người dùng');
  const profileName = isCaregiver ? (en ? 'Ngoc Mai' : 'Ngọc Mai') : (user?.fullName || (en ? 'My profile' : 'Của tôi'));

  const [selected, setSelected] = useState<MedicationSchedule | null>(null);
  const [receipts, setReceipts] = useState<MedicationReceipt[]>([]);
  const [stage, setStage] = useState<Stage>('detail');
  const [doseDetailReturnToHistory, setDoseDetailReturnToHistory] = useState(false);
  const [historyReturnTo, setHistoryReturnTo] = useState<'source' | 'detail'>(
    requestedFrom === 'medications' || requestedFrom === 'medication-detail' ? 'source' : 'detail',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showAmendReview, setShowAmendReview] = useState(false);
  const [canRead, setCanRead] = useState(!isCaregiver); const [canWrite, setCanWrite] = useState(!isCaregiver); const [canEdit, setCanEdit] = useState(!isCaregiver); const [canViewSchedule, setCanViewSchedule] = useState(!isCaregiver);
  const [reportedAt, setReportedAt] = useState(clockNow());
  const [proposedTime, setProposedTime] = useState(clockNow());
  const [proposedStatus, setProposedStatus] = useState<'taken' | 'not-taken'>('taken');
  const [reason, setReason] = useState(en ? 'Corrected an incorrectly entered time' : 'Sửa thời điểm nhập nhầm');

  const load = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    setError('');
    try {
      let readAllowed = true, writeAllowed = true, editAllowed = true, scheduleAllowed = true;
      if (isCaregiver) {
        const rawInvite = await SecureStore.getItemAsync('HEALMATA_FAMILY_SHARED_INVITE');
        const invite = rawInvite ? JSON.parse(rawInvite) as { status?: string; scopes?: string[] } : null;
        const scopes = (invite?.scopes || []).map(scope => scope.toLocaleLowerCase());
        const has = (...terms: string[]) => scopes.some(scope => terms.some(term => scope.includes(term)));
        readAllowed = invite?.status === 'active' && has('ghi nhận thuốc', 'medication records');
        writeAllowed = readAllowed && has('nhập hộ', 'on your behalf');
        editAllowed = readAllowed && has('hiệu chỉnh', 'amend');
        scheduleAllowed = invite?.status === 'active' && has('lịch thuốc', 'medication schedules');
      }
      setCanRead(readAllowed); setCanWrite(writeAllowed); setCanEdit(editAllowed); setCanViewSchedule(scheduleAllowed);
      if (!readAllowed) {
        setSelected(null); setReceipts([]); setStage('denied');
        return;
      }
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
      setStage(activeSchedule ? (requestedView === 'history' ? 'history' : 'detail') : 'empty');
      if (requestedScheduleId && !requestedSchedule) setError(en ? 'The selected medication schedule could not be found.' : 'Không tìm thấy lịch thuốc được chọn.');
    } catch (cause) {
      setError((cause as Error).message || (en ? 'Could not load medication schedules.' : 'Không tải được lịch thuốc.'));
    } finally {
      setLoading(false);
    }
  }, [account, en, isCaregiver, requestedScheduleId, requestedView]);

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
    if (!canWrite) { Alert.alert(en ? 'Permission required' : 'Chưa được cấp quyền', en ? 'You cannot enter a dose for this profile.' : 'Bạn chưa được cấp quyền ghi nhận thuốc hộ.'); return; }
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
    if (!canWrite) return;
    setReportedAt(clockNow());
    setShowConfirm(true);
  };

  const openAmendment = () => {
    if (!canEdit) return;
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
    else if (stage === 'history') {
      if (historyReturnTo === 'source') router.back();
      else setStage('detail');
    } else if (stage === 'detail' && doseDetailReturnToHistory) {
      setDoseDetailReturnToHistory(false);
      setStage('history');
    } else router.back();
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

  return <View style={styles.background}>
    <Image source={require('../../assets/background-mint.png')} resizeMode="stretch" style={StyleSheet.absoluteFillObject} pointerEvents="none" />
    <SafeAreaView style={styles.safe} edges={[]}>
    <AppScreenHeader variant="medicationLog">
      <Pressable accessibilityRole="button" onPress={back} style={styles.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: '180deg' }] }} /></Pressable>
      <Text numberOfLines={1} style={styles.title}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Help' : 'Trợ giúp'} onPress={() => router.push('/help' as never)} style={styles.helpButton}>
        <View style={styles.help}><Text style={styles.helpText}>?</Text></View>
      </Pressable>
      <LanguagePicker placement="home" />
    </AppScreenHeader>
    <AppProfileStrip />

    {loading ? <ActivityIndicator color={green} style={{ marginTop: 20 }} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {stage === 'detail' && selected ? <MedicationDoseDetailScreen
        schedule={selected} latest={latest} en={en} date={dateKey()} actor={actor} profileName={profileName}
        canWrite={canWrite} canEdit={canEdit} canViewSchedule={canViewSchedule}
        saveState={en ? 'Received by system' : 'Đã được hệ thống nhận'}
        onConfirm={openConfirmation}
        onHistory={() => { setHistoryReturnTo('detail'); setDoseDetailReturnToHistory(false); setStage('history'); }}
        onSchedule={() => router.push(`/medications?profileId=${account}`)}
      /> : null}
      {stage === 'history' && selected ? <MedicationHistoryScreen
        schedule={selected} events={events} en={en} date={formatDateDisplay(dateKey())} canEdit={canEdit} onAmend={openAmendment} onDoseDetail={() => { setDoseDetailReturnToHistory(true); setStage('detail'); }}
      /> : null}
      {stage === 'amend' ? <MedicationAmendmentScreen
        en={en} time={proposedTime} status={proposedStatus} reason={reason}
        onTimeChange={setProposedTime} onStatusChange={setProposedStatus} onReasonChange={setReason}
        onReview={() => setShowAmendReview(true)}
      /> : null}
      {stage === 'denied' ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>{en ? 'Access not granted' : 'Chưa được cấp quyền truy cập'}</Text><Text style={styles.emptyText}>{en ? 'The owner has not shared medication records with this account.' : 'Chủ hồ sơ chưa chia sẻ ghi nhận thuốc với tài khoản này.'}</Text></View> : null}
      {stage === 'empty' ? <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>{en ? 'No active medication schedule' : 'Chưa có lịch thuốc đang dùng'}</Text>
        <Text style={styles.emptyText}>{en ? 'Create a medication schedule first, then return to record a dose.' : 'Hãy tạo lịch thuốc trước rồi quay lại để ghi nhận lần dùng.'}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/medications')} style={styles.emptyAction}><Text style={styles.emptyActionText}>{en ? 'Open medication schedules' : 'Mở lịch thuốc'}</Text></Pressable>
      </View> : null}
    </ScrollView>

    <MedicationReviewSheet
      visible={showConfirm}
      eyebrow={en ? 'REVIEW BEFORE CONTINUING' : 'XEM LẠI TRƯỚC KHI TIẾP TỤC'}
      title={en ? 'Review medication entry' : 'Xem lại ghi nhận'}
      rows={[
        { label: en ? 'Profile' : 'Hồ sơ', value: profileName },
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
  </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
background: { flex: 1 },
safe: { flex: 1, backgroundColor: 'transparent' },
backButton: { width: 24, justifyContent: 'center' },
back: { color: green, fontSize: 32, lineHeight: 36 },
title: { color: ink, fontFamily: 'LatoBold', fontSize: 21, flex: 1 },
helpButton: { position: 'absolute', right: 105, top: 11, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
help: { width: 18, height: 18, borderWidth: 1.5, borderColor: green, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
helpText: { color: green, fontFamily: 'LatoBold', fontSize: 12, lineHeight: 15 },
language: { minWidth: 70, height: 40, paddingHorizontal: 10, borderWidth: 1, borderColor: '#DCE9E0', borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
languageText: { color: green, fontFamily: 'LatoBold', fontSize: 12 },
profileStrip: { minHeight: 23, marginHorizontal: 19, marginBottom: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
profileName: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 16 },
profileCaption: { display: 'none' },
profileChevron: { color: '#34584A', fontSize: 26 },
content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22, flexGrow: 1 },
emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: '#E5EEE8', padding: 20, marginTop: 10 },
emptyTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17 },
emptyText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 8 },
emptyAction: { minHeight: 48, backgroundColor: green, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
emptyActionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
tabBar: { height: 68, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E5ECE7', paddingHorizontal: 7, paddingTop: 5 },
tabItem: { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
tabIcon: { color: colors.textNavigation, fontSize: 23, lineHeight: 26 },
tabLabel: { color: colors.textNavigation, fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14 },
tabActive: { color: green },
error: { color: '#9E281D', backgroundColor: '#FBECE9', padding: 12, borderRadius: 12, fontFamily: 'LatoRegular', marginBottom: 10 }
});
