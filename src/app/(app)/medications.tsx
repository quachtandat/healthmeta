import { useCallback, useEffect, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import * as SecureStore from 'expo-secure-store';
import { ActivityIndicator, ImageBackground, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule, type Recurrence, type SaveScheduleInput } from '../../features/medications/medicationApi';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

const ink = '#334844'; const green = '#087B68';
const today = () => '2026-10-27';
const repeatLabel = (recurrence: Recurrence) => recurrence.type === 'DAILY' ? 'Hằng ngày' : recurrence.type === 'ONE_TIME' ? 'Một lần' : `Ngày trong tuần · ${(recurrence.days_of_week ?? []).slice().sort((a,b)=>a-b).map(day => ['CN','T2','T3','T4','T5','T6','T7'][day]).join(', ')}`;
const isValidDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

export default function MedicationsScreen() {
  const { profileId: requestedProfileId } = useLocalSearchParams<{ profileId?: string }>();
  const user = useAuthStore((state) => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  const profileId = (typeof requestedProfileId === 'string' && requestedProfileId) || (isCaregiver ? 'prototype-mai' : user?.userId ?? '');
  const subjectName = isCaregiver ? 'Mẹ · Ngọc Mai' : 'Của tôi';
  const [canViewSchedules, setCanViewSchedules] = useState(!isCaregiver);
  const [canManageSchedules, setCanManageSchedules] = useState(!isCaregiver);
  const [items, setItems] = useState<MedicationSchedule[]>([]);
  const [selected, setSelected] = useState<MedicationSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [stopTarget, setStopTarget] = useState<MedicationSchedule | null>(null);
  const [conflictLatest, setConflictLatest] = useState<MedicationSchedule | null>(null);
  const [conflictFromStop, setConflictFromStop] = useState(false);
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [time, setTime] = useState('08:00');
  const [repeat, setRepeat] = useState<Recurrence['type']>('DAILY');
  
  const load = useCallback(async () => {
    if (!profileId) return;
    setLoading(true); setError('');
    try {
      if (isCaregiver) {
        const rawInvite = await SecureStore.getItemAsync('HEALMATA_FAMILY_SHARED_INVITE');
        const invite = rawInvite ? JSON.parse(rawInvite) as { status?: string; scopes?: string[] } : null;
        const scopes = (invite?.scopes || []).map(scope => scope.toLocaleLowerCase());
        const hasScheduleScope = scopes.some(scope => scope.includes('lịch thuốc') || scope.includes('medication schedules'));
        const allowed = invite?.status === 'active' && hasScheduleScope;
        const canWriteSchedules = allowed && scopes.some(scope => scope.includes('nhập hộ') || scope.includes('on your behalf'));
        setCanViewSchedules(allowed);
        setCanManageSchedules(canWriteSchedules);
        if (!allowed) { setItems([]); setSelected(null); setError('Chủ hồ sơ chưa chia sẻ lịch thuốc với tài khoản này.'); return; }
      } else { setCanViewSchedules(true); setCanManageSchedules(true); }
      const result = await medicationApi.list(profileId);
      setItems(result.items);
    }
    catch (cause) { setError((cause as Error).message || 'Không tải được lịch thuốc.'); }
    finally { setLoading(false); }
  }, [profileId, isCaregiver]);
  useEffect(() => {
    // A profile switch must never carry a selected schedule or an unsaved draft
    // into another person's context.
    setItems([]);
    setSelected(null);
    setEditing(false);
    setReviewing(false);
    setStopTarget(null);
    setConflictLatest(null);
    setConflictFromStop(false);
    void load();
  }, [load]);

  const openSchedule = async (item: MedicationSchedule) => {
    setLoading(true); setError('');
    try { const latest = await medicationApi.detail(profileId, item.schedule_id); setSelected(latest); setEditing(false); }
    catch (cause) { setError((cause as Error).message || 'Không tải được chi tiết lịch.'); }
    finally { setLoading(false); }
  };

  const startCreate = () => {
    if (!canManageSchedules) return; setRepeatOpen(false); setSelected(null); setEditing(true); setReviewing(false); setName('Thuốc B'); setInstructions('Theo hướng dẫn đã có'); setTime('20:00'); setRepeat('DAILY'); setStartDate(today()); setEndDate(''); setDays([]); };
  const startEdit = (item: MedicationSchedule) => {
    if (!canManageSchedules) return; setRepeatOpen(false); setName(item.medication_name); setInstructions(item.instructions ?? ''); setTime(item.recurrence.local_times[0] ?? '08:00'); setRepeat(item.recurrence.type); setStartDate(item.recurrence.start_date); setEndDate(item.recurrence.end_date ?? ''); setDays(item.recurrence.days_of_week ?? []); setReviewing(false); setEditing(true); };
  const save = async () => {
    if (!canManageSchedules) return;
    if (!name.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('Nhập tên thuốc và giờ dùng theo định dạng HH:mm.'); return; }
    if (!isValidDate(startDate) || (endDate && (!isValidDate(endDate) || endDate < startDate))) { setError('Ngày bắt đầu hoặc ngày kết thúc không hợp lệ. Ngày kết thúc phải từ ngày bắt đầu trở đi.'); return; }
    if (repeat === 'WEEKDAYS' && days.length === 0) { setError('Chọn ít nhất một ngày trong tuần.'); return; }
    const recurrence: Recurrence = { type: repeat, local_times: [time], start_date: startDate, ...(endDate ? { end_date: endDate } : {}), ...(repeat === 'WEEKDAYS' ? { days_of_week: days.slice().sort() } : {}) };
    const input: SaveScheduleInput = { medication_name: name.trim(), instructions: instructions.trim(), recurrence, timezone: 'Asia/Ho_Chi_Minh' };
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = selected
        ? await medicationApi.update(profileId, selected.schedule_id, selected.version, input)
        : await medicationApi.create(profileId, input);
      const savedScheduleId = selected?.schedule_id ?? saved.schedule_id;
      const updatedSchedule = await medicationApi.detail(profileId, savedScheduleId);
      setSelected(updatedSchedule);
      setEditing(false); setReviewing(false); await load();
    } catch (cause) {
      const issue = cause as { code?: string; message?: string };
      if (issue.code === 'PENDING_SYNC') { setEditing(false); setSelected(null); setNotice(issue.message ?? 'Thao tác đã được lưu an toàn trên thiết bị và đang chờ đồng bộ.'); await load(); }
      else if (issue.code === 'VERSION_CONFLICT' && selected) {
        try {
          const latest = await medicationApi.detail(profileId, selected.schedule_id);
          setConflictLatest(latest);
          setConflictFromStop(false);
        } catch {
          setError('Lịch đã thay đổi nhưng hiện không thể tải bản mới. Hãy kiểm tra kết nối và quyền truy cập trước khi tiếp tục.');
        }
      }
      else setError(issue.message || 'Không thể lưu lịch thuốc.');
    } finally { setSaving(false); }
  };
  const stop = (item: MedicationSchedule) => setStopTarget(item);
  const handleBack = () => {
    if (editing && reviewing) { setReviewing(false); return; }
    if (editing) { setEditing(false); setReviewing(false); setRepeatOpen(false); setError(''); return; }
    if (selected) { setSelected(null); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/home' as Href);
  };
  const continueWithLatestVersion = () => {
    if (!conflictLatest) return;
    if (conflictLatest.status !== 'ACTIVE') { resolveStopConflict(); return; }
    setSelected(conflictLatest);
    setConflictLatest(null);
    setError('');
    // Keep the user's draft, but use the latest server version as the next expected_version.
  };
  const resolveStopConflict = () => {
    if (!conflictLatest) return;
    setSelected(conflictLatest);
    setConflictLatest(null);
    setConflictFromStop(false);
    setEditing(false);
    setReviewing(false);
    setError('');
  };
  const replaceDraftWithLatest = () => {
    if (!conflictLatest) return;
    const latest = conflictLatest;
    setSelected(latest);
    setName(latest.medication_name);
    setInstructions(latest.instructions ?? '');
    setTime(latest.recurrence.local_times[0] ?? '08:00');
    setRepeat(latest.recurrence.type);
    setStartDate(latest.recurrence.start_date);
    setEndDate(latest.recurrence.end_date ?? '');
    setDays(latest.recurrence.days_of_week ?? []);
    setReviewing(false);
    setConflictLatest(null);
    setConflictFromStop(false);
    setError('');
  };
  const confirmStop = async () => {
    if (!canManageSchedules) return;
    if (!stopTarget) return;
    const item = stopTarget;
    setSaving(true); setError('');
    try {
      await medicationApi.stop(profileId, item.schedule_id, item.version);
      const updated = await medicationApi.detail(profileId, item.schedule_id);
      setSelected(updated);
      setStopTarget(null);
      await load();
    } catch (cause) {
      const issue = cause as { code?: string; message?: string };
      setStopTarget(null);
      if (issue.code === 'VERSION_CONFLICT') {
        try {
          const latest = await medicationApi.detail(profileId, item.schedule_id);
          setConflictLatest(latest);
          setConflictFromStop(true);
        } catch {
          setError('Lịch đã thay đổi nhưng hiện không thể tải trạng thái mới. Hãy kiểm tra quyền truy cập trước khi tiếp tục.');
        }
      } else setError(issue.message || 'Không thể dừng lịch.');
    } finally { setSaving(false); }
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}><SafeAreaView style={styles.safe} edges={[]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={handleBack} style={styles.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: '180deg' }] }} /></Pressable>
      <Text numberOfLines={1} style={styles.title}>{editing ? selected ? 'Sửa lịch thuốc' : 'Tạo lịch thuốc' : selected ? 'Chi tiết lịch thuốc' : 'Thuốc của tôi'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Trợ giúp" onPress={() => router.push('/help' as Href)} style={styles.helpButton}><View style={styles.helpCircle}><Text style={styles.helpQuestion}>?</Text></View></Pressable>
      <LanguagePicker placement="home" />
    </View>
    <AppProfileStrip />
    {loading && !saving ? <ActivityIndicator style={{ marginTop: 18 }} color={green} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!canViewSchedules && !loading ? <View style={styles.card}><Text style={styles.emptyTitle}>Chưa được cấp quyền xem lịch thuốc</Text><Text style={styles.info}>Chủ hồ sơ chưa chia sẻ nhóm dữ liệu lịch thuốc với tài khoản này.</Text></View> : null}
      {error && canViewSchedules ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {notice ? <Pressable onPress={() => router.push('/personal' as Href)} style={styles.notice}><Text style={styles.noticeText}>{notice} · Xem đồng bộ</Text></Pressable> : null}
      {canViewSchedules && (editing ? reviewing ? <View style={styles.card}><Text style={styles.cardHeading}>Bạn đang tạo lịch cho {subjectName}</Text><Info label="Thuốc" value={name || selected?.medication_name || 'Thuốc B'} /><Info label="Hướng dẫn" value={instructions || selected?.instructions || 'Theo hướng dẫn bạn đã nhập'} /><Info label="Lặp" value={repeatLabel({ type: repeat, local_times: [time], start_date: startDate, ...(endDate ? { end_date: endDate } : {}), ...(repeat === 'WEEKDAYS' ? { days_of_week: days } : {}) })} /><Info label="Giờ" value={time || '20:00'} /><Info label="Múi giờ" value="Việt Nam · UTC+07" /><Info label="Áp dụng" value="Từ lần dùng tiếp theo" /><Text style={styles.formIntro}>Lịch sử ghi nhận đã có được giữ nguyên.</Text><Action label={saving ? 'Đang lưu…' : 'Xác nhận lưu lịch'} onPress={() => void save()} disabled={saving} /><Action label="Quay lại chỉnh sửa" variant="ghost" onPress={() => setReviewing(false)} /></View> : <View style={styles.card}>
        <Text style={styles.cardHeading}>{selected ? 'Điều chỉnh lịch đã có' : 'Thông tin thuốc'}</Text>
        <Text style={styles.formIntro}>Nhập thông tin bạn đang sử dụng. Lịch trong app giúp bạn theo dõi.</Text>
        <MedicationField label="Tên thuốc" value={name} onChangeText={setName} placeholder="Ví dụ: Thuốc A" />
        <MedicationField label="Hướng dẫn bạn muốn ghi lại" value={instructions} onChangeText={setInstructions} placeholder="Theo hướng dẫn đã có" multiline />
        <Text style={styles.label}>Kiểu lặp</Text><Pressable accessibilityRole="button" accessibilityState={{ expanded: repeatOpen }} onPress={() => setRepeatOpen(value => !value)} style={styles.selectBox}><Text style={styles.selectText}>{repeat === 'DAILY' ? 'Hằng ngày' : repeat === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text><LineIcon name="chevron" size={16} color="#526D63" style={{ transform: [{ rotate: '90deg' }] }} /></Pressable>{repeatOpen ? <View style={styles.selectOptions}>{(['DAILY', 'ONE_TIME', 'WEEKDAYS'] as const).map(value => <Pressable key={value} onPress={() => { setRepeat(value); setRepeatOpen(false); }} style={[styles.selectOption, repeat === value && styles.selectOptionSelected]}><Text style={styles.selectText}>{value === 'DAILY' ? 'Hằng ngày' : value === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></Pressable>)}</View> : null}
        {repeat === 'WEEKDAYS' ? <View style={styles.daysField}><Text style={styles.label}>Ngày trong tuần</Text><View style={styles.daysRow}>{[{ label: 'Thứ 2', value: 1 },{ label: 'Thứ 3', value: 2 },{ label: 'Thứ 4', value: 3 },{ label: 'Thứ 5', value: 4 },{ label: 'Thứ 6', value: 5 },{ label: 'Thứ 7', value: 6 },{ label: 'Chủ nhật', value: 0 }].map(({ label, value })=><Pressable key={value} onPress={()=>setDays(current=>current.includes(value)?current.filter(day=>day!==value):[...current,value])} style={[styles.dayChip,days.includes(value)&&styles.dayChipSelected]}><Text style={[styles.dayText,days.includes(value)&&styles.dayTextSelected]}>{label}</Text></Pressable>)}</View></View> : null}
        <MedicationField label="Giờ nhắc" value={time} onChangeText={setTime} kind="time" />
        <MedicationField label="Ngày bắt đầu" value={startDate} onChangeText={setStartDate} kind="date" />
        <MedicationField label="Ngày kết thúc (tùy chọn)" value={endDate} onChangeText={setEndDate} kind="date" />
        <Action label="Xem lại lịch" onPress={() => setReviewing(true)} disabled={saving} />
      </View> : selected ? <>
      <View style={styles.card}>
        <Text style={styles.detailName}>{selected.medication_name}</Text>
        <View style={styles.statusLine}><View style={[styles.badge, selected.status === 'STOPPED' && styles.badgeStopped]}><View style={[styles.badgeDot, selected.status === 'STOPPED' && styles.badgeDotStopped]} /><Text style={[styles.badgeText, selected.status === 'STOPPED' && styles.badgeTextStopped]}>{selected.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View></View>
        <Info label="Hướng dẫn" value={selected.instructions || 'Theo hướng dẫn đã có'} />
        <Info label="Giờ" value={selected.recurrence.local_times.join(', ')} />
        <Info label="Lặp" value={repeatLabel(selected.recurrence)} />
        <Info label="Bắt đầu" value={selected.recurrence.start_date} />
        <Info label="Phiên bản" value={'v' + selected.version} />
        {canManageSchedules && selected.status === 'ACTIVE' ? <><Action label="Sửa lịch" variant="secondary" onPress={() => startEdit(selected)} /><Action label="Dừng lịch trong app" variant="ghost" onPress={() => stop(selected)} /></> : null}
      </View>
      <Action label="Xem lần dùng hôm nay" variant="gradient" onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id, profileId } } as never)} />
      <Action label="Lịch sử ghi nhận của lịch đang xem" variant="secondary" onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id, profileId, view: 'history', from: 'medication-detail' } } as never)} />
    </> : <>
        {canManageSchedules ? <Pressable onPress={startCreate}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={styles.gradientImage} style={styles.gradientAction}><Text style={styles.gradientActionText}>+ Tạo lịch thuốc</Text></ImageBackground></Pressable> : null}
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Lịch đang quản lý</Text></View>
        {items.length === 0 && !loading && !error ? <View style={styles.card}><Text style={styles.emptyTitle}>Chưa có lịch thuốc</Text><Text style={styles.info}>Tạo lịch để theo dõi giờ dùng thuốc của bạn.</Text></View> : null}
        {items.map((item) => <Pressable key={item.schedule_id} onPress={() => void openSchedule(item)} style={styles.card}>
          <View style={styles.statusLine}><View style={[styles.badge, item.status === 'STOPPED' && styles.badgeStopped]}><View style={[styles.badgeDot, item.status === 'STOPPED' && styles.badgeDotStopped]} /><Text style={[styles.badgeText, item.status === 'STOPPED' && styles.badgeTextStopped]}>{item.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View></View>
          <View style={styles.scheduleRow}><View style={styles.medicineIcon}><LineIcon name="pill" size={20} color="#46AA93" /></View><View style={{ flex: 1 }}><Text style={styles.medName}>{item.medication_name}</Text><Text style={styles.info}>{item.recurrence.local_times.join(', ')} · {item.recurrence.type === 'DAILY' ? 'Hằng ngày' : item.recurrence.type === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></View><LineIcon name="chevron" size={16} color="#A1B1A7" /></View>
          {item.instructions ? <Text style={styles.info}>{item.instructions}</Text> : null}
        </Pressable>)}
        {items.length > 0 ? <Action label="Lịch sử ghi nhận của lịch đang xem" variant="secondary" onPress={() => {
          const historySchedule = items.find((item) => item.status === 'ACTIVE') ?? items[0];
          router.push({ pathname: '/medication-log', params: { scheduleId: historySchedule.schedule_id, profileId, view: 'history', from: 'medications' } } as never);
        }} /> : null}
        
      </>)}
    </ScrollView>
  <Modal transparent visible={!!conflictLatest} animationType="fade" onRequestClose={() => undefined}>
    <View style={styles.modalLayer}>
      <View style={styles.dialog}>
        <View style={styles.dialogGrip} />
        <Text style={styles.dialogTag}>HM-POP-11 · XUNG ĐỘT PHIÊN BẢN</Text>
        <Text style={styles.dialogTitle}>{conflictFromStop ? 'Lịch đã thay đổi trước khi dừng' : 'Lịch đã được thay đổi'}</Text>
        <Text style={styles.dialogNote}>{conflictFromStop ? 'Không có lệnh dừng nào được áp dụng. Hãy kiểm tra trạng thái mới nhất trước khi tiếp tục.' : 'Bản hiện tại trên hệ thống khác với bản bạn đang sửa. Không có thay đổi nào bị ghi đè.'}</Text>
        <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Phiên bản hiện tại</Text><Text style={styles.dialogValue}>v{conflictLatest?.version ?? '—'}</Text></View>
        <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Trạng thái</Text><Text style={styles.dialogValue}>{conflictLatest?.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View>
        {conflictFromStop || conflictLatest?.status !== 'ACTIVE' ? <Pressable onPress={resolveStopConflict} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>Tải trạng thái hiện tại</Text></Pressable> : <><View style={styles.dialogRow}><Text style={styles.dialogLabel}>Tên thuốc trên hệ thống</Text><Text style={styles.dialogValue}>{conflictLatest?.medication_name ?? '—'}</Text></View><View style={styles.dialogRow}><Text style={styles.dialogLabel}>Tên thuốc đang nhập</Text><Text style={styles.dialogValue}>{name || '—'}</Text></View><Pressable onPress={continueWithLatestVersion} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>Giữ nội dung đang nhập và dùng phiên bản mới</Text></Pressable><Pressable onPress={replaceDraftWithLatest} style={styles.dialogCancel}><Text style={styles.dialogCancelText}>Tải bản hiện tại, bỏ nội dung đang nhập</Text></Pressable></>}
      </View>
    </View>
  </Modal>
  <Modal transparent visible={!!stopTarget} animationType="fade" onRequestClose={() => setStopTarget(null)}>
    <View style={styles.modalLayer}>
      <Pressable style={styles.modalBackdrop} onPress={() => setStopTarget(null)} />
      <View style={styles.dialog}>
        <View style={styles.dialogGrip} />
        <Text style={styles.dialogTag}>XEM LẠI TRƯỚC KHI TIẾP TỤC</Text>
        <Text style={styles.dialogTitle}>Dừng lịch trong app?</Text>
        <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Thuốc</Text><Text style={styles.dialogValue}>{stopTarget?.medication_name || '—'}</Text></View>
        <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Hồ sơ</Text><Text style={styles.dialogValue}>{subjectName}</Text></View>
        <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Tác động</Text><Text style={styles.dialogValue}>Ngừng các lần dùng tương lai</Text></View>
        <Text style={styles.dialogNote}>Các ghi nhận trước đây vẫn được giữ. Đây là thao tác quản lý lịch trong app.</Text>
        <Pressable disabled={saving} onPress={() => void confirmStop()} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>{saving ? 'Đang xử lý…' : 'Xác nhận dừng'}</Text></Pressable>
        <Pressable disabled={saving} onPress={() => setStopTarget(null)} style={styles.dialogCancel}><Text style={styles.dialogCancelText}>Giữ lịch hiện tại</Text></Pressable>
      </View>
    </View>
  </Modal>
  </SafeAreaView></ImageBackground>;
}

function formatDateForDisplay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : value;
}
function parseDateInput(value: string) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  return match ? `${match[3]}-${match[1].padStart(2,'0')}-${match[2].padStart(2,'0')}` : value;
}
function formatTimeForDisplay(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2,'0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
}
function parseTimeInput(value: string) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value.trim());
  if (match) {
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM') hour += 12;
    return `${String(hour).padStart(2,'0')}:${match[2]}`;
  }
  return value;
}
function MedicationField({ label, value, onChangeText, placeholder, multiline, kind }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; kind?: 'date' | 'time' }) {
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [selectedHour, setSelectedHour] = useState('08');
  const [selectedMinute, setSelectedMinute] = useState('00');
  const [selectedPeriod, setSelectedPeriod] = useState<'SA' | 'CH'>('SA');

  useEffect(() => {
    if (kind !== 'time') return;
    const match = /^(\\d{2}):(\\d{2})$/.exec(value);
    if (!match) return;
    const hour24 = Number(match[1]);
    setSelectedHour(String(hour24 % 12 || 12).padStart(2, '0'));
    setSelectedMinute(match[2]);
    setSelectedPeriod(hour24 >= 12 ? 'CH' : 'SA');
  }, [kind, value]);

  const chooseTime = (hour: string, minute: string, period: 'SA' | 'CH') => {
    setSelectedHour(hour);
    setSelectedMinute(minute);
    setSelectedPeriod(period);
    let hour24 = Number(hour) % 12;
    if (period === 'CH') hour24 += 12;
    onChangeText(`${String(hour24).padStart(2, '0')}:${minute}`);
  };

  const displayValue = kind === 'date' ? formatDateForDisplay(value) : kind === 'time' ? formatTimeForDisplay(value) : value;
  const displayPlaceholder = placeholder ?? (kind === 'date' ? 'MM/DD/YYYY' : kind === 'time' ? '08:00 AM' : undefined);
  const hours = ['12', ...Array.from({ length: 11 }, (_, index) => String(index + 1).padStart(2, '0'))];
  const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

  return <View style={[styles.field, kind === 'time' && styles.timeField]}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>
      <TextInput
        value={displayValue}
        onChangeText={(next) => onChangeText(kind === 'date' ? parseDateInput(next) : kind === 'time' ? parseTimeInput(next) : next)}
        editable={kind !== 'time'}
        onPressIn={kind === 'time' ? () => setTimePickerOpen(true) : undefined}
        placeholder={displayPlaceholder}
        placeholderTextColor="#93A49B"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.textArea, kind && styles.inputWithIcon]}
      />
      {kind === 'time' ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Mở bộ chọn giờ" accessibilityState={{ expanded: timePickerOpen }} onPress={() => setTimePickerOpen(open => !open)} style={styles.fieldIconButton}>
          <ClockGlyph />
        </Pressable>
      ) : kind === 'date' ? <CalendarGlyph /> : null}
      {kind === 'time' && timePickerOpen ? (
        <View style={styles.timePicker}>
          <View style={styles.timePickerHeader}>
            <Text style={styles.timePickerTitle}>Chọn giờ</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng bộ chọn giờ" onPress={() => setTimePickerOpen(false)} hitSlop={8}>
              <Text style={styles.timePickerClose}>×</Text>
            </Pressable>
          </View>
          <View style={styles.timePickerColumns}>
            <ScrollView style={styles.timePickerColumn} contentOffset={{ x: 0, y: Math.max(0, (Number(selectedHour) === 12 ? 0 : Number(selectedHour)) * 34 - 34) }} snapToInterval={34} decelerationRate="fast" showsVerticalScrollIndicator={false}>
              {hours.map(hour => <Pressable key={hour} onPress={() => chooseTime(hour, selectedMinute, selectedPeriod)} style={[styles.timePickerOption, selectedHour === hour && styles.timePickerOptionSelected]}><Text style={[styles.timePickerOptionText, selectedHour === hour && styles.timePickerOptionTextSelected]}>{hour}</Text></Pressable>)}
            </ScrollView>
            <ScrollView style={styles.timePickerColumn} contentOffset={{ x: 0, y: Math.max(0, Number(selectedMinute) * 34 - 34) }} snapToInterval={34} decelerationRate="fast" showsVerticalScrollIndicator={false}>
              {minutes.map(minute => <Pressable key={minute} onPress={() => chooseTime(selectedHour, minute, selectedPeriod)} style={[styles.timePickerOption, selectedMinute === minute && styles.timePickerOptionSelected]}><Text style={[styles.timePickerOptionText, selectedMinute === minute && styles.timePickerOptionTextSelected]}>{minute}</Text></Pressable>)}
            </ScrollView>
            <ScrollView style={styles.timePickerPeriodColumn} contentOffset={{ x: 0, y: selectedPeriod === 'CH' ? 34 : 0 }} snapToInterval={34} decelerationRate="fast" showsVerticalScrollIndicator={false}>
              {(['SA', 'CH'] as const).map(period => <Pressable key={period} onPress={() => chooseTime(selectedHour, selectedMinute, period)} style={[styles.timePickerOption, selectedPeriod === period && styles.timePickerOptionSelected]}><Text style={[styles.timePickerOptionText, selectedPeriod === period && styles.timePickerOptionTextSelected]}>{period}</Text></Pressable>)}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </View>
  </View>;
}
function ClockGlyph() {
  return <View pointerEvents="none" style={styles.fieldIcon}><View style={styles.clockFace}><View style={styles.clockHour} /><View style={styles.clockMinute} /></View></View>;
}
function CalendarGlyph() {
  return <View pointerEvents="none" style={styles.fieldIcon}><View style={styles.calendarFace}><View style={styles.calendarTop} /><View style={styles.calendarRingLeft} /><View style={styles.calendarRingRight} /></View></View>;
}
function Action({ label, onPress, variant = 'primary', disabled }: { label: string; onPress: () => void; variant?: 'primary' | 'gradient' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean }) {
  if (variant === 'gradient') return <Pressable disabled={disabled} onPress={onPress} style={[styles.gradientActionButton, disabled && styles.disabledAction]}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={styles.gradientImage} style={styles.gradientActionImage}><Text style={styles.gradientButtonText}>{label}</Text></ImageBackground></Pressable>;
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.action, variant === 'secondary' && styles.actionSecondary, variant === 'ghost' && styles.actionGhost, variant === 'danger' && styles.actionDanger, disabled && styles.disabledAction]}><Text style={[styles.actionText, variant === 'secondary' && styles.actionTextSecondary, variant === 'ghost' && styles.actionTextGhost]}>{label}</Text></Pressable>;
}
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

const styles = StyleSheet.create({
 background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},gradientAction:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:0,marginBottom:10,overflow:'hidden'},gradientImage:{borderRadius:15},gradientActionText:{color:'#254F3C',fontFamily:'LatoBold',fontSize:16,lineHeight:23},header:{height:66,flexDirection:'row',alignItems:'center',paddingHorizontal:19,gap:7},backButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},title:{flex:1,marginRight:130,textAlign:'left',fontSize:21,lineHeight:28,fontFamily:'LatoBold',color:'#29483E',minWidth:0},helpButton:{position:'absolute',right:105,top:11,width:44,height:44,alignItems:'center',justifyContent:'center'},helpCircle:{width:18,height:18,borderWidth:1.5,borderColor:green,borderRadius:9,alignItems:'center',justifyContent:'center'},helpQuestion:{fontSize:12,lineHeight:15,color:green,fontFamily:'LatoBold'},
 profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},profileName:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular'},profileCaption:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular',marginTop:0,display:'none'},profileChevron:{fontSize:22,color:green},
 content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},textArea:{minHeight:88,paddingTop:12},selectBox:{minHeight:47,borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#FFFFFF',marginTop:6},selectText:{fontSize:16,color:'#334844',fontFamily:'LatoRegular'},selectOptions:{borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,backgroundColor:'#FFFFFF',marginTop:6,overflow:'hidden'},selectOption:{minHeight:44,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionSelected:{backgroundColor:'#E4F1E8'},card:{backgroundColor:'#FFFFFF',borderRadius:23,borderWidth:1,borderColor:'#EDF1ED',padding:18,marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,elevation:1},cardHeading:{fontSize:18,lineHeight:25,color:'#29483E',fontFamily:'LatoBold',marginBottom:13},formIntro:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginBottom:8},sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},sectionTitle:{fontSize:17,lineHeight:24,color:'#385748',fontFamily:'LatoBold'},sectionLink:{fontSize:12,color:'#167C70',fontFamily:'LatoBold'},statusLine:{flexDirection:'row',justifyContent:'flex-start',marginBottom:7},scheduleRow:{flexDirection:'row',alignItems:'center',gap:11},medicineIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},medicineIconText:{fontSize:20,color:'#46AA93'},medName:{fontSize:16,lineHeight:24,color:'#29483E',fontFamily:'LatoBold',flex:1},detailName:{fontSize:18,lineHeight:25,color:'#29483E',fontFamily:'LatoBold',marginBottom:13},info:{fontSize:14,lineHeight:22,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},badge:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#E4F1E8',borderRadius:20,overflow:'hidden',paddingHorizontal:9,paddingVertical:5},badgeStopped:{backgroundColor:'#EDF1F0'},badgeDot:{width:6,height:6,borderRadius:3,backgroundColor:'#126747'},badgeDotStopped:{backgroundColor:'#4D675A'},badgeText:{color:'#126747',fontFamily:'LatoBold',fontSize:12,lineHeight:18},badgeTextStopped:{color:'#4D675A'},chevron:{fontSize:25,color:'#A1B1A7'},segment:{flexDirection:'row',backgroundColor:'#EAF2ED',padding:4,borderRadius:13,gap:4,marginVertical:8},segmentItem:{flex:1,padding:10,alignItems:'center',borderRadius:10},segmentSelected:{backgroundColor:'#FFFFFF'},segmentText:{fontSize:12,color:'#61766C',fontFamily:'LatoRegular'},segmentTextSelected:{color:green,fontFamily:'LatoBold'},field:{marginBottom:16},timeField:{zIndex:30,elevation:30},inputWrap:{position:'relative'},fieldIconButton:{position:'absolute',right:7,top:6,width:34,height:34,alignItems:'center',justifyContent:'center',zIndex:5},timePicker:{position:'absolute',right:0,bottom:54,width:258,height:164,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DCE8E0',borderRadius:13,paddingHorizontal:9,paddingTop:7,paddingBottom:7,zIndex:60,elevation:18,shadowColor:'#183C35',shadowOpacity:0.16,shadowRadius:14,shadowOffset:{width:0,height:5}},timePickerHeader:{height:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:5},timePickerTitle:{fontSize:12,lineHeight:17,color:'#526D63',fontFamily:'LatoBold'},timePickerClose:{fontSize:21,lineHeight:22,color:'#526D63',paddingHorizontal:4},timePickerColumns:{flex:1,flexDirection:'row',gap:5},timePickerColumn:{flex:1},timePickerPeriodColumn:{width:52},timePickerOption:{height:34,minHeight:34,alignItems:'center',justifyContent:'center',borderRadius:7},timePickerOptionSelected:{backgroundColor:'#DCEBFF'},timePickerOptionText:{fontSize:15,lineHeight:20,color:'#334844',fontFamily:'LatoRegular'},timePickerOptionTextSelected:{color:'#2463D3',fontFamily:'LatoBold'},inputWithIcon:{paddingRight:42},fieldIcon:{position:'absolute',right:13,top:14,width:18,height:18,alignItems:'center',justifyContent:'center'},clockFace:{width:18,height:18,borderWidth:1.4,borderColor:ink,borderRadius:9},clockHour:{position:'absolute',left:7.5,top:3,width:1.3,height:5,backgroundColor:ink},clockMinute:{position:'absolute',left:8,top:8,width:5,height:1.3,backgroundColor:ink,transform:[{rotate:'25deg'}]},calendarFace:{width:17,height:16,borderWidth:1.3,borderColor:ink,borderRadius:3},calendarTop:{position:'absolute',top:4,left:0,right:0,height:1,borderTopWidth:1,borderColor:ink},calendarRingLeft:{position:'absolute',top:-3,left:4,width:1.3,height:5,backgroundColor:ink},calendarRingRight:{position:'absolute',top:-3,right:4,width:1.3,height:5,backgroundColor:ink},daysField:{marginTop:8,marginBottom:10},daysRow:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:8},dayChip:{width:'23%',minHeight:44,borderWidth:1,borderColor:'#CBDed1',borderRadius:8,alignItems:'center',justifyContent:'center',paddingHorizontal:4},dayChipSelected:{backgroundColor:'#DEF1E3',borderColor:'#087B68'},dayText:{fontSize:13,lineHeight:18,color:'#39594B',fontFamily:'LatoRegular',textAlign:'center'},dayTextSelected:{color:'#087B68',fontFamily:'LatoBold'},label:{fontSize:14,color:'#39594B',fontFamily:'LatoRegular',marginBottom:7},input:{minHeight:47,borderWidth:1,borderColor:'#DFE9E2',borderRadius:13,backgroundColor:'#FFFFFF',paddingHorizontal:12,color:'#334844',fontFamily:'LatoRegular',fontSize:16},action:{width:'100%',minHeight:48,backgroundColor:'#087B68',borderWidth:1,borderColor:'transparent',borderRadius:15,justifyContent:'center',alignItems:'center',paddingHorizontal:14,paddingVertical:12,marginTop:10},actionSecondary:{backgroundColor:'#EDF5EF',borderColor:'#DFE9E3'},actionGhost:{backgroundColor:'transparent',borderColor:'transparent',minHeight:40,paddingVertical:9},actionDanger:{backgroundColor:'#B34232'},actionText:{color:'#FFFFFF',fontFamily:'LatoBold',fontSize:16,lineHeight:23,textAlign:'center'},actionTextSecondary:{color:'#285E4C'},actionTextGhost:{color:'#096957',fontFamily:'LatoRegular',fontWeight:'400'},disabledAction:{opacity:0.48},gradientActionButton:{width:'100%',minHeight:48,borderRadius:15,overflow:'hidden',marginTop:10},gradientActionImage:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,paddingVertical:12},gradientButtonText:{color:'#254F3C',fontFamily:'LatoBold',fontSize:16,lineHeight:23,textAlign:'center'},infoRow:{flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF',alignItems:'flex-start'},infoLabel:{flex:1,minWidth:0,color:'#526D63',fontFamily:'LatoRegular',fontSize:14,lineHeight:21},infoValue:{flex:1.3,maxWidth:'62%',color:'#29483E',fontFamily:'LatoRegular',fontSize:14,lineHeight:21,textAlign:'right'},emptyTitle:{fontSize:17,color:ink,fontFamily:'LatoBold'},error:{color:'#AE3434',backgroundColor:'#FFF0EE',padding:12,borderRadius:11,fontFamily:'LatoRegular',marginBottom:10},notice:{backgroundColor:'#E8F5EF',padding:13,borderRadius:12,marginBottom:10},noticeText:{color:green,fontFamily:'LatoRegular',lineHeight:20},modalLayer:{flex:1,justifyContent:'flex-end',backgroundColor:'#183C355C'},modalBackdrop:{...StyleSheet.absoluteFillObject},dialog:{backgroundColor:'#FFFFFF',borderTopLeftRadius:26,borderTopRightRadius:26,paddingHorizontal:20,paddingTop:22,paddingBottom:28,maxHeight:'82%'},dialogGrip:{width:40,height:4,borderRadius:3,backgroundColor:'#DFE8E1',alignSelf:'center',marginTop:-9,marginBottom:18},dialogTag:{fontSize:12,color:'#496B58',fontFamily:'LatoBold',letterSpacing:0.6,marginBottom:8},dialogTitle:{fontSize:21,lineHeight:29,color:ink,fontFamily:'LatoBold',marginBottom:10},dialogRow:{flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},dialogLabel:{flex:1,fontSize:14,color:'#526D63',fontFamily:'LatoRegular'},dialogValue:{flex:1.3,textAlign:'right',fontSize:14,color:ink,fontFamily:'LatoBold'},dialogNote:{fontSize:14,lineHeight:22,color:'#526D63',marginTop:13,marginBottom:5,fontFamily:'LatoRegular'},dialogConfirm:{minHeight:48,backgroundColor:'#B34232',borderRadius:15,alignItems:'center',justifyContent:'center',marginTop:10,paddingHorizontal:14,paddingVertical:12},dialogConfirmText:{fontSize:16,lineHeight:23,color:'#FFFFFF',fontFamily:'LatoBold',textAlign:'center'},dialogCancel:{minHeight:48,backgroundColor:'#EDF5EF',borderWidth:1,borderColor:'transparent',borderRadius:15,alignItems:'center',justifyContent:'center',marginTop:8,paddingHorizontal:14,paddingVertical:12},dialogCancelText:{fontSize:16,lineHeight:23,color:'#285E4C',fontFamily:'LatoBold',textAlign:'center'},tabBar:{height:68,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E5ECE7',paddingHorizontal:7,paddingTop:5},tabItem:{flex:1,minWidth:0,height:56,alignItems:'center',justifyContent:'center',gap:5},tabIcon:{fontSize:22,lineHeight:26,color:'#526B61'},tabLabel:{fontSize:9,lineHeight:12,color:'#8B9992',fontFamily:'LatoRegular'},tabActive:{color:'#20BFA5',fontFamily:'LatoBold'}
});
