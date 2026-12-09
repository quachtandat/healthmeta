import { useCallback, useEffect, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import * as SecureStore from 'expo-secure-store';
import { ActivityIndicator, Alert, ImageBackground, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule, type Recurrence, type SaveScheduleInput } from '../../features/medications/medicationApi';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

const ink = '#334844'; const green = '#167C70';
const today = () => '2026-10-27';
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
  const subjectName = isCaregiver ? 'Ngọc Mai' : (user?.fullName || 'Ngọc Mai');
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
  const [discardOpen, setDiscardOpen] = useState(false);
  const [conflictLatest, setConflictLatest] = useState<MedicationSchedule | null>(null);
  const [conflictFromStop, setConflictFromStop] = useState(false);
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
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
    if (!canManageSchedules) return; setRepeatOpen(false); setName(item.medication_name); setInstructions(item.instructions ?? ''); setTime(item.recurrence.local_times[0] ?? '08:00'); setRepeat(item.recurrence.type); setStartDate(item.recurrence.start_date); setEndDate(item.recurrence.end_date ?? ''); setDays(item.recurrence.days_of_week ?? [1, 2, 3, 4, 5]); setReviewing(false); setEditing(true); };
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
    if (editing) { setDiscardOpen(true); return; }
    if (selected) { setSelected(null); return; }
    router.back();
  };
  const discardDraft = () => {
    setDiscardOpen(false);
    setEditing(false);
    setReviewing(false);
    setRepeatOpen(false);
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
    setDays(latest.recurrence.days_of_week ?? [1, 2, 3, 4, 5]);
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
    <View style={[styles.header, { paddingRight: 105 }]}>
      <Pressable accessibilityRole="button" onPress={handleBack} style={styles.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: "180deg" }] }} /></Pressable>
      <Text numberOfLines={1} style={styles.title}>{editing ? selected ? 'Sửa lịch thuốc' : 'Tạo lịch thuốc' : selected ? 'Chi tiết lịch thuốc' : (isCaregiver ? 'Thuốc của mẹ' : 'Thuốc của tôi')}</Text>
      <View style={[styles.headerActions, { marginRight: 78 }]}><Pressable onPress={() => Alert.alert('Trợ giúp HealMata', 'Bạn có thể tạo, điều chỉnh và dừng lịch thuốc trong ứng dụng.')} style={styles.help}><Text style={styles.helpText}>?</Text></Pressable></View>
      <LanguagePicker placement="home" />
    </View>
    <AppProfileStrip />
    {loading && !saving ? <ActivityIndicator style={{ marginTop: 18 }} color={green} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!canViewSchedules && !loading ? <View style={styles.card}><Text style={styles.emptyTitle}>Chưa được cấp quyền xem lịch thuốc</Text><Text style={styles.info}>Chủ hồ sơ chưa chia sẻ nhóm dữ liệu lịch thuốc với tài khoản này.</Text></View> : null}
      {error && canViewSchedules ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {notice ? <Pressable onPress={() => router.push('/personal' as Href)} style={styles.notice}><Text style={styles.noticeText}>{notice} · Xem đồng bộ</Text></Pressable> : null}
      {canViewSchedules && (editing ? reviewing ? <View style={styles.card}><Text style={styles.cardHeading}>Xem lại lịch thuốc</Text>{selected ? <><Text style={styles.formIntro}>Thông tin hiện tại · phiên bản v{selected.version}</Text><Info label="Thuốc" value={selected.medication_name} /><Info label="Hướng dẫn" value={selected.instructions || 'Theo hướng dẫn đã có'} /><Info label="Giờ" value={selected.recurrence.local_times.join(', ')} /><Info label="Lặp" value={selected.recurrence.type === 'DAILY' ? 'Hằng ngày' : selected.recurrence.type === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'} /><Info label="Bắt đầu" value={selected.recurrence.start_date} />{selected.recurrence.end_date ? <Info label="Ngày kết thúc" value={selected.recurrence.end_date} /> : null}{selected.recurrence.type === 'WEEKDAYS' ? <Info label="Ngày trong tuần" value={(selected.recurrence.days_of_week ?? []).slice().sort((a,b)=>a-b).map(day => ['CN','T2','T3','T4','T5','T6','T7'][day]).join(', ')} /> : null}<Text style={styles.formIntro}>Nội dung sau khi điều chỉnh</Text></> : null}<Info label="Thuốc" value={name} /><Info label="Hướng dẫn" value={instructions || 'Theo hướng dẫn đã có'} /><Info label="Lặp" value={repeat === 'DAILY' ? 'Hằng ngày' : repeat === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'} /><Info label="Giờ" value={time} /><Info label="Ngày bắt đầu" value={startDate} />{endDate ? <Info label="Ngày kết thúc" value={endDate} /> : null}{repeat === 'WEEKDAYS' ? <Info label="Ngày trong tuần" value={days.slice().sort((a,b)=>a-b).map(day => ['CN','T2','T3','T4','T5','T6','T7'][day]).join(', ')} /> : null}<Info label="Múi giờ" value="Việt Nam · UTC+07" /><Info label="Áp dụng" value="Từ lần dùng tiếp theo" /><Text style={styles.formIntro}>Lịch sử ghi nhận đã có được giữ nguyên.</Text><Action label={saving ? 'Đang lưu…' : 'Xác nhận lưu lịch'} onPress={() => void save()} disabled={saving} /><Action label="Quay lại chỉnh sửa" secondary onPress={() => setReviewing(false)} /></View> : <View style={styles.card}>
        <Text style={styles.cardHeading}>{selected ? 'Điều chỉnh lịch đã có' : 'Thông tin thuốc'}</Text>
        <Text style={styles.formIntro}>Nhập thông tin bạn đang sử dụng. Lịch trong app giúp bạn theo dõi.</Text>
        <MedicationField label="Tên thuốc" value={name} onChangeText={setName} placeholder="Ví dụ: Thuốc A" />
        <MedicationField label="Hướng dẫn bạn muốn ghi lại" value={instructions} onChangeText={setInstructions} placeholder="Theo hướng dẫn đã có" multiline />
        <Text style={styles.label}>Kiểu lặp</Text><Pressable accessibilityRole="button" accessibilityState={{ expanded: repeatOpen }} onPress={() => setRepeatOpen(value => !value)} style={styles.selectBox}><Text style={styles.selectText}>{repeat === 'DAILY' ? 'Hằng ngày' : repeat === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text><LineIcon name="chevron" size={16} color="#526D63" style={{ transform: [{ rotate: '90deg' }] }} /></Pressable>{repeatOpen ? <View style={styles.selectOptions}>{(['DAILY', 'ONE_TIME', 'WEEKDAYS'] as const).map(value => <Pressable key={value} onPress={() => { setRepeat(value); setRepeatOpen(false); }} style={[styles.selectOption, repeat === value && styles.selectOptionSelected]}><Text style={styles.selectText}>{value === 'DAILY' ? 'Hằng ngày' : value === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></Pressable>)}</View> : null}
        {repeat === 'WEEKDAYS' ? <View style={styles.daysField}><Text style={styles.label}>Ngày trong tuần</Text><View style={styles.daysRow}>{['CN','T2','T3','T4','T5','T6','T7'].map((label,index)=><Pressable key={label} onPress={()=>setDays(current=>current.includes(index)?current.filter(day=>day!==index):[...current,index])} style={[styles.dayChip,days.includes(index)&&styles.dayChipSelected]}><Text style={[styles.dayText,days.includes(index)&&styles.dayTextSelected]}>{label}</Text></Pressable>)}</View></View> : null}
        <MedicationField label="Giờ nhắc" value={time} onChangeText={setTime} placeholder="20:00" />
        <MedicationField label="Ngày bắt đầu" value={startDate} onChangeText={setStartDate} placeholder="2026-12-08" />
        <MedicationField label="Ngày kết thúc (tùy chọn)" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
        <Action label={selected ? 'Xem lại thay đổi' : 'Xem lại lịch'} onPress={() => setReviewing(true)} disabled={saving} />
      </View> : selected ? <View style={styles.card}>
        <View style={styles.statusLine}><Text style={[styles.badge, selected.status === 'STOPPED' && styles.badgeStopped]}>{selected.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View>
        <Text style={styles.medName}>{selected.medication_name}</Text>
        <Info label="Hướng dẫn" value={selected.instructions || 'Theo hướng dẫn đã có'} />
        <Info label="Giờ" value={selected.recurrence.local_times.join(', ')} />
        <Info label="Lặp" value={selected.recurrence.type === 'DAILY' ? 'Hằng ngày' : selected.recurrence.type === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'} />
        <Info label="Bắt đầu" value={selected.recurrence.start_date} />
        <Info label="Phiên bản" value={'v' + selected.version} />
        {canManageSchedules && selected.status === 'ACTIVE' ? <><Action label="Sửa lịch" onPress={() => startEdit(selected)} /><Action label="Dừng lịch trong app" secondary onPress={() => stop(selected)} /></> : null}
        <Action label="Xem lần dùng hôm nay" onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id, profileId } } as never)} />
        <Action label="Lịch sử ghi nhận" secondary onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id, profileId } } as never)} />
      </View> : <>
        {canManageSchedules ? <Pressable onPress={startCreate}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={styles.gradientImage} style={styles.gradientAction}><Text style={styles.gradientActionText}>+ Tạo lịch thuốc</Text></ImageBackground></Pressable> : null}
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Lịch đang quản lý</Text></View>
        {items.length === 0 && !loading ? <View style={styles.card}><Text style={styles.emptyTitle}>Chưa có lịch thuốc</Text><Text style={styles.info}>Tạo lịch để theo dõi giờ dùng thuốc của bạn.</Text></View> : null}
        {items.map((item) => <Pressable key={item.schedule_id} onPress={() => void openSchedule(item)} style={styles.card}>
          <View style={styles.statusLine}><Text style={[styles.badge, item.status === 'STOPPED' && styles.badgeStopped]}>{item.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View>
          <View style={styles.scheduleRow}><View style={styles.medicineIcon}><LineIcon name="pill" size={22} color="#46AA93" /></View><View style={{ flex: 1 }}><Text style={styles.medName}>{item.medication_name}</Text><Text style={styles.info}>{item.recurrence.local_times.join(', ')} · {item.recurrence.type === 'DAILY' ? 'Hằng ngày' : item.recurrence.type === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></View><LineIcon name="chevron" size={16} color="#A1B1A7" /></View>
          {item.instructions ? <Text style={styles.info}>{item.instructions}</Text> : null}
        </Pressable>)}
        <Action label="Lịch sử ghi nhận" secondary onPress={() => items[0] ? router.push({ pathname: '/medication-log', params: { scheduleId: items[0].schedule_id } } as never) : Alert.alert('Chưa có lịch thuốc', 'Tạo lịch thuốc trước để xem lịch sử ghi nhận.')} />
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
  <Modal transparent visible={discardOpen} animationType="fade" onRequestClose={() => setDiscardOpen(false)}>
    <View style={styles.modalLayer}>
      <Pressable style={styles.modalBackdrop} onPress={() => setDiscardOpen(false)} />
      <View style={styles.dialog}>
        <View style={styles.dialogGrip} />
        <Text style={styles.dialogTag}>HM-POP-07 · BỎ NHÁP</Text>
        <Text style={styles.dialogTitle}>Bỏ nội dung đang nhập?</Text>
        <Text style={styles.dialogNote}>Các thay đổi chưa được lưu sẽ không được áp dụng. Lịch hiện tại vẫn được giữ nguyên.</Text>
        <Pressable onPress={discardDraft} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>Bỏ nháp</Text></Pressable>
        <Pressable onPress={() => setDiscardOpen(false)} style={styles.dialogCancel}><Text style={styles.dialogCancelText}>Tiếp tục chỉnh sửa</Text></Pressable>
      </View>
    </View>
  </Modal>
  <Modal transparent visible={!!stopTarget} animationType="fade" onRequestClose={() => setStopTarget(null)}>
    <View style={styles.modalLayer}>
      <Pressable style={styles.modalBackdrop} onPress={() => setStopTarget(null)} />
      <View style={styles.dialog}>
        <View style={styles.dialogGrip} />
        <Text style={styles.dialogTag}>HM-POP-04 · XÁC NHẬN DỪNG LỊCH</Text>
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

function MedicationField({ label, value, onChangeText, placeholder, multiline }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#93A49B" multiline={multiline} textAlignVertical={multiline ? 'top' : 'center'} style={[styles.input, multiline && styles.textArea]} /></View>;
}

function Action({ label, onPress, secondary, disabled }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) { return <Pressable disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.actionSecondary, disabled && { opacity: 0.55 }]}><Text style={[styles.actionText, secondary && styles.actionTextSecondary]}>{label}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

const styles = StyleSheet.create({
 background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},gradientAction:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:0,marginBottom:10,overflow:'hidden'},gradientImage:{borderRadius:15},gradientActionText:{color:'#24675E',fontFamily:'LatoBold',fontSize:13},header:{height:66,flexDirection:'row',alignItems:'center',paddingHorizontal:19,gap:9},backButton:{width:30},back:{fontSize:34,lineHeight:38,color:green},title:{flex:1,textAlign:'left',fontSize:21,fontFamily:'LatoBold',color:ink},headerActions:{width:30,alignItems:'flex-end'},help:{width:27,height:27,borderWidth:1.4,borderColor:green,borderRadius:14,alignItems:'center',justifyContent:'center'},helpText:{color:green,fontFamily:'LatoBold',fontSize:15},
 profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},profileName:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular'},profileCaption:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular',marginTop:0,display:'none'},profileChevron:{fontSize:22,color:green},
 content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},textArea:{minHeight:88,paddingTop:12},selectBox:{minHeight:47,borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#FFFFFF',marginTop:6},selectText:{fontSize:16,color:ink,fontFamily:'LatoRegular'},selectOptions:{borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,backgroundColor:'#FFFFFF',marginTop:6,overflow:'hidden'},selectOption:{minHeight:44,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionSelected:{backgroundColor:'#E4F1E8'},card:{backgroundColor:'#FFFFFF',borderRadius:23,borderWidth:1,borderColor:'#EDF1ED',padding:18,marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.05,shadowRadius:18,elevation:1},cardHeading:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:13},formIntro:{fontSize:13,lineHeight:20,color:'#738781',fontFamily:'LatoRegular',marginBottom:8},sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},sectionTitle:{fontSize:17,color:'#385748',fontFamily:'LatoBold'},sectionLink:{fontSize:12,color:'#167C70',fontFamily:'LatoBold'},statusLine:{flexDirection:'row',justifyContent:'flex-start',marginBottom:7},scheduleRow:{flexDirection:'row',alignItems:'center',gap:11},medicineIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},medicineIconText:{fontSize:20,color:'#46AA93'},medName:{fontSize:13,color:ink,fontFamily:'LatoBold',flex:1},info:{fontSize:11,lineHeight:16,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},badge:{backgroundColor:'#E4F1E8',color:'#126747',borderRadius:20,overflow:'hidden',paddingHorizontal:9,paddingVertical:5,fontFamily:'LatoBold',fontSize:10},badgeStopped:{backgroundColor:'#EDF1F0',color:'#66716C'},chevron:{fontSize:25,color:'#A1B1A7'},segment:{flexDirection:'row',backgroundColor:'#EAF2ED',padding:4,borderRadius:13,gap:4,marginVertical:8},segmentItem:{flex:1,padding:10,alignItems:'center',borderRadius:10},segmentSelected:{backgroundColor:'#FFFFFF'},segmentText:{fontSize:12,color:'#61766C',fontFamily:'LatoRegular'},segmentTextSelected:{color:green,fontFamily:'LatoBold'},field:{gap:7,marginBottom:16},daysField:{marginTop:8,marginBottom:10},daysRow:{flexDirection:'row',justifyContent:'space-between',gap:4,marginTop:8},dayChip:{flex:1,minHeight:38,borderWidth:1,borderColor:'#CBDed1',borderRadius:9,alignItems:'center',justifyContent:'center'},dayChipSelected:{backgroundColor:'#DEF1E3',borderColor:'#167C70'},dayText:{fontSize:11,color:'#526D63',fontFamily:'LatoRegular'},dayTextSelected:{color:'#167C70',fontFamily:'LatoBold'},label:{fontSize:12,color:'#657C70',fontFamily:'LatoRegular',marginTop:0},input:{height:47,borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,paddingHorizontal:13,color:ink,fontFamily:'LatoRegular',fontSize:14,marginTop:0},action:{minHeight:46,backgroundColor:'#20BFA5',borderRadius:15,justifyContent:'center',alignItems:'center',paddingHorizontal:14,paddingVertical:12,marginTop:10},actionSecondary:{backgroundColor:'#EDF5EF',borderWidth:1,borderColor:'#DCE9E0'},actionText:{color:'#FFFFFF',fontFamily:'LatoBold',fontSize:13},actionTextSecondary:{color:'#285E4C'},infoRow:{flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3F0'},infoLabel:{flex:1,color:'#738781',fontFamily:'LatoRegular',fontSize:12},infoValue:{flex:1.2,color:ink,fontFamily:'LatoBold',fontSize:12,textAlign:'right'},emptyTitle:{fontSize:17,color:ink,fontFamily:'LatoBold'},error:{color:'#AE3434',backgroundColor:'#FFF0EE',padding:12,borderRadius:11,fontFamily:'LatoRegular',marginBottom:10},notice:{backgroundColor:'#E8F5EF',padding:13,borderRadius:12,marginBottom:10},noticeText:{color:green,fontFamily:'LatoRegular',lineHeight:20},modalLayer:{flex:1,justifyContent:'flex-end',backgroundColor:'#183C355C'},modalBackdrop:{...StyleSheet.absoluteFillObject},dialog:{backgroundColor:'#FFFFFF',borderTopLeftRadius:26,borderTopRightRadius:26,paddingHorizontal:20,paddingTop:22,paddingBottom:28,maxHeight:'82%'},dialogGrip:{width:40,height:4,borderRadius:3,backgroundColor:'#DFE8E1',alignSelf:'center',marginTop:-9,marginBottom:18},dialogTag:{fontSize:12,color:'#496B58',fontFamily:'LatoBold',letterSpacing:0.6,marginBottom:8},dialogTitle:{fontSize:21,lineHeight:29,color:ink,fontFamily:'LatoBold',marginBottom:10},dialogRow:{flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},dialogLabel:{flex:1,fontSize:14,color:'#526D63',fontFamily:'LatoRegular'},dialogValue:{flex:1.3,textAlign:'right',fontSize:14,color:ink,fontFamily:'LatoBold'},dialogNote:{fontSize:14,lineHeight:22,color:'#526D63',marginTop:13,marginBottom:5,fontFamily:'LatoRegular'},dialogConfirm:{minHeight:48,backgroundColor:'#B34232',borderRadius:15,alignItems:'center',justifyContent:'center',marginTop:10},dialogConfirmText:{fontSize:16,color:'#FFFFFF',fontFamily:'LatoBold'},dialogCancel:{minHeight:44,alignItems:'center',justifyContent:'center',marginTop:5},dialogCancelText:{fontSize:15,color:'#096957',fontFamily:'LatoRegular'},tabBar:{height:68,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E5ECE7',paddingHorizontal:7,paddingTop:5},tabItem:{flex:1,minWidth:0,height:56,alignItems:'center',justifyContent:'center',gap:5},tabIcon:{fontSize:22,lineHeight:26,color:'#526B61'},tabLabel:{fontSize:9,lineHeight:12,color:'#8B9992',fontFamily:'LatoRegular'},tabActive:{color:'#20BFA5',fontFamily:'LatoBold'}
});
