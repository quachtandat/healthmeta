import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule, type Recurrence, type SaveScheduleInput } from '../../features/medications/medicationApi';
import { LineIcon } from '../../components/LineIcon';

const ink = '#29483E'; const green = '#087B68';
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
  const [reviewing, setReviewing] = useState(false);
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
    try { setItems((await medicationApi.list(profileId)).items); }
    catch (cause) { setError((cause as Error).message || 'Không tải được lịch thuốc.'); }
    finally { setLoading(false); }
  }, [profileId]);
  useEffect(() => { void load(); }, [load]);

  const openSchedule = async (item: MedicationSchedule) => {
    setLoading(true); setError('');
    try { const latest = await medicationApi.detail(profileId, item.schedule_id); setSelected(latest); setEditing(false); }
    catch (cause) { setError((cause as Error).message || 'Không tải được chi tiết lịch.'); }
    finally { setLoading(false); }
  };

  const startCreate = () => { setSelected(null); setEditing(true); setReviewing(false); setName(''); setInstructions(''); setTime('08:00'); setRepeat('DAILY'); setStartDate(today()); setEndDate(''); setDays([1, 2, 3, 4, 5]); };
  const startEdit = (item: MedicationSchedule) => { setName(item.medication_name); setInstructions(item.instructions ?? ''); setTime(item.recurrence.local_times[0] ?? '08:00'); setRepeat(item.recurrence.type); setStartDate(item.recurrence.start_date); setEndDate(item.recurrence.end_date ?? ''); setDays(item.recurrence.days_of_week ?? [1, 2, 3, 4, 5]); setReviewing(false); setEditing(true); };
  const save = async () => {
    if (!name.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('Nhập tên thuốc và giờ dùng theo định dạng HH:mm.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || (endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate))) { setError('Kiểm tra ngày bắt đầu và ngày kết thúc.'); return; }
    if (repeat === 'WEEKDAYS' && days.length === 0) { setError('Chọn ít nhất một ngày trong tuần.'); return; }
    const recurrence: Recurrence = { type: repeat, local_times: [time], start_date: startDate, ...(endDate ? { end_date: endDate } : {}), ...(repeat === 'WEEKDAYS' ? { days_of_week: days.slice().sort() } : {}) };
    const input: SaveScheduleInput = { medication_name: name.trim(), instructions: instructions.trim(), recurrence, timezone: 'Asia/Ho_Chi_Minh' };
    setSaving(true); setError(''); setNotice('');
    try {
      if (selected) await medicationApi.update(profileId, selected.schedule_id, selected.version, input);
      else await medicationApi.create(profileId, input);
      setEditing(false); setReviewing(false); setSelected(null); await load();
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

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}><SafeAreaView style={styles.safe} edges={['top']}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={() => selected || editing ? (setSelected(null), setEditing(false), setReviewing(false)) : router.back()} style={styles.backButton}><LineIcon name="chevron" size={20} color={green} style={{ transform: [{ rotate: "180deg" }] }} /></Pressable>
      <Text numberOfLines={1} style={styles.title}>{editing ? selected ? 'Sửa lịch thuốc' : 'Tạo lịch thuốc' : selected ? 'Chi tiết lịch thuốc' : 'Thuốc của tôi'}</Text>
      <View style={styles.headerActions}><Pressable onPress={() => Alert.alert('Trợ giúp HealMata', 'Bạn có thể tạo, điều chỉnh và dừng lịch thuốc trong ứng dụng.')} style={styles.help}><Text style={styles.helpText}>?</Text></Pressable></View>
    </View>
    <View style={styles.profileStrip}>
      <View><Text style={styles.profileName}>{user?.fullName || 'Ngọc Mai'}</Text><Text style={styles.profileCaption}>Hồ sơ đang xem</Text></View>
      <LineIcon name="chevron" size={16} color={green} style={{ transform: [{ rotate: "90deg" }] }} />
    </View>
    {loading && !saving ? <ActivityIndicator style={{ marginTop: 18 }} color={green} /> : null}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {notice ? <Pressable onPress={() => router.push('/personal' as Href)} style={styles.notice}><Text style={styles.noticeText}>{notice} · Xem đồng bộ</Text></Pressable> : null}
      {editing ? reviewing ? <View style={styles.card}><Text style={styles.cardHeading}>Xem lại lịch thuốc</Text><Info label="Thuốc" value={name} /><Info label="Hướng dẫn" value={instructions || 'Theo hướng dẫn đã có'} /><Info label="Lặp" value={repeat === 'DAILY' ? 'Hằng ngày' : repeat === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'} /><Info label="Ngày áp dụng" value={repeat === 'WEEKDAYS' ? days.map(day => ['CN','T2','T3','T4','T5','T6','T7'][day]).join(', ') : startDate + (endDate ? ' → ' + endDate : '')} /><Info label="Giờ nhắc" value={time} /><Info label="Múi giờ" value="Việt Nam · UTC+07" /><Text style={styles.formIntro}>Lịch sử ghi nhận đã có được giữ nguyên.</Text><Action label={saving ? 'Đang lưu…' : 'Xác nhận lưu lịch'} onPress={() => void save()} disabled={saving} /><Action label="Quay lại chỉnh sửa" secondary onPress={() => setReviewing(false)} /></View> : <View style={styles.card}>
        <Text style={styles.cardHeading}>{selected ? 'Điều chỉnh lịch đã có' : 'Thông tin thuốc'}</Text>
        <Text style={styles.formIntro}>Nhập thông tin bạn đang sử dụng. Lịch trong app giúp bạn theo dõi.</Text>
        <MedicationField label="Tên thuốc" value={name} onChangeText={setName} placeholder="Ví dụ: Thuốc A" />
        <MedicationField label="Hướng dẫn bạn muốn ghi lại" value={instructions} onChangeText={setInstructions} placeholder="Theo hướng dẫn đã có" />
        <Text style={styles.label}>Kiểu lặp</Text><View style={styles.segment}>{(['DAILY', 'ONE_TIME', 'WEEKDAYS'] as const).map((value) => <Pressable key={value} onPress={() => setRepeat(value)} style={[styles.segmentItem, repeat === value && styles.segmentSelected]}><Text style={[styles.segmentText, repeat === value && styles.segmentTextSelected]}>{value === 'DAILY' ? 'Hằng ngày' : value === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></Pressable>)}</View>
        <MedicationField label="Giờ nhắc (24 giờ)" value={time} onChangeText={setTime} placeholder="20:00" />
        {repeat === 'WEEKDAYS' ? <View style={styles.daysField}><Text style={styles.label}>Ngày trong tuần</Text><View style={styles.daysRow}>{['CN','T2','T3','T4','T5','T6','T7'].map((label,index)=><Pressable key={label} onPress={()=>setDays(current=>current.includes(index)?current.filter(day=>day!==index):[...current,index])} style={[styles.dayChip,days.includes(index)&&styles.dayChipSelected]}><Text style={[styles.dayText,days.includes(index)&&styles.dayTextSelected]}>{label}</Text></Pressable>)}</View></View> : null}
        <MedicationField label="Ngày bắt đầu (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="2026-12-08" />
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
        {selected.status === 'ACTIVE' ? <><Action label="Sửa lịch" onPress={() => startEdit(selected)} /><Action label="Dừng lịch trong app" secondary onPress={() => stop(selected)} /></> : null}
        <Action label="Xem lần dùng hôm nay" onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id } } as never)} />
        <Action label="Lịch sử ghi nhận" secondary onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: selected.schedule_id } } as never)} />
      </View> : <>
        <Pressable onPress={startCreate} style={styles.gradientAction}><Text style={styles.gradientActionText}>+ Tạo lịch thuốc</Text></Pressable>
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Lịch đang quản lý</Text></View>
        {items.length === 0 && !loading ? <View style={styles.card}><Text style={styles.emptyTitle}>Chưa có lịch thuốc</Text><Text style={styles.info}>Tạo lịch để theo dõi giờ dùng thuốc của bạn.</Text></View> : null}
        {items.map((item) => <Pressable key={item.schedule_id} onPress={() => void openSchedule(item)} style={styles.card}>
          <View style={styles.statusLine}><Text style={[styles.badge, item.status === 'STOPPED' && styles.badgeStopped]}>{item.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View>
          <View style={styles.scheduleRow}><View style={styles.medicineIcon}><LineIcon name="pill" size={22} color="#46AA93" /></View><View style={{ flex: 1 }}><Text style={styles.medName}>{item.medication_name}</Text><Text style={styles.info}>{item.recurrence.local_times.join(', ')} · {item.recurrence.type === 'DAILY' ? 'Hằng ngày' : item.recurrence.type === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text></View><LineIcon name="chevron" size={16} color="#A1B1A7" /></View>
          {item.instructions ? <Text style={styles.info}>{item.instructions}</Text> : null}
        </Pressable>)}
        <Action label="Lịch sử ghi nhận" secondary onPress={() => items[0] ? router.push({ pathname: '/medication-log', params: { scheduleId: items[0].schedule_id } } as never) : Alert.alert('Chưa có lịch thuốc', 'Tạo lịch thuốc trước để xem lịch sử ghi nhận.')} />
      </>}
    </ScrollView>
    <View style={styles.tabBar}>{[
      { label: 'Hôm nay', icon: 'home', route: '/home' }, { label: 'Thuốc', icon: 'pill', route: '/medications', active: true },
      { label: 'Sức khỏe', icon: 'heart', route: '/health' }, { label: 'Gia đình', icon: 'family', route: '/family' }, { label: 'Cá nhân', icon: 'user', route: '/personal' },
    ].map((item) => <Pressable key={item.route} onPress={() => router.push(item.route as never)} style={styles.tabItem}><LineIcon name={item.icon as "home" | "pill" | "heart" | "family" | "user"} size={21} color={item.active ? green : "#526B61"} /><Text style={[styles.tabLabel, item.active && styles.tabActive]}>{item.label}</Text></Pressable>)}</View>
  <View style={styles.homeArea}><View style={styles.homeIndicator} /></View></SafeAreaView></ImageBackground>;
}

function MedicationField({ label, value, onChangeText, placeholder }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#93A49B" style={styles.input} /></View>;
}

function Action({ label, onPress, secondary, disabled }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) { return <Pressable disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.actionSecondary, disabled && { opacity: 0.55 }]}><Text style={[styles.actionText, secondary && styles.actionTextSecondary]}>{label}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

const styles = StyleSheet.create({
 background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},gradientAction:{minHeight:48,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:0,marginBottom:10,backgroundColor:'#BEE99D'},gradientActionText:{color:'#254F3C',fontFamily:'LatoBold',fontSize:16},homeArea:{height:24,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFFED'},homeIndicator:{width:126,height:5,borderRadius:6,backgroundColor:'#283F34'},header:{height:66,flexDirection:'row',alignItems:'center',paddingHorizontal:19,gap:9},backButton:{width:30},back:{fontSize:34,lineHeight:38,color:green},title:{flex:1,textAlign:'left',fontSize:21,fontFamily:'LatoBold',color:ink},headerActions:{width:30,alignItems:'flex-end'},help:{width:27,height:27,borderWidth:1.4,borderColor:green,borderRadius:14,alignItems:'center',justifyContent:'center'},helpText:{color:green,fontFamily:'LatoBold',fontSize:15},
 profileStrip:{marginHorizontal:19,marginBottom:4,minHeight:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},profileName:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular'},profileCaption:{fontSize:12,color:'#526D63',fontFamily:'LatoRegular',marginTop:0,display:'none'},profileChevron:{fontSize:22,color:green},
 content:{paddingHorizontal:19,paddingTop:8,paddingBottom:22},card:{backgroundColor:'#FFFFFF',borderRadius:23,borderWidth:1,borderColor:'#EDF1ED',padding:18,marginBottom:14,shadowColor:'#25483A',shadowOpacity:0.035,shadowRadius:16,elevation:1},cardHeading:{fontSize:18,color:ink,fontFamily:'LatoBold',marginBottom:7},formIntro:{fontSize:13,lineHeight:20,color:'#738781',fontFamily:'LatoRegular',marginBottom:8},sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:12},sectionTitle:{fontSize:17,color:'#385748',fontFamily:'LatoBold'},sectionLink:{fontSize:12,color:'#087B68',fontFamily:'LatoBold'},statusLine:{flexDirection:'row',justifyContent:'flex-start',marginBottom:7},scheduleRow:{flexDirection:'row',alignItems:'center',gap:11},medicineIcon:{width:42,height:42,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},medicineIconText:{fontSize:20,color:'#46AA93'},medName:{fontSize:17,color:ink,fontFamily:'LatoBold',flex:1},info:{fontSize:14,lineHeight:21,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},badge:{backgroundColor:'#E4F1E8',color:'#126747',borderRadius:20,overflow:'hidden',paddingHorizontal:10,paddingVertical:5,fontFamily:'LatoBold',fontSize:12},badgeStopped:{backgroundColor:'#EDF1F0',color:'#66716C'},chevron:{fontSize:25,color:'#A1B1A7'},segment:{flexDirection:'row',backgroundColor:'#EAF2ED',padding:4,borderRadius:13,gap:4,marginVertical:8},segmentItem:{flex:1,padding:10,alignItems:'center',borderRadius:10},segmentSelected:{backgroundColor:'#FFFFFF'},segmentText:{fontSize:12,color:'#61766C',fontFamily:'LatoRegular'},segmentTextSelected:{color:green,fontFamily:'LatoBold'},field:{gap:6,marginBottom:13},daysField:{marginTop:8,marginBottom:10},daysRow:{flexDirection:'row',justifyContent:'space-between',gap:4,marginTop:8},dayChip:{flex:1,minHeight:38,borderWidth:1,borderColor:'#CBDed1',borderRadius:9,alignItems:'center',justifyContent:'center'},dayChipSelected:{backgroundColor:'#DEF1E3',borderColor:'#087B68'},dayText:{fontSize:11,color:'#526D63',fontFamily:'LatoRegular'},dayTextSelected:{color:'#087B68',fontFamily:'LatoBold'},label:{fontSize:14,color:'#39594B',fontFamily:'LatoRegular',marginTop:6},input:{height:47,borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,paddingHorizontal:13,color:ink,fontFamily:'LatoRegular',fontSize:15,marginTop:6},action:{minHeight:48,backgroundColor:green,borderRadius:15,justifyContent:'center',alignItems:'center',padding:12,marginTop:10},actionSecondary:{backgroundColor:'#EDF5EF',borderWidth:1,borderColor:'#DCE9E0'},actionText:{color:'#FFFFFF',fontFamily:'LatoBold',fontSize:16},actionTextSecondary:{color:'#285E4C'},infoRow:{flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3F0'},infoLabel:{flex:1,color:'#71837A',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoBold',fontSize:13,textAlign:'right'},emptyTitle:{fontSize:17,color:ink,fontFamily:'LatoBold'},error:{color:'#AE3434',backgroundColor:'#FFF0EE',padding:12,borderRadius:11,fontFamily:'LatoRegular',marginBottom:10},notice:{backgroundColor:'#E8F5EF',padding:13,borderRadius:12,marginBottom:10},noticeText:{color:green,fontFamily:'LatoRegular',lineHeight:20},tabBar:{height:68,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E5ECE7',paddingHorizontal:7,paddingTop:5},tabItem:{flex:1,minWidth:0,height:56,alignItems:'center',justifyContent:'center',gap:3},tabIcon:{fontSize:22,lineHeight:26,color:'#526B61'},tabLabel:{fontSize:10,lineHeight:14,color:'#526B61',fontFamily:'LatoRegular'},tabActive:{color:green,fontFamily:'LatoBold'}
});
