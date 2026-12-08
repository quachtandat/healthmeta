import { useCallback, useMemo, useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Team = 'technical' | 'payment' | 'clinical' | 'privacy' | 'general';
type CaseStatus = 'received' | 'review' | 'decided' | 'appealed';
type SupportCase = { id: string; category: Team; reference: string; description: string; attachment: string; status: CaseStatus; version: number; history: string[]; decision: string; action: string; appeal: string; team?: Team; owner?: string };
type Role = 'support' | 'finance' | 'privacy' | 'clinical';
const keyFor = (id: string) => 'HEALMATA_SUPPORT_CASES_' + id;
const green = '#167C70'; const ink = '#334844';
const teams: { id: Team; label: string; role: Role }[] = [{id:'technical',label:'Hỗ trợ kỹ thuật',role:'support'},{id:'payment',label:'Finance',role:'finance'},{id:'clinical',label:'Review chuyên môn',role:'clinical'},{id:'privacy',label:'Privacy',role:'privacy'},{id:'general',label:'Support',role:'support'}];

export default function SupportOperationsScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [role, setRole] = useState<Role>('support');
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [stage, setStage] = useState<'queue'|'review'>('queue');
  const [team, setTeam] = useState<Team>('technical');
  const [owner, setOwner] = useState('Support · Ca trực mẫu');
  const [decision, setDecision] = useState('Đã kiểm tra thông tin được phép xem và ghi nhận bước xử lý tiếp theo.');
  const [action, setAction] = useState<'explain'|'refund'|'amend'|'hold'>('explain');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { const raw = await SecureStore.getItemAsync(keyFor(account)); setCases(raw ? JSON.parse(raw) as SupportCase[] : []); }
    catch { setCases([]); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const selected = useMemo(() => cases.find(item => item.id === selectedId) ?? null, [cases, selectedId]);
  const persist = async (next: SupportCase[]) => { setCases(next); await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next)); };
  const routeCase = async (item: SupportCase) => {
    const suggested = teams.find(entry => entry.id === item.category) ?? teams[0];
    setTeam(suggested.id); setOwner(suggested.label + ' · Ca trực mẫu'); setSelectedId(item.id); setStage('review'); setError('');
  };
  const submitRouting = async () => {
    if (role !== 'support' || !__DEV__) { setError('Phân tuyến cần vai trò Support trong môi trường kiểm thử.'); return; }
    if (!selected) return;
    const next = cases.map(item => item.id === selected.id ? { ...item, team, owner, status: 'review' as const, version: item.version + 1, history: [...item.history, 'Đã phân tuyến đến ' + teams.find(entry => entry.id === team)?.label + ' · ' + owner] } : item);
    await persist(next);
  };
  const submitDecision = async () => {
    const required = teams.find(entry => entry.id === (selected?.team ?? selected?.category))?.role ?? 'support';
    if (role !== required || !__DEV__) { setError('Ca này cần vai trò ' + required.toUpperCase() + ' review.'); return; }
    if (!selected || !decision.trim()) { setError('Nhập kết luận và căn cứ.'); return; }
    const actionText = { explain: 'Đã cung cấp kết quả', refund: 'Đang chờ Finance xử lý yêu cầu hoàn', amend: 'Đang chờ bác sĩ review hiệu chỉnh', hold: 'Đã gửi yêu cầu hold để Finance kiểm tra' }[action];
    const next = cases.map(item => item.id === selected.id ? { ...item, decision: decision.trim(), action: actionText, status: 'decided' as const, version: item.version + 1, history: [...item.history, 'Công bố quyết định v' + (item.version + 1) + ': ' + decision.trim()] } : item);
    await persist(next);
    setStage('queue');
  };
  const reviewAppeal = async () => {
    const required = teams.find(entry => entry.id === (selected?.team ?? selected?.category))?.role ?? 'support';
    if (role !== required || !__DEV__) { setError('Kháng nghị cần reviewer đúng tuyến.'); return; }
    if (!selected || selected.status !== 'appealed') { setError('Ca này chưa có kháng nghị chờ xử lý.'); return; }
    const next = cases.map(item => item.id === selected.id ? { ...item, status: 'decided' as const, version: item.version + 1, decision: item.decision + ' · Kháng nghị đã được xem xét.', action: 'Đã review kháng nghị', history: [...item.history, 'Reviewer đã xem xét kháng nghị v' + item.version] } : item);
    await persist(next); setStage('queue');
  };
  const roleLabel = (value: Role) => value === 'support' ? 'Support' : value === 'finance' ? 'Finance' : value === 'privacy' ? 'Privacy' : 'Review chuyên môn';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'queue' ? router.back() : setStage('queue')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>Hàng đợi phản ánh</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.roleCard}><Text style={styles.roleLabel}>Vai trò nhân sự mô phỏng</Text><View style={styles.roles}>{(['support','finance','privacy','clinical'] as Role[]).map(item=><Pressable key={item} onPress={()=>{setRole(item);setError('')}} style={[styles.role,role===item&&styles.roleOn]}><Text style={[styles.roleText,role===item&&styles.roleTextOn]}>{roleLabel(item)}</Text></Pressable>)}</View></View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'queue' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Các phản ánh được gửi</Text>
          {!cases.length ? <Text style={styles.note}>Hàng đợi trống. Gửi phản ánh từ màn hình người dùng trước.</Text> : cases.map(item=><Pressable key={item.id} style={styles.caseRow} onPress={()=>void routeCase(item)}><View style={{flex:1}}><Text style={styles.caseTitle}>{item.id}</Text><Text style={styles.muted}>{item.category} · {item.status} · v{item.version}</Text><Text style={styles.muted}>{item.reference}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}
        </View>}
        {stage === 'review' && selected && <View style={styles.card}>
          <Text style={styles.cardTitle}>Review {selected.id}</Text><Info label="Nhóm" value={selected.category}/><Info label="Trạng thái" value={selected.status}/><Info label="Tham chiếu" value={selected.reference}/><Info label="Phiên bản ca" value={String(selected.version)}/><Text style={styles.description}>{selected.description}</Text>
          {selected.attachment ? <Info label="Tệp" value={selected.attachment}/> : null}
          <Text style={styles.label}>Phân tuyến</Text><View style={styles.roles}>{teams.map(item=><Pressable key={item.id} onPress={()=>setTeam(item.id)} style={[styles.role,team===item.id&&styles.roleOn]}><Text style={[styles.roleText,team===item.id&&styles.roleTextOn]}>{item.label}</Text></Pressable>)}</View>
          <Field label="Owner / bước tiếp" value={owner} onChangeText={setOwner}/>
          <Action label="Phân tuyến và ghi nhận owner" secondary onPress={() => void submitRouting()}/>
          <Text style={styles.label}>Kết luận và căn cứ</Text><Field label="Nội dung review" value={decision} onChangeText={setDecision} multiline/>
          <Text style={styles.label}>Biện pháp tiếp theo</Text><View style={styles.roles}>{([{id:'explain',label:'Giải thích'},{id:'refund',label:'Finance hoàn tiền'},{id:'amend',label:'Bác sĩ review'},{id:'hold',label:'Yêu cầu hold'}] as const).map(item=><Pressable key={item.id} onPress={()=>setAction(item.id)} style={[styles.role,action===item.id&&styles.roleOn]}><Text style={[styles.roleText,action===item.id&&styles.roleTextOn]}>{item.label}</Text></Pressable>)}</View>
          <Action label="Công bố quyết định" onPress={() => void submitDecision()}/>
          {selected.status === 'appealed' ? <Action label="Review kháng nghị" secondary onPress={() => void reviewAppeal()}/> : null}
          <Text style={styles.note}>Support không tự phán quyết chuyên môn, thay hồ sơ hoặc thực thi hoàn tiền/chi trả. Biện pháp chỉ tạo yêu cầu tới nhóm có thẩm quyền.</Text>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText,multiline=false}:{label:string;value:string;onChangeText:(value:string)=>void;multiline?:boolean}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} multiline={multiline} style={[styles.input,multiline&&styles.multiline]}/></View>}
function Action({label,onPress,secondary=false}:{label:string;onPress:()=>void;secondary?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary]}><Text style={[styles.actionText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},roleCard:{backgroundColor:'#E7F6EE',borderRadius:18,padding:12},roleLabel:{color:'#526D63',fontFamily:'LatoBold',fontSize:11,marginBottom:8},roles:{flexDirection:'row',flexWrap:'wrap',gap:6},role:{paddingHorizontal:10,paddingVertical:8,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},roleOn:{backgroundColor:green,borderColor:green},roleText:{color:'#526D63',fontFamily:'LatoRegular',fontSize:11},roleTextOn:{color:'#fff',fontFamily:'LatoBold'},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:10},caseRow:{minHeight:60,flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderBottomColor:'#EFF3EF',paddingVertical:10},caseTitle:{color:ink,fontFamily:'LatoBold',fontSize:13},muted:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,marginTop:4},chevron:{color:'#A1B1A7',fontSize:24},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13,lineHeight:21,marginTop:10},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},multiline:{minHeight:80,paddingTop:10,textAlignVertical:'top'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:12},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
