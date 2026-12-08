import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi } from '../../features/medications/medicationApi';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Booking = {
  id: string; status: 'pending'|'confirmed'|'cancelled'; doctorIndex: number; patient: string; date: string; slot: string; version: number;
  packet: { shared: boolean; version: number; scope: string[] };
  session: { status: 'waiting'|'connected'|'interrupted'|'ended'; mic: boolean; camera: boolean; serviceConfirmed: boolean };
  document: { status: 'draft'|'published'; version: number; title: string; body: string; amendments: string[] };
};
type Stage = 'agenda'|'packet'|'session'|'document'|'review'|'statement';
const keyFor = (id: string) => 'HEALMATA_APPOINTMENT_' + id;
const green = '#167C70'; const ink = '#334844';
const doctors = ['BS. Cindy Hoa','BS. Laura Kim','BS. Chris Tan'];

export default function DoctorConsoleScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [booking, setBooking] = useState<Booking | null>(null);
  const [healthCount, setHealthCount] = useState(0);
  const [medicineName, setMedicineName] = useState('—');
  const [stage, setStage] = useState<Stage>('agenda');
  const [title, setTitle] = useState('Tóm tắt buổi tư vấn');
  const [body, setBody] = useState('Ghi lại nội dung trao đổi trong buổi tư vấn theo mẫu.');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [raw, health, schedules] = await Promise.all([
        SecureStore.getItemAsync(keyFor(account)),
        SecureStore.getItemAsync('HEALMATA_HEALTH_' + account),
        medicationApi.list(account).catch(() => ({ items: [] })),
      ]);
      const next = raw ? JSON.parse(raw) as Booking : null;
      setBooking(next);
      setHealthCount(health ? (JSON.parse(health) as unknown[]).length : 0);
      setMedicineName(schedules.items[0]?.medication_name || 'Không có lịch thuốc');
      if (next?.document) { setTitle(next.document.title); setBody(next.document.body); }
    } catch { setBooking(null); setError('Không tải được lịch được phân công.'); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persist = async (next: Booking) => { setBooking(next); await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next)); };
  const join = async () => {
    if (!booking || booking.status !== 'confirmed') { setError('Chỉ lịch đã xác nhận mới có thể tham gia.'); return; }
    if (!booking.packet.shared) { setError('Chưa có packet được chia sẻ cho phiên này.'); return; }
    if (!__DEV__) { setError('Kênh phiên thật chưa được tích hợp.'); return; }
    await persist({ ...booking, session: { ...booking.session, status: 'connected' } });
    setStage('session');
  };
  const reconnect = async () => {
    if (!booking) return;
    await persist({ ...booking, session: { ...booking.session, status: booking.session.status === 'interrupted' ? 'connected' : 'interrupted' } });
  };
  const leave = async () => {
    if (!booking) return;
    await persist({ ...booking, session: { ...booking.session, status: 'ended' } });
    setStage('document');
  };
  const confirmService = async () => {
    if (!booking || booking.session.status !== 'ended') { setError('Chỉ xác nhận dịch vụ sau khi phiên kết thúc.'); return; }
    Alert.alert('Xác nhận dịch vụ đã thực hiện?', 'Kết thúc kết nối và xác nhận dịch vụ là hai trạng thái riêng.', [
      { text: 'Quay lại', style: 'cancel' },
      { text: 'Xác nhận', onPress: () => void persist({ ...booking, session: { ...booking.session, serviceConfirmed: true } }) },
    ]);
  };
  const saveDraft = async () => {
    if (!booking || !title.trim() || !body.trim()) { setError('Nhập tiêu đề và nội dung tài liệu.'); return; }
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API lưu tài liệu bác sĩ.'); return; }
    await persist({ ...booking, document: { ...booking.document, title: title.trim(), body: body.trim() } });
    setStage('review');
  };
  const publish = async () => {
    if (!booking || !__DEV__) return;
    const previous = booking.document.status === 'published' ? [...booking.document.amendments, booking.document.body] : booking.document.amendments;
    await persist({ ...booking, document: { title: title.trim(), body: body.trim(), status: 'published', version: booking.document.version + 1, amendments: previous } });
    setStage('document');
  };
  const toggleMedia = async (key: 'mic'|'camera') => {
    if (!booking) return;
    await persist({ ...booking, session: { ...booking.session, [key]: !booking.session[key] } });
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'agenda' ? router.back() : setStage('agenda')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{stage==='agenda'?'Lịch tư vấn của bác sĩ':stage==='packet'?'Packet người được tư vấn':stage==='session'?'Phiên tư vấn · Bác sĩ':stage==='document'||stage==='review'?'Tài liệu và kết quả dịch vụ':'Sao kê của tôi'}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'agenda' && <View style={styles.card}>
          <Text style={styles.cardTitle}>28 tháng 10</Text>
          {booking?.status === 'confirmed' ? <>
            <Status label="Lịch đã xác nhận"/>
            <Info label="Người được tư vấn" value={booking.patient}/><Info label="Lịch" value={booking.id}/><Info label="Giờ" value={booking.date+' · '+booking.slot}/><Info label="Dữ liệu chuẩn bị" value={booking.packet.shared?'Có packet được chia sẻ':'Chưa có packet'}/>
            <Action label="Xem dữ liệu được chia sẻ" onPress={() => setStage('packet')}/><Action label="Kiểm tra và tham gia phiên" secondary onPress={() => setStage('session')}/>
            <Action label="Tài liệu tư vấn" ghost onPress={() => setStage('document')}/><Action label="Sao kê của tôi" secondary onPress={() => setStage('statement')}/>
          </> : <Text style={styles.note}>Chưa có lịch được phân công hoặc lịch hiện tại chưa được xác nhận.</Text>}
        </View>}
        {stage === 'packet' && booking && <View style={styles.card}>
          {!booking.packet.shared ? <Text style={styles.note}>Chưa có quyền xem packet. Người dùng chưa chia sẻ hoặc đã thu hồi. Bác sĩ vẫn có thể kiểm tra lịch được phân công.</Text> : <>
            <Text style={styles.cardTitle}>{booking.patient} · Packet v{booking.packet.version}</Text>
            <Status label="Trong phạm vi buổi tư vấn"/>
            <Info label="Phạm vi" value={booking.packet.scope.map(x=>x==='health'?'Sức khỏe':x==='medicine'?'Thuốc':'Báo cáo').join(', ')}/>
            <Info label="Lịch" value={booking.id}/>
            {booking.packet.scope.includes('health')?<Info label="Bản ghi sức khỏe trên thiết bị" value={String(healthCount)}/>:null}
            {booking.packet.scope.includes('medicine')?<Info label="Lịch thuốc được chia sẻ" value={medicineName}/>:null}
            {booking.packet.scope.includes('report')?<Info label="Báo cáo snapshot" value="Kiểm tra trong phạm vi được chia sẻ"/>:null}
            <Text style={styles.note}>Chỉ xem dữ liệu thuộc packet và lịch này. Không tự mở toàn bộ hồ sơ gia đình hoặc dữ liệu ngoài quyền.</Text>
            <Action label="Tham gia phiên tư vấn" onPress={() => setStage('session')}/>
          </>}
        </View>}
        {stage === 'session' && booking && <View style={styles.card}>
          <Text style={styles.cardTitle}>Sẵn sàng tham gia</Text>
          <Info label="Lịch" value={booking.id}/><Info label="Người được tư vấn" value={booking.patient}/><Info label="Phiên" value={booking.session.status}/>
          <Toggle label="Micro" value={booking.session.mic} onChange={() => void toggleMedia('mic')}/><Toggle label="Camera" value={booking.session.camera} onChange={() => void toggleMedia('camera')}/>
          {booking.session.status==='connected'||booking.session.status==='interrupted'?<><View style={styles.video}><Text style={styles.videoIcon}>◉</Text><Text style={styles.videoText}>{booking.session.status==='interrupted'?'Kết nối gián đoạn · đang chờ nối lại':'Đang kết nối · phiên tư vấn'}</Text></View><Action label="Mô phỏng gián đoạn / Nối lại" secondary onPress={() => void reconnect()}/><Action label="Kết thúc kết nối" danger onPress={() => void leave()}/></>:<Action label="Tham gia phiên đã phân công" onPress={() => void join()}/>}
          <Text style={styles.note}>Phiên mô phỏng không thu âm hoặc thu hình. Rời phòng không tự xác nhận dịch vụ đã hoàn tất.</Text>
        </View>}
        {stage === 'document' && booking && <View style={styles.card}>
          <Text style={styles.cardTitle}>Kết quả dịch vụ</Text><Status label={booking.session.serviceConfirmed?'Đã xác nhận hoàn tất':'Chờ xác nhận'}/><Text style={styles.note}>Xác nhận dịch vụ tách riêng với kết thúc kết nối và công bố tài liệu.</Text>
          <Action label="Xác nhận dịch vụ đã thực hiện" secondary onPress={() => void confirmService()}/>
          <Text style={styles.cardTitle}>Tài liệu tư vấn</Text><Status label={booking.document.status==='published'?'Đã công bố · v'+booking.document.version:'Bản nháp'}/>
          <Field label="Tiêu đề" value={title} onChangeText={setTitle}/><Field label="Nội dung tư vấn" value={body} onChangeText={setBody} multiline/>
          {booking.document.status==='published'?<Text style={styles.note}>Có {booking.document.amendments.length} phiên bản cũ được bảo lưu. Khi hiệu chỉnh, nội dung cũ không bị ghi đè.</Text>:null}
          <Action label="Lưu nháp và xem lại" onPress={() => void saveDraft()}/><Action label="Sao kê của tôi" secondary onPress={() => setStage('statement')}/>
        </View>}
        {stage === 'review' && booking && <View style={styles.card}>
          <Text style={styles.cardTitle}>Review bản hiện tại để công bố</Text><Info label="Lịch" value={booking.id}/><Info label="Người được tư vấn" value={booking.patient}/><Info label="Tiêu đề" value={title}/><Text style={styles.description}>{body}</Text><Text style={styles.note}>Chỉ công bố nội dung đã được review. Công bố tài liệu không tự xác nhận dịch vụ hoặc thay đổi thuốc.</Text><Action label="Công bố phiên bản" onPress={() => void publish()}/><Action label="Quay lại chỉnh sửa" secondary onPress={() => setStage('document')}/>
        </View>}
        {stage === 'statement' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Sao kê của tôi</Text><Info label="Phiên tư vấn" value={booking?.id || 'Chưa có'}/><Info label="Gross" value="240.000 đ"/><Info label="Phí nền tảng" value="40.000 đ"/><Info label="Net" value="200.000 đ"/><Info label="Tình trạng chi" value="Xem trạng thái trong cổng Finance mô phỏng"/><Action label="Phản ánh khoản đối soát này" secondary onPress={() => router.push('/support')}/><Action label="Mở sao kê" onPress={() => router.push('/provider-finance')}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText,multiline=false}:{label:string;value:string;onChangeText:(value:string)=>void;multiline?:boolean}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} multiline={multiline} style={[styles.input,multiline&&styles.multiline]}/></View>}
function Action({label,onPress,secondary=false,danger=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;danger?:boolean;ghost?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary,danger&&styles.danger,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:()=>void}){return <Pressable onPress={onChange} style={styles.toggleRow}><Text style={styles.toggleLabel}>{label}</Text><View style={[styles.checkbox,value&&styles.checkboxOn]}>{value?<Text style={styles.check}>✓</Text>:null}</View></Pressable>}
function Status({label}:{label:string}){return <View style={styles.status}><Text style={styles.statusText}>{label}</Text></View>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:10},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:10},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:14,lineHeight:22,marginVertical:10},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},multiline:{minHeight:110,paddingTop:10,textAlignVertical:'top'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},danger:{backgroundColor:'#A63D3D'},ghost:{backgroundColor:'transparent'},status:{alignSelf:'flex-start',backgroundColor:'#E5F5EE',borderRadius:13,paddingHorizontal:10,paddingVertical:6,marginBottom:8},statusText:{color:green,fontFamily:'LatoBold',fontSize:12},toggleRow:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#EFF3EF'},toggleLabel:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13},checkbox:{width:22,height:22,borderRadius:6,borderWidth:1.5,borderColor:'#B8C9BF',alignItems:'center',justifyContent:'center'},checkboxOn:{backgroundColor:green,borderColor:green},check:{color:'#fff',fontSize:14},video:{height:190,backgroundColor:'#DCECE4',borderRadius:18,alignItems:'center',justifyContent:'center',marginVertical:12},videoIcon:{fontSize:48,color:green},videoText:{color:ink,fontFamily:'LatoBold',fontSize:13,marginTop:8},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
