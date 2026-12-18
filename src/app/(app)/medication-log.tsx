import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useMemo, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { formatDateDisplay } from '../../utils/dateFormat';
import { getCurrentTimeInVietnam } from '../../utils/vietnamDateTime';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineIcon } from '../../components/LineIcon';
import { useAuthStore } from '../../features/auth/stores/authStore';
import type { MedicationSchedule } from '../../features/medications/medicationApi';
import { ApiClientError } from '../../services/apiClient';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { getFamilyPermissions } from '../../features/family/services/familyPermissions';
import type { HistoryEvent, MedicationReceipt } from '../../features/medication-log/types/medicationLogTypes';
import { doseEventsApi, type DoseEvent, type DoseOccurrenceDetail } from '../../features/medication-log/doseEventsApi';
import { MedicationDoseDetailScreen } from '../../features/medication-log/screens/MedicationDoseDetailScreen';
import { MedicationHistoryScreen } from '../../features/medication-log/screens/MedicationHistoryScreen';
import { MedicationAmendmentScreen } from '../../features/medication-log/screens/MedicationAmendmentScreen';
import { MedicationReviewSheet } from '../../features/medication-log/components/MedicationReviewSheet';

type Stage = 'detail' | 'history' | 'amend' | 'empty' | 'denied';
const ink = colors.textHeading;
const green = colors.brand;
function toHistoryEvent(event: DoseEvent, timezone = 'Asia/Ho_Chi_Minh'): HistoryEvent {
  const timestamp = event.reported_taken_at || event.recorded_at;
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(timestamp));
  return { id: event.event_id, type: event.type === 'CONFIRM_TAKEN' ? 'confirmed' : 'amended', time,
    status: event.type === 'CONFIRM_TAKEN' || event.type === 'AMEND' ? 'taken' : 'not-taken',
    reason: event.note || event.type, createdAt: event.recorded_at, actor: event.actor_account_id };
}
function mapOccurrenceToSchedule(detail: DoseOccurrenceDetail): MedicationSchedule {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: detail.timezone || 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(detail.scheduled_at));
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: detail.timezone || 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(detail.scheduled_at));
  return { schedule_id: detail.schedule_id, profile_id: detail.profile_id, status: 'ACTIVE', version: detail.schedule_version,
    medication_name: detail.medication_name, instructions: detail.instructions || undefined,
    recurrence: { type: 'ONE_TIME', local_times: [time], start_date: date }, timezone: detail.timezone };
}
function getTodayInTimezone(timezone = 'Asia/Ho_Chi_Minh') {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}
function toReportedAt(date: string, time: string, timezone = 'Asia/Ho_Chi_Minh') {
  const probe = new Date(`${date}T${time}:00Z`);
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
    .formatToParts(probe).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT+07:00';
  const offset = zone === 'GMT' || zone === 'UTC' ? '+00:00' : zone.replace(/^GMT/, '');
  return `${date}T${time}:00${/^[-+]\d{2}:\d{2}$/.test(offset) ? offset : '+07:00'}`;
}

const displayTime = (value: string) => {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour) || !minute) return value;
  return `${String(hour % 12 || 12).padStart(2, '0')}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export default function MedicationLogScreen() {
  const { scheduleId, occurrenceId, profileId: requestedProfileId, view: requestedView, from: requestedFrom } = useLocalSearchParams<{ scheduleId?: string; occurrenceId?: string; profileId?: string; view?: string; from?: string }>();
  const requestedScheduleId = typeof scheduleId === 'string' ? scheduleId : '';
  const requestedOccurrenceId = typeof occurrenceId === 'string' ? occurrenceId : '';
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
  const [doseDetail, setDoseDetail] = useState<DoseOccurrenceDetail | null>(null);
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
  const [canWritePermission, setCanWritePermission] = useState(!isCaregiver); const [canEditPermission, setCanEditPermission] = useState(!isCaregiver);
  const [reportedAt, setReportedAt] = useState(getCurrentTimeInVietnam());
  const [proposedTime, setProposedTime] = useState(getCurrentTimeInVietnam());
  const [proposedStatus, setProposedStatus] = useState<'taken' | 'not-taken'>('taken');
  const [reason, setReason] = useState(en ? 'Corrected an incorrectly entered time' : 'Sửa thời điểm nhập nhầm');

  const load = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    setError('');
    try {
      let readAllowed = true, writeAllowed = true, editAllowed = true, scheduleAllowed = true;
      if (isCaregiver) {
        const permissions = await getFamilyPermissions();
        readAllowed = permissions.medicationRecords.read;
        writeAllowed = permissions.medicationRecords.write;
        editAllowed = permissions.medicationRecords.edit;
        scheduleAllowed = permissions.medicationSchedules.read;
      }
      setCanRead(readAllowed); setCanWritePermission(writeAllowed); setCanEditPermission(editAllowed); setCanViewSchedule(scheduleAllowed);
      if (!readAllowed) { setSelected(null); setDoseDetail(null); setReceipts([]); setStage('denied'); return; }

      const today = await doseEventsApi.today(account);
      const occurrence = requestedOccurrenceId
        ? today.items.find((item) => item.occurrence_id === requestedOccurrenceId)
        : requestedScheduleId ? today.items.find((item) => item.schedule_id === requestedScheduleId) : today.items[0];
      if (!occurrence) {
        setSelected(null); setDoseDetail(null); setReceipts([]); setStage('empty');
        if (requestedOccurrenceId || requestedScheduleId) setError(en ? 'The selected medication dose could not be found in today’s schedule.' : 'Không tìm thấy lần dùng thuốc trong lịch hôm nay.');
        return;
      }
      const detail = await doseEventsApi.detail(account, occurrence.occurrence_id);
      setDoseDetail(detail);
      setSelected(mapOccurrenceToSchedule(detail));
      setReceipts([{ scheduleId: detail.schedule_id, date: today.date, events: [...detail.events].reverse().map((event) => toHistoryEvent(event, detail.timezone)) }]);
      setCanEdit(editAllowed && (detail.allowed_actions.includes('AMEND') || detail.allowed_actions.includes('UNCONFIRM')));
      setCanWrite(writeAllowed && detail.allowed_actions.includes('CONFIRM_TAKEN'));
      setStage(requestedView === 'history' ? 'history' : 'detail');
    } catch (cause) {
      setError((cause as Error).message || (en ? 'Could not load medication dose.' : 'Không tải được lần dùng thuốc.'));
    } finally { setLoading(false); }
  }, [account, en, isCaregiver, requestedOccurrenceId, requestedScheduleId, requestedView]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const receipt = useMemo(
    () => receipts.find((item) => item.scheduleId === selected?.schedule_id && item.date === getTodayInTimezone(doseDetail?.timezone || 'Asia/Ho_Chi_Minh')),
    [receipts, selected],
  );
  const events = receipt?.events ?? [];
  const latest: HistoryEvent | undefined = events[events.length - 1];

  const refreshDoseDetail = async () => {
    if (!doseDetail) return;
    const detail = await doseEventsApi.detail(account, doseDetail.occurrence_id);
    setDoseDetail(detail); setSelected(mapOccurrenceToSchedule(detail));
    setReceipts([{ scheduleId: detail.schedule_id, date: getTodayInTimezone(detail.timezone), events: [...detail.events].reverse().map((event) => toHistoryEvent(event, doseDetail?.timezone || 'Asia/Ho_Chi_Minh')) }]);
    setCanWrite(canWritePermission && detail.allowed_actions.includes('CONFIRM_TAKEN'));
    setCanEdit(canEditPermission && (detail.allowed_actions.includes('AMEND') || detail.allowed_actions.includes('UNCONFIRM')));
  };
  const handleDoseError = async (cause: unknown, fallback: string) => {
    if (cause instanceof ApiClientError && cause.code === 'VERSION_CONFLICT') {
      await refreshDoseDetail().catch(() => undefined);
      setError(en ? 'This dose was updated elsewhere. The latest data has been reloaded.' : 'Lần dùng thuốc đã được cập nhật ở nơi khác. Dữ liệu mới nhất đã được tải lại.');
      return;
    }
    setError(cause instanceof Error ? cause.message : fallback);
  };
  const resolveOperationIfNeeded = async (operationId: string, status: string) => {
    if (status === 'PENDING') {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const operation = await doseEventsApi.operation(operationId);
        if (operation.operation_status === 'SUCCEEDED') return;
        if (operation.operation_status === 'FAILED') throw new Error('Backend could not complete the medication operation.');
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      throw new Error(en ? 'The medication operation is still processing. Refresh the dose details shortly.' : 'Thao tác thuốc vẫn đang xử lý. Vui lòng tải lại chi tiết sau ít phút.');
    }
  };
  const saveConfirmation = async () => {
    if (!doseDetail || !canWrite) return;
    setBusy(true); setError('');
    try {
      const result = await doseEventsApi.record(account, doseDetail.occurrence_id, {
        type: 'CONFIRM_TAKEN', expected_version: doseDetail.version,
        reported_taken_at: toReportedAt(getTodayInTimezone(doseDetail.timezone), reportedAt, doseDetail.timezone),
      });
      await resolveOperationIfNeeded(result.operation_id, result.operation_status);
      await refreshDoseDetail(); setShowConfirm(false); setStage('detail');
    } catch (cause) { await handleDoseError(cause, en ? 'Could not record this dose.' : 'Không thể ghi nhận lần dùng thuốc.'); }
    finally { setBusy(false); }
  };
  const saveSkip = async () => {
    if (!doseDetail || !doseDetail.allowed_actions.includes('SKIP')) return;
    setBusy(true); setError('');
    try {
      const result = await doseEventsApi.record(account, doseDetail.occurrence_id, { type: 'SKIP', expected_version: doseDetail.version, note: en ? 'Skipped by user' : 'Người dùng bỏ qua lần dùng này' });
      await resolveOperationIfNeeded(result.operation_id, result.operation_status); await refreshDoseDetail();
    } catch (cause) { await handleDoseError(cause, en ? 'Could not skip this dose.' : 'Không thể bỏ qua lần dùng thuốc.'); }
    finally { setBusy(false); }
  };
  const openHistory = async () => {
    if (!doseDetail) return;
    setBusy(true);
    try {
      const historyItems: DoseEvent[] = [];
      let cursor: string | undefined;
      let hasMore = true;
      for (let page = 0; page < 20 && hasMore; page += 1) {
        const history = await doseEventsApi.history(account, { cursor, limit: 100 });
        historyItems.push(...history.items);
        cursor = history.pagination.next_cursor ?? undefined;
        hasMore = history.pagination.has_more && Boolean(cursor);
      }
      const mapped = historyItems.filter((event) => event.occurrence_id === doseDetail.occurrence_id).reverse().map((event) => toHistoryEvent(event, doseDetail.timezone));
      setReceipts([{ scheduleId: doseDetail.schedule_id, date: getTodayInTimezone(doseDetail.timezone), events: mapped }]);
      setHistoryReturnTo('detail'); setDoseDetailReturnToHistory(false); setStage('history');
    } catch (cause) { setError((cause as Error).message || (en ? 'Could not load dose history.' : 'Không tải được lịch sử dùng thuốc.')); }
    finally { setBusy(false); }
  };
  const saveAmendment = async () => {
    if (!doseDetail?.current_event) return;
    setBusy(true); setError('');
    try {
      const type = proposedStatus === 'taken' ? 'AMEND' : 'UNCONFIRM';
      if (!doseDetail.allowed_actions.includes(type)) throw new Error(en ? 'This correction is not allowed for the current dose status.' : 'Không thể thực hiện hiệu chỉnh này với trạng thái lần dùng hiện tại.');
      const result = await doseEventsApi.record(account, doseDetail.occurrence_id, {
        type, expected_version: doseDetail.version, target_event_id: doseDetail.current_event.event_id,
        ...(type === 'AMEND' ? { reported_taken_at: toReportedAt(getTodayInTimezone(doseDetail.timezone), proposedTime, doseDetail.timezone) } : {}),
        note: reason.trim(),
      });
      await resolveOperationIfNeeded(result.operation_id, result.operation_status);
      await refreshDoseDetail(); setShowAmendReview(false); await openHistory();
    } catch (cause) { await handleDoseError(cause, en ? 'Could not amend this dose.' : 'Không thể hiệu chỉnh lần dùng thuốc.'); }
    finally { setBusy(false); }
  };

  const openConfirmation = () => {
    if (!canWrite) return;
    setReportedAt(getCurrentTimeInVietnam());
    setShowConfirm(true);
  };

  const openAmendment = () => {
    if (!canEdit) return;
    setProposedTime(latest?.time ?? reportedAt);
    setProposedStatus('taken');
    setReason(en ? 'Corrected an incorrectly entered time' : 'Sửa thời điểm nhập nhầm');
    setStage('amend');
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

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}><SafeAreaView style={styles.safe} edges={[]}>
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
        schedule={selected} latest={latest} en={en} actor={actor} profileName={profileName}
        canWrite={canWrite} canEdit={canEdit} canViewSchedule={canViewSchedule}
        saveState={en ? 'Received by system' : 'Đã được hệ thống nhận'}
        onConfirm={openConfirmation}
        onSkip={() => void saveSkip()}
        canSkip={Boolean(doseDetail?.allowed_actions.includes('SKIP'))}
        onHistory={() => { void openHistory(); }}
        onSchedule={() => router.push(`/medications?profileId=${account}`)}
      /> : null}
      {stage === 'history' && selected ? <MedicationHistoryScreen
        schedule={selected} events={events} en={en} date={formatDateDisplay(getTodayInTimezone(doseDetail?.timezone || 'Asia/Ho_Chi_Minh'))} canEdit={canEdit} onAmend={openAmendment} onDoseDetail={() => { setDoseDetailReturnToHistory(true); setStage('detail'); }}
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
  </SafeAreaView></ImageBackground>;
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
