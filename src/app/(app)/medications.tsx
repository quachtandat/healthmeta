import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule, type Recurrence, type SaveScheduleInput } from '../../features/medications/medicationApi';

const ink = '#193D32'; const green = '#087B68';
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };

export default function MedicationsScreen() {
  const user = useAuthStore((state) => state.currentUser);
  // In the handoff seed, the owner profile UUID is also the authenticated user UUID.
  const profileId = user?.userId ?? '';
  const [items, setItems] = useState<MedicationSchedule[]>([]);
  const [selected, setSelected] = useState<MedicationSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [time, setTime] = useState('08:00');
  const [repeat, setRepeat] = useState<Recurrence['type']>('DAILY');
  const [filter, setFilter] = useState<'ACTIVE' | 'STOPPED'>('ACTIVE');

  const load = useCallback(async () => {
    if (!profileId) return;
    setLoading(true); setError('');
    try { setItems((await medicationApi.list(profileId, filter)).items); }
    catch (cause) { setError((cause as Error).message || 'Không tải được lịch thuốc.'); }
    finally { setLoading(false); }
  }, [filter, profileId]);
  useEffect(() => { void load(); }, [load]);

  const openSchedule = async (item: MedicationSchedule) => {
    setLoading(true); setError('');
    try { const latest = await medicationApi.detail(profileId, item.schedule_id); setSelected(latest); setEditing(false); }
    catch (cause) { setError((cause as Error).message || 'Không tải được chi tiết lịch.'); }
    finally { setLoading(false); }
  };

  const startCreate = () => { setSelected(null); setEditing(true); setName(''); setInstructions(''); setTime('08:00'); setRepeat('DAILY'); };
  const startEdit = (item: MedicationSchedule) => { setName(item.medication_name); setInstructions(item.instructions ?? ''); setTime(item.recurrence.local_times[0] ?? '08:00'); setRepeat(item.recurrence.type); setEditing(true); };
  const save = async () => {
    if (!name.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('Nhập tên thuốc và giờ dùng theo định dạng HH:mm.'); return; }
    const recurrence: Recurrence = { type: repeat, local_times: [time], start_date: selected?.recurrence.start_date ?? today(), ...(repeat === 'WEEKDAYS' ? { days_of_week: [1, 2, 3, 4, 5] } : {}) };
    const input: SaveScheduleInput = { medication_name: name.trim(), instructions: instructions.trim(), recurrence, timezone: 'Asia/Ho_Chi_Minh' };
    setSaving(true); setError(''); setNotice('');
    try {
      if (selected) await medicationApi.update(profileId, selected.schedule_id, selected.version, input);
      else await medicationApi.create(profileId, input);
      setEditing(false); setSelected(null); await load();
    } catch (cause) {
      const issue = cause as { code?: string; message?: string };
      if (issue.code === 'PENDING_SYNC') { setEditing(false); setSelected(null); setNotice(issue.message ?? 'Thao tác đã được lưu an toàn trên thiết bị và đang chờ đồng bộ.'); await load(); }
      else if (issue.code === 'VERSION_CONFLICT' && selected) { await openSchedule(selected); setError('Lịch đã thay đổi ở nơi khác. Đã tải phiên bản mới nhất; hãy kiểm tra lại trước khi lưu.'); }
      else setError(issue.message || 'Không thể lưu lịch thuốc.');
    } finally { setSaving(false); }
  };
  const stop = (item: MedicationSchedule) => Alert.alert('Dừng lịch uống thuốc?', 'Các ghi nhận đã có sẽ được giữ lại. Những lần dùng thuốc trong tương lai sẽ bị dừng.', [
    { text: 'Hủy', style: 'cancel' },
    { text: 'Dừng lịch', style: 'destructive', onPress: async () => {
      setSaving(true); setError('');
      try { await medicationApi.stop(profileId, item.schedule_id, item.version); setSelected(null); await load(); }
      catch (cause) { const issue = cause as { code?: string; message?: string }; if (issue.code === 'VERSION_CONFLICT') { await openSchedule(item); setError('Lịch đã thay đổi ở nơi khác. Đã tải lại dữ liệu mới nhất.'); } else setError(issue.message || 'Không thể dừng lịch.'); }
      finally { setSaving(false); }
    } },
  ]);

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <View style={styles.header}><Pressable onPress={() => selected || editing ? (setSelected(null), setEditing(false)) : router.back()}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{editing ? selected ? 'Sửa lịch thuốc' : 'Thêm lịch thuốc' : selected ? 'Chi tiết lịch thuốc' : 'Thuốc của tôi'}</Text><View style={{ width: 34 }} /></View>
    {loading && !saving ? <ActivityIndicator style={{ marginTop: 40 }} color={green} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {notice ? <Pressable onPress={() => router.push('/personal' as Href)} style={styles.notice}><Text style={styles.noticeText}>{notice}  ·  Xem đồng bộ</Text></Pressable> : null}
      {editing ? <View style={styles.card}>
        <MedicationField label="Tên thuốc" value={name} onChangeText={setName} placeholder="Ví dụ: Amlodipine 5mg" />
        <MedicationField label="Cách dùng" value={instructions} onChangeText={setInstructions} placeholder="Uống sau bữa ăn sáng" />
        <MedicationField label="Giờ uống (24 giờ)" value={time} onChangeText={setTime} placeholder="08:00" />
        <Text style={styles.label}>Lặp lại</Text><View style={styles.segment}>{(['DAILY', 'WEEKDAYS', 'ONE_TIME'] as const).map((value) => <Pressable key={value} onPress={() => setRepeat(value)} style={[styles.segmentItem, repeat === value && styles.segmentSelected]}><Text style={[styles.segmentText, repeat === value && styles.segmentTextSelected]}>{value === 'DAILY' ? 'Hằng ngày' : value === 'WEEKDAYS' ? 'Ngày làm việc' : 'Một lần'}</Text></Pressable>)}</View>
        <Action label={saving ? 'Đang lưu…' : selected ? 'Lưu thay đổi' : 'Tạo lịch thuốc'} onPress={() => void save()} disabled={saving} />
      </View> : selected ? <View style={styles.card}>
        <Text style={styles.medName}>{selected.medication_name}</Text><Text style={styles.info}>{selected.instructions || 'Chưa có hướng dẫn sử dụng'}</Text>
        <Info label="Giờ uống" value={selected.recurrence.local_times.join(', ')} /><Info label="Lặp lại" value={selected.recurrence.type === 'DAILY' ? 'Hằng ngày' : selected.recurrence.type === 'WEEKDAYS' ? 'Ngày làm việc' : 'Một lần'} /><Info label="Ngày bắt đầu" value={selected.recurrence.start_date} /><Info label="Trạng thái" value={selected.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'} />
        {selected.status === 'ACTIVE' ? <><Action label="Sửa lịch" onPress={() => startEdit(selected)} /><Action label="Dừng lịch trong app" secondary onPress={() => stop(selected)} /></> : null}
      </View> : <>
        <View style={styles.segment}>{(['ACTIVE', 'STOPPED'] as const).map((value) => <Pressable key={value} onPress={() => setFilter(value)} style={[styles.segmentItem, filter === value && styles.segmentSelected]}><Text style={[styles.segmentText, filter === value && styles.segmentTextSelected]}>{value === 'ACTIVE' ? 'Đang dùng' : 'Đã dừng'}</Text></Pressable>)}</View>
        {items.length === 0 && !loading ? <View style={styles.empty}><Text style={styles.emptyTitle}>Chưa có lịch thuốc</Text><Text style={styles.info}>Tạo lịch để theo dõi giờ dùng thuốc của bạn.</Text></View> : null}
        {items.map((item) => <Pressable key={item.schedule_id} onPress={() => void openSchedule(item)} style={styles.card}><View style={styles.row}><Text style={styles.medName}>{item.medication_name}</Text><Text style={[styles.badge, item.status === 'STOPPED' && styles.badgeStopped]}>{item.status === 'ACTIVE' ? 'Đang dùng' : 'Đã dừng'}</Text></View><Text style={styles.info}>{item.recurrence.local_times.join(', ')} · {item.recurrence.type === 'DAILY' ? 'Hằng ngày' : item.recurrence.type}</Text>{item.instructions ? <Text style={styles.info}>{item.instructions}</Text> : null}</Pressable>)}
        {filter === 'ACTIVE' ? <Action label="＋  Thêm lịch thuốc" onPress={startCreate} /> : null}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

function MedicationField({ label, value, onChangeText, placeholder }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#93A49B" style={styles.input} /></View>;
}

function Action({ label, onPress, secondary, disabled }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) { return <Pressable disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.actionSecondary, disabled && { opacity: 0.55 }]}><Text style={[styles.actionText, secondary && styles.actionTextSecondary]}>{label}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#F5FAF7' }, header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }, back: { fontSize: 34, lineHeight: 38, color: green }, title: { fontSize: 19, fontFamily: 'LatoBold', color: ink }, content: { padding: 18, gap: 12, paddingBottom: 35 }, card: { backgroundColor: 'white', borderRadius: 19, borderColor: '#E5EEE8', borderWidth: 1, padding: 17, gap: 11 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, medName: { fontFamily: 'LatoBold', fontSize: 17, color: ink, flex: 1 }, info: { fontFamily: 'LatoRegular', color: '#61766C', fontSize: 14, lineHeight: 21 }, badge: { backgroundColor: '#E6F6EE', color: green, borderRadius: 20, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, fontFamily: 'LatoRegular', fontSize: 11 }, badgeStopped: { backgroundColor: '#F0F1F0', color: '#66716C' }, segment: { flexDirection: 'row', backgroundColor: '#EAF2ED', padding: 4, borderRadius: 14, gap: 4 }, segmentItem: { flex: 1, padding: 10, alignItems: 'center', borderRadius: 11 }, segmentSelected: { backgroundColor: 'white' }, segmentText: { color: '#61766C', fontFamily: 'LatoRegular', fontSize: 13 }, segmentTextSelected: { color: green, fontFamily: 'LatoBold' }, field: { gap: 6, marginBottom: 5 }, label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14 }, input: { borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 12, paddingHorizontal: 12, height: 46, color: ink, fontFamily: 'LatoRegular', fontSize: 15 }, action: { marginTop: 7, minHeight: 48, backgroundColor: green, borderRadius: 14, justifyContent: 'center', alignItems: 'center', padding: 11 }, actionSecondary: { borderWidth: 1, borderColor: '#DAE8E0', backgroundColor: 'white' }, actionText: { color: 'white', fontFamily: 'LatoBold', fontSize: 15 }, actionTextSecondary: { color: green }, infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3F0' }, infoLabel: { color: '#71837A', fontFamily: 'LatoRegular' }, infoValue: { color: ink, fontFamily: 'LatoBold' }, empty: { alignItems: 'center', padding: 28, gap: 9 }, emptyTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17 }, error: { color: '#AE3434', backgroundColor: '#FFF0EE', padding: 12, borderRadius: 11, fontFamily: 'LatoRegular' }, notice: { backgroundColor: '#E8F5EF', padding: 13, borderRadius: 12 }, noticeText: { color: green, fontFamily: 'LatoRegular', lineHeight: 20 } });
