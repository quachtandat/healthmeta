import { useCallback, useMemo, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type TaskStatus = 'Chờ nhận' | 'Đã nhận' | 'Hoàn tất' | 'Đã hủy' | 'Cần phân công lại';
type Handoff = { recipient: string; note: string; status: 'pending' | 'accepted' | 'declined' };
type CareTask = { id: string; title: string; note: string; due: string; invited: string; assignee: string | null; status: TaskStatus; handoff: Handoff | null; history: string[] };
type Stage = 'list' | 'create' | 'review' | 'detail' | 'handoff' | 'handoff-review' | 'board' | 'timeline' | 'notifications';
const green = '#167C70'; const ink = '#334844';
const storageKey = (id: string) => 'HEALMATA_CARE_TASKS_' + id;
const seedTask: CareTask = { id: 'TASK-DEMO-01', title: 'Gọi hỏi thăm mẹ', note: 'Hỏi thăm những việc mẹ cần hỗ trợ hôm nay.', due: '2026-10-28T09:00', invited: 'Minh', assignee: null, status: 'Chờ nhận', handoff: null, history: ['Mai tạo việc và mời Minh'] };

export default function CareTasksScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [stage, setStage] = useState<Stage>('list');
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('Gọi hỏi thăm mẹ');
  const [note, setNote] = useState('Hỏi thăm những việc mẹ cần hỗ trợ hôm nay.');
  const [due, setDue] = useState('2026-10-28T09:00');
  const [assignee, setAssignee] = useState('Minh');
  const [handoffNote, setHandoffNote] = useState('Nhờ Lan tiếp tục hỗ trợ cuộc gọi ngày mai.');
  const [quietTime, setQuietTime] = useState('21:00');
  const [notifyInvite, setNotifyInvite] = useState(true);
  const [notifyDue, setNotifyDue] = useState(true);
  const [notifyHandoff, setNotifyHandoff] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(storageKey(account));
      const saved = raw ? JSON.parse(raw) as CareTask[] : null;
      const next = Array.isArray(saved) ? saved : [seedTask];
      setTasks(next);
      if (!raw) await SecureStore.setItemAsync(storageKey(account), JSON.stringify(next));
    } catch { setTasks([seedTask]); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const selected = useMemo(() => tasks.find((item) => item.id === selectedId) ?? null, [tasks, selectedId]);
  const persist = async (next: CareTask[]) => {
    setTasks(next);
    await SecureStore.setItemAsync(storageKey(account), JSON.stringify(next));
  };
  const updateSelected = async (patch: Partial<CareTask>, event: string) => {
    if (!selected) return;
    const next = tasks.map((item) => item.id === selected.id ? { ...item, ...patch, history: [...item.history, event] } : item);
    await persist(next);
  };
  const openDetail = (id: string) => { setSelectedId(id); setStage('detail'); setError(''); };
  const startCreate = () => { setTitle('Gọi hỏi thăm mẹ'); setNote('Hỏi thăm những việc mẹ cần hỗ trợ hôm nay.'); setDue('2026-10-28T09:00'); setAssignee('Minh'); setStage('create'); };
  const reviewCreate = () => {
    if (!title.trim() || !note.trim() || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(due)) {
      setError('Nhập tên việc, nội dung và thời hạn hợp lệ.');
      return;
    }
    setError(''); setStage('review');
  };
  const createTask = async () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API tạo việc chăm sóc.'); return; }
    const task: CareTask = { id: 'TASK-' + Date.now(), title: title.trim(), note: note.trim(), due, invited: assignee, assignee: null, status: 'Chờ nhận', handoff: null, history: ['Mai tạo việc và mời ' + assignee] };
    await persist([task, ...tasks]);
    setSelectedId(task.id); setStage('detail');
  };
  const accept = async () => {
    if (!selected || !__DEV__) return;
    await updateSelected({ assignee: selected.invited, status: 'Đã nhận' }, selected.invited + ' nhận việc');
  };
  const decline = async () => {
    if (!selected || !__DEV__) return;
    await updateSelected({ status: 'Cần phân công lại' }, selected.invited + ' từ chối lời mời');
  };
  const complete = () => {
    if (!selected) return;
    Alert.alert('Hoàn tất việc chăm sóc?', 'Xác nhận hoàn tất việc phối hợp. Thao tác này không tạo bản ghi thuốc hoặc sức khỏe.', [
      { text: 'Quay lại', style: 'cancel' },
      { text: 'Xác nhận hoàn tất', onPress: () => void updateSelected({ status: 'Hoàn tất', handoff: null }, 'Người hiện hành hoàn tất việc') },
    ]);
  };
  const cancel = () => {
    if (!selected) return;
    Alert.alert('Hủy việc?', 'Lịch sử phối hợp vẫn được giữ lại.', [
      { text: 'Giữ việc', style: 'cancel' },
      { text: 'Hủy việc', style: 'destructive', onPress: () => void updateSelected({ status: 'Đã hủy', handoff: null }, 'Ngọc Mai hủy việc') },
    ]);
  };
  const reviewHandoff = () => { if (!handoffNote.trim()) { setError('Nhập ghi chú bàn giao.'); return; } setError(''); setStage('handoff-review'); };
  const sendHandoff = async () => {
    if (!selected || !__DEV__) { setError('Backend hiện chưa cung cấp API bàn giao việc.'); return; }
    await updateSelected({ handoff: { recipient: 'Lan', note: handoffNote.trim(), status: 'pending' } }, 'Người hiện hành mời Lan nhận bàn giao');
    setStage('detail');
  };
  const respondHandoff = async (acceptHandoff: boolean) => {
    if (!selected || !selected.handoff || !__DEV__) return;
    const handoff = { ...selected.handoff, status: acceptHandoff ? 'accepted' as const : 'declined' as const };
    await updateSelected(acceptHandoff ? { handoff, assignee: handoff.recipient, status: 'Đã nhận' } : { handoff }, acceptHandoff ? 'Lan chấp nhận bàn giao; người hiện hành chuyển sang Lan' : 'Lan từ chối bàn giao; người hiện hành tiếp tục');
  };

  const headerTitle = stage === 'list' ? 'Việc chăm sóc' : stage === 'create' ? 'Tạo việc chăm sóc' : stage === 'review' ? 'Xem lại việc' : stage === 'detail' ? 'Chi tiết việc chăm sóc' : stage === 'handoff' || stage === 'handoff-review' ? 'Bàn giao việc' : stage === 'board' ? 'Bảng chăm sóc gia đình' : stage === 'timeline' ? 'Lịch sử phối hợp' : 'Nhắc phối hợp';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'list' ? router.back() : setStage(stage === 'review' ? 'create' : stage === 'handoff-review' ? 'handoff' : stage === 'detail' ? 'list' : 'list')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{headerTitle}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'list' && <>
          <Action label="+ Tạo việc chăm sóc" onPress={startCreate}/>
          <Text style={styles.section}>Việc đang theo dõi</Text>
          {tasks.map((item) => <Pressable key={item.id} style={styles.card} onPress={() => openDetail(item.id)}>
            <View style={styles.row}><Text style={styles.cardTitle}>{item.title}</Text><Status status={item.status}/></View>
            <Text style={styles.muted}>{item.assignee ? 'Người hiện hành: ' + item.assignee : 'Đã mời ' + item.invited + ' · Chưa nhận'}</Text>
            <Text style={styles.muted}>Hạn: {item.due.replace('T', ' · ')}</Text>
          </Pressable>)}
          <Action label="Bảng gia đình" secondary onPress={() => setStage('board')}/>
        </>}
        {stage === 'create' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Một việc nhỏ, cùng quan tâm</Text>
          <Field label="Tên việc" value={title} onChangeText={setTitle}/>
          <Field label="Nội dung" value={note} onChangeText={setNote} multiline/>
          <Field label="Thời hạn (YYYY-MM-DDTHH:mm)" value={due} onChangeText={setDue}/>
          <Text style={styles.label}>Mời người nhận</Text>
          <View style={styles.chips}>{['Minh', 'Lan'].map((person) => <Pressable key={person} onPress={() => setAssignee(person)} style={[styles.chip, assignee === person && styles.chipOn]}><Text style={[styles.chipText, assignee === person && styles.chipTextOn]}>{person}</Text></Pressable>)}</View>
          <Action label="Xem lại và gửi lời mời" onPress={reviewCreate}/>
        </View>}
        {stage === 'review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Info label="Người được chăm sóc" value="Ngọc Mai"/><Info label="Nội dung" value={note}/><Info label="Thời hạn" value={due.replace('T', ' · ')}/><Info label="Người được mời" value={assignee}/>
          <Text style={styles.note}>Lời mời cần được người nhận chấp nhận. Tạo việc không tự cấp quyền xem dữ liệu sức khỏe.</Text>
          <Action label="Tạo việc và gửi lời mời" onPress={() => void createTask()}/>
        </View>}
        {stage === 'detail' && selected && <View style={styles.card}>
          <Text style={styles.cardTitle}>{selected.title}</Text><Status status={selected.status}/>
          <Text style={styles.description}>{selected.note}</Text>
          <Info label="Người được chăm sóc" value="Ngọc Mai"/><Info label="Người hiện hành" value={selected.assignee || 'Chưa có'}/><Info label="Thời hạn" value={selected.due.replace('T', ' · ')}/><Info label="Bàn giao" value={selected.handoff?.status === 'pending' ? 'Chờ ' + selected.handoff.recipient + ' phản hồi' : selected.handoff?.status === 'accepted' ? 'Đã chấp nhận' : selected.handoff?.status === 'declined' ? 'Đã từ chối' : 'Không có yêu cầu chờ'}/>
          {selected.status === 'Chờ nhận' && <><Action label="Nhận việc (mô phỏng người được mời)" onPress={() => void accept()}/><Action label="Từ chối" secondary onPress={() => void decline()}/></>}
          {selected.status === 'Đã nhận' && <><Action label="Hoàn tất việc" onPress={complete}/><Action label="Yêu cầu bàn giao" secondary onPress={() => setStage('handoff')}/></>}
          {selected.handoff?.status === 'pending' && <><Action label="Mô phỏng Lan chấp nhận" onPress={() => void respondHandoff(true)}/><Action label="Mô phỏng Lan từ chối" secondary onPress={() => void respondHandoff(false)}/></>}
          {selected.status !== 'Hoàn tất' && selected.status !== 'Đã hủy' && <Action label="Hủy việc" danger onPress={cancel}/>}
          <Action label="Lịch sử phối hợp" ghost onPress={() => setStage('timeline')}/>
          <Text style={styles.note}>Hoàn tất việc không tạo xác nhận thuốc hoặc bản ghi sức khỏe. Các thao tác trên màn hình này là mô phỏng Frontend.</Text>
        </View>}
        {stage === 'handoff' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Người mới cần chấp nhận</Text>
          <Info label="Việc" value={selected?.title || '—'}/><Info label="Người hiện hành" value={selected?.assignee || '—'}/><Info label="Người nhận mới" value="Lan"/>
          <Field label="Ghi chú bàn giao" value={handoffNote} onChangeText={setHandoffNote} multiline/>
          <Text style={styles.note}>Gửi yêu cầu chưa chuyển người hiện hành. Người hiện tại tiếp tục giữ trách nhiệm nếu còn đủ điều kiện.</Text>
          <Action label="Xem lại bàn giao" onPress={reviewHandoff}/>
        </View>}
        {stage === 'handoff-review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Gửi yêu cầu bàn giao?</Text>
          <Info label="Việc" value={selected?.title || '—'}/><Info label="Người hiện hành" value={selected?.assignee || '—'}/><Info label="Người được mời mới" value="Lan"/><Info label="Ghi chú" value={handoffNote}/>
          <Action label="Gửi yêu cầu" onPress={() => void sendHandoff()}/>
          <Action label="Quay lại" secondary onPress={() => setStage('handoff')}/>
        </View>}
        {stage === 'board' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Cùng chăm sóc Ngọc Mai</Text>
          {tasks.map((item) => <Pressable key={item.id} onPress={() => openDetail(item.id)} style={styles.listRow}><Text style={styles.listTitle}>{item.title}</Text><Text style={styles.muted}>{item.status}</Text></Pressable>)}
          <Action label="Timeline phối hợp" secondary onPress={() => setStage('timeline')}/>
          <Action label="Nhắc phối hợp" ghost onPress={() => setStage('notifications')}/>
        </View>}
        {stage === 'timeline' && selected && <View style={styles.card}>
          <Text style={styles.cardTitle}>{selected.title}</Text>
          {selected.history.map((event, index) => <View key={index} style={styles.timelineRow}><View style={styles.timelineDot}/><View style={{flex:1}}><Text style={styles.listTitle}>{event}</Text><Text style={styles.muted}>27/10/2026 · Nguồn việc chăm sóc</Text></View></View>)}
        </View>}
        {stage === 'notifications' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Loại thông báo</Text>
          <Toggle label="Lời mời nhận việc" value={notifyInvite} onChange={setNotifyInvite}/>
          <Toggle label="Việc sắp đến hạn" value={notifyDue} onChange={setNotifyDue}/>
          <Toggle label="Yêu cầu bàn giao" value={notifyHandoff} onChange={setNotifyHandoff}/>
          <Field label="Giờ yên tĩnh từ (HH:mm)" value={quietTime} onChangeText={setQuietTime}/>
          <Action label="Lưu tùy chọn" onPress={() => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(quietTime)) { setError('Nhập giờ theo định dạng HH:mm.'); return; } Alert.alert('Đã lưu', 'Tùy chọn nhắc phối hợp được lưu trong phiên mô phỏng; không thay đổi nhắc thuốc.'); setStage('board'); }}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Status({status}:{status:TaskStatus}){return <View style={[styles.status,status==='Đã nhận'&&styles.statusOn,status==='Hoàn tất'&&styles.statusDone,status==='Đã hủy'&&styles.statusOff]}><Text style={styles.statusText}>{status}</Text></View>}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText,multiline=false}:{label:string;value:string;onChangeText:(value:string)=>void;multiline?:boolean}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} multiline={multiline} style={[styles.input,multiline&&styles.multiline]}/></View>}
function Action({label,onPress,secondary=false,danger=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;danger?:boolean;ghost?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary,danger&&styles.danger,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(value:boolean)=>void}){return <View style={styles.toggleRow}><Text style={styles.label}>{label}</Text><Pressable onPress={()=>onChange(!value)} style={[styles.toggle,value&&styles.toggleOn]}><View style={[styles.toggleThumb,value&&styles.toggleThumbOn]}/></Pressable></View>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:10},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},section:{fontSize:16,color:ink,fontFamily:'LatoBold',marginTop:6},status:{alignSelf:'flex-start',backgroundColor:'#FFF3D6',paddingHorizontal:10,paddingVertical:5,borderRadius:14},statusOn:{backgroundColor:'#E5F5EE'},statusDone:{backgroundColor:'#E8F1FF'},statusOff:{backgroundColor:'#F0F1F0'},statusText:{fontSize:11,color:green,fontFamily:'LatoBold'},muted:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:18,marginTop:5},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:14,lineHeight:22,marginVertical:8},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.3,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:45,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},multiline:{minHeight:80,paddingTop:10,textAlignVertical:'top'},chips:{flexDirection:'row',gap:8,marginTop:8},chip:{paddingHorizontal:18,paddingVertical:10,borderRadius:16,borderWidth:1,borderColor:'#DCE9E2'},chipOn:{backgroundColor:'#E5F5EE',borderColor:green},chipText:{color:'#526D63',fontFamily:'LatoRegular'},chipTextOn:{color:green,fontFamily:'LatoBold'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},danger:{backgroundColor:'#A63D3D'},ghost:{backgroundColor:'transparent'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:12},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12},listRow:{paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},listTitle:{color:ink,fontFamily:'LatoBold',fontSize:13},timelineRow:{flexDirection:'row',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},timelineDot:{width:9,height:9,borderRadius:5,backgroundColor:green,marginTop:5},toggleRow:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#EFF3EF'},toggle:{width:44,height:25,borderRadius:14,backgroundColor:'#DCE9E2',padding:3,justifyContent:'center'},toggleOn:{backgroundColor:'#81D5B6'},toggleThumb:{width:19,height:19,borderRadius:10,backgroundColor:'#fff'},toggleThumbOn:{alignSelf:'flex-end'}});
