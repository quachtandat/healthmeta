import { useCallback, useMemo, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Category = 'technical' | 'payment' | 'clinical' | 'privacy' | 'general';
type CaseStatus = 'received' | 'review' | 'decided' | 'appealed';
type SupportCase = { id: string; category: Category; reference: string; description: string; attachment: string; status: CaseStatus; version: number; history: string[]; decision: string; action: string; appeal: string };
type Stage = 'list' | 'form' | 'review' | 'detail' | 'supplement' | 'appeal';
const green = '#167C70'; const ink = '#334844'; const keyFor = (id: string) => 'HEALMATA_SUPPORT_CASES_' + id;
const categories: { id: Category; label: string }[] = [{id:'technical',label:'Kết nối / kỹ thuật'},{id:'payment',label:'Thanh toán / hoàn tiền'},{id:'clinical',label:'Nội dung chuyên môn'},{id:'privacy',label:'Riêng tư / dữ liệu'},{id:'general',label:'Khác / chưa rõ'}];

export default function SupportScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [stage, setStage] = useState<Stage>('list');
  const [selectedId, setSelectedId] = useState('');
  const [category, setCategory] = useState<Category>('technical');
  const [reference, setReference] = useState('HM-2810-042');
  const [description, setDescription] = useState('Phiên tư vấn bị gián đoạn, tôi muốn kiểm tra lại kết quả dịch vụ.');
  const [attachment, setAttachment] = useState('');
  const [consent, setConsent] = useState(false);
  const [supplement, setSupplement] = useState('');
  const [appealReason, setAppealReason] = useState('Tôi muốn bổ sung thông tin và đề nghị xem xét lại kết quả.');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [raw, appointmentRaw] = await Promise.all([
        SecureStore.getItemAsync(keyFor(account)),
        SecureStore.getItemAsync('HEALMATA_APPOINTMENT_' + account),
      ]);
      setCases(raw ? JSON.parse(raw) as SupportCase[] : []);
      if (appointmentRaw) {
        const appointment = JSON.parse(appointmentRaw) as { id?: string };
        if (appointment.id) setReference(appointment.id);
      }
    } catch { setError('Không đọc được phản ánh đã lưu.'); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const selected = useMemo(() => cases.find(item => item.id === selectedId) ?? null, [cases, selectedId]);
  const persist = async (next: SupportCase[]) => { setCases(next); await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next)); };
  const startForm = () => { setCategory('technical'); setDescription(''); setAttachment(''); setConsent(false); setError(''); setStage('form'); };
  const review = () => {
    if (!description.trim()) { setError('Hãy mô tả sự việc trước khi gửi.'); return; }
    if (!consent) { setError('Hãy xác nhận đã xem lại nội dung.'); return; }
    setError(''); setStage('review');
  };
  const submit = async () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API tiếp nhận phản ánh.'); return; }
    const item: SupportCase = {
      id: 'CASE-' + Date.now(), category, reference: reference.trim(), description: description.trim(), attachment: attachment.trim(),
      status: 'received', version: 1, history: ['27/10/2026 · Đã tiếp nhận phản ánh'], decision: '', action: 'Chưa có quyết định', appeal: '',
    };
    const next = [item, ...cases];
    await persist(next); setSelectedId(item.id); setStage('detail');
  };
  const addSupplement = async () => {
    if (!selected || !supplement.trim()) { setError('Nhập thông tin bổ sung.'); return; }
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API bổ sung phản ánh.'); return; }
    const next = cases.map(item => item.id === selected.id ? { ...item, version: item.version + 1, history: [...item.history, '27/10/2026 · Bổ sung: ' + supplement.trim()] } : item);
    await persist(next); setSupplement(''); setStage('detail');
  };
  const simulateDecision = async () => {
    if (!selected || !__DEV__) return;
    const next = cases.map(item => item.id === selected.id ? { ...item, status: 'decided' as const, version: item.version + 1, decision: 'Đã ghi nhận phản ánh và chuyển bước xử lý phù hợp.', action: 'Đang chờ thực thi', history: [...item.history, '27/10/2026 · Có quyết định mô phỏng từ bộ phận xử lý'] } : item);
    await persist(next);
  };
  const submitAppeal = async () => {
    if (!selected || !appealReason.trim()) { setError('Nhập lý do kháng nghị.'); return; }
    if (selected.status !== 'decided') { setError('Chỉ có thể kháng nghị sau khi có quyết định.'); return; }
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API kháng nghị.'); return; }
    const next = cases.map(item => item.id === selected.id ? { ...item, status: 'appealed' as const, version: item.version + 1, appeal: appealReason.trim(), history: [...item.history, '27/10/2026 · Đã nhận kháng nghị cho quyết định v' + item.version] } : item);
    await persist(next); setStage('detail');
  };
  const statusLabel = (status: CaseStatus) => status === 'received' ? 'Đã tiếp nhận' : status === 'review' ? 'Đang xem xét' : status === 'decided' ? 'Có quyết định' : 'Đang review kháng nghị';
  const categoryLabel = (value: Category) => categories.find(item => item.id === value)?.label || 'Khác';
  const headerTitle = stage === 'list' ? 'Trợ giúp và phản ánh' : stage === 'form' ? 'Gửi phản ánh' : stage === 'review' ? 'Xem lại phản ánh' : stage === 'detail' ? 'Theo dõi phản ánh' : stage === 'supplement' ? 'Bổ sung thông tin' : 'Kháng nghị quyết định';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'list' ? router.back() : setStage(stage === 'review' ? 'form' : stage === 'detail' ? 'list' : 'detail')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{headerTitle}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'list' && <>
          <View style={styles.card}><Text style={styles.cardTitle}>Chúng tôi có thể hỗ trợ gì?</Text><Text style={styles.description}>Phản ánh là thông tin cần được xem xét, chưa phải kết luận về lỗi hoặc trách nhiệm.</Text><Action label="Gửi phản ánh mới" onPress={startForm}/></View>
          {cases.map(item => <Pressable key={item.id} style={styles.card} onPress={() => { setSelectedId(item.id); setStage('detail'); }}><View style={styles.row}><Text style={styles.cardTitle}>{item.id}</Text><Status label={statusLabel(item.status)}/></View><Text style={styles.muted}>{categoryLabel(item.category)} · {item.reference || 'Không có tham chiếu'}</Text><Text style={styles.link}>Theo dõi ›</Text></Pressable>)}
          <Action label="Trợ giúp về tài khoản" secondary onPress={() => Alert.alert('Trợ giúp', 'Bản mẫu không công bố số điện thoại hoặc SLA chưa được xác nhận.')}/>
        </>}
        {stage === 'form' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Chọn nhóm phản ánh</Text>
          <View style={styles.chips}>{categories.map(item => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.chip,category===item.id&&styles.chipOn]}><Text style={[styles.chipText,category===item.id&&styles.chipTextOn]}>{item.label}</Text></Pressable>)}</View>
          <Field label="Mã lịch / tham chiếu" value={reference} onChangeText={setReference}/>
          <Field label="Mô tả sự việc" value={description} onChangeText={setDescription} multiline/>
          <Field label="Tệp minh chứng (tên tệp trong bản mẫu)" value={attachment} onChangeText={setAttachment} placeholder="Không bắt buộc · ví dụ anh-minh-chung.pdf"/>
          <Toggle label="Tôi đã xem lại nội dung và đồng ý gửi để xử lý" value={consent} onChange={setConsent}/>
          <Action label="Xem lại phản ánh" onPress={review}/>
        </View>}
        {stage === 'review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xem lại phản ánh</Text><Info label="Nhóm" value={categoryLabel(category)}/><Info label="Tham chiếu" value={reference || 'Không có'}/><Info label="Minh chứng" value={attachment || 'Không có tệp'}/><Text style={styles.description}>{description}</Text><Text style={styles.note}>Tiếp nhận phản ánh chưa phải kết luận và chưa tự thay đổi tiền, lịch hoặc tài liệu. Nội dung chỉ được chia sẻ với bộ phận có quyền xử lý.</Text><Action label="Gửi phản ánh" onPress={() => void submit()}/><Action label="Chỉnh sửa" secondary onPress={() => setStage('form')}/>
        </View>}
        {stage === 'detail' && selected && <View style={styles.card}>
          <View style={styles.row}><Text style={styles.cardTitle}>{selected.id}</Text><Status label={statusLabel(selected.status)}/></View>
          <Info label="Nhóm" value={categoryLabel(selected.category)}/><Info label="Tham chiếu" value={selected.reference || 'Không có'}/><Info label="Phiên bản" value={String(selected.version)}/><Info label="Biện pháp" value={selected.action}/>
          <Text style={styles.description}>{selected.description}</Text>
          {selected.attachment ? <Info label="Minh chứng" value={selected.attachment}/> : null}
          {selected.decision ? <View style={styles.decision}><Text style={styles.decisionTitle}>Kết quả xem xét</Text><Text style={styles.description}>{selected.decision}</Text></View> : null}
          <Text style={styles.section}>Lịch sử cập nhật</Text>{selected.history.map((event,index)=><View key={index} style={styles.timeline}><View style={styles.dot}/><Text style={styles.timelineText}>{event}</Text></View>)}
          <Action label="Bổ sung thông tin" secondary onPress={() => { setSupplement(''); setStage('supplement'); }}/>
          {selected.status === 'decided' ? <Action label="Yêu cầu xem xét lại quyết định" onPress={() => setStage('appeal')}/> : null}
          {__DEV__ && selected.status === 'received' ? <Action label="Mô phỏng reviewer có quyết định" ghost onPress={() => void simulateDecision()}/> : null}
          {selected.status === 'appealed' ? <Text style={styles.note}>Kháng nghị đã được ghi nhận trong bản mẫu và đang chờ review.</Text> : null}
        </View>}
        {stage === 'supplement' && selected && <View style={styles.card}><Text style={styles.cardTitle}>Bổ sung cho {selected.id}</Text><Field label="Thông tin bổ sung" value={supplement} onChangeText={setSupplement} multiline/><Text style={styles.note}>Bổ sung là sự kiện/version mới; nội dung đã gửi trước đó không bị xóa.</Text><Action label="Gửi bổ sung" onPress={() => void addSupplement()}/></View>}
        {stage === 'appeal' && selected && <View style={styles.card}><Text style={styles.cardTitle}>Quyết định được yêu cầu xem lại</Text><Info label="Mã ca" value={selected.id}/><Info label="Phiên bản quyết định" value={String(selected.version)}/><Info label="Kết quả" value={selected.decision}/><Field label="Lý do và thông tin mới" value={appealReason} onChangeText={setAppealReason} multiline/><Action label="Gửi kháng nghị" onPress={() => void submitAppeal()}/></View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText,multiline=false,placeholder}:{label:string;value:string;onChangeText:(value:string)=>void;multiline?:boolean;placeholder?:string}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} multiline={multiline} placeholder={placeholder} style={[styles.input,multiline&&styles.multiline]}/></View>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(value:boolean)=>void}){return <Pressable onPress={()=>onChange(!value)} style={styles.toggleRow}><Text style={styles.toggleLabel}>{label}</Text><View style={[styles.checkbox,value&&styles.checkboxOn]}>{value?<Text style={styles.check}>✓</Text>:null}</View></Pressable>}
function Action({label,onPress,secondary=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;ghost?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Status({label}:{label:string}){return <View style={styles.status}><Text style={styles.statusText}>{label}</Text></View>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:9},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13,lineHeight:21,marginTop:8},muted:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,marginTop:5},section:{color:ink,fontFamily:'LatoBold',fontSize:14,marginTop:14,marginBottom:8},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{paddingHorizontal:11,paddingVertical:9,borderRadius:14,borderWidth:1,borderColor:'#DCE9E2'},chipOn:{backgroundColor:'#E5F5EE',borderColor:green},chipText:{color:'#526D63',fontFamily:'LatoRegular',fontSize:12},chipTextOn:{color:green,fontFamily:'LatoBold'},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},multiline:{minHeight:90,paddingTop:10,textAlignVertical:'top'},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},status:{alignSelf:'flex-start',backgroundColor:'#FFF3D6',borderRadius:13,paddingHorizontal:10,paddingVertical:6},statusText:{color:green,fontFamily:'LatoBold',fontSize:11},timeline:{flexDirection:'row',gap:9,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},dot:{width:8,height:8,borderRadius:4,backgroundColor:green,marginTop:5},timelineText:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:12,lineHeight:18},decision:{backgroundColor:'#E5F5EE',borderRadius:14,padding:12,marginTop:12},decisionTitle:{color:green,fontFamily:'LatoBold',fontSize:13},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:11},link:{color:green,fontFamily:'LatoBold',fontSize:13,marginTop:9},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},ghost:{backgroundColor:'transparent'},toggleRow:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:10},toggleLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},checkbox:{width:22,height:22,borderRadius:6,borderWidth:1.5,borderColor:'#B8C9BF',alignItems:'center',justifyContent:'center'},checkboxOn:{backgroundColor:green,borderColor:green},check:{color:'#fff',fontSize:14},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
