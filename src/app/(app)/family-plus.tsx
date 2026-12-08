import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type PlusState = { status: 'inactive' | 'pending' | 'active' | 'cancelled' | 'refunded'; transaction: string; verified: boolean; renew: boolean; expiresAt: string };
type Stage = 'offer' | 'checkout' | 'manage' | 'restore';
const defaults: PlusState = { status: 'inactive', transaction: '', verified: false, renew: true, expiresAt: '' };
const keyFor = (id: string) => 'HEALMATA_FAMILY_PLUS_' + id;
const green = '#167C70'; const ink = '#334844';

export default function FamilyPlusScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [state, setState] = useState<PlusState>(defaults);
  const [stage, setStage] = useState<Stage>('offer');
  const [receipt, setReceipt] = useState('STORE-DEMO-001');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(keyFor(account));
      setState(raw ? { ...defaults, ...JSON.parse(raw) as Partial<PlusState> } : defaults);
    } catch { setState(defaults); }
    finally { setLoading(false); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persist = async (next: PlusState) => {
    setState(next);
    await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next));
  };
  const buy = async () => {
    if (!__DEV__) { Alert.alert('Chưa mở thanh toán', 'Kênh thanh toán thật chưa được tích hợp hoặc phê duyệt.'); return; }
    await persist({ ...state, status: 'pending', transaction: 'STORE-' + Date.now(), verified: false });
    setStage('manage');
  };
  const verify = async () => {
    if (!__DEV__) { Alert.alert('Chưa xác minh được', 'Backend chưa có API xác minh giao dịch cửa hàng.'); return; }
    if (!state.transaction) { Alert.alert('Chưa có giao dịch', 'Không tìm thấy mã giao dịch để xác minh.'); return; }
    await persist({ ...state, status: 'active', verified: true, renew: true, expiresAt: '27/11/2026' });
  };
  const cancelRenewal = () => Alert.alert('Tắt gia hạn tự động?', 'Bạn vẫn dùng quyền lợi đến hết kỳ đã thanh toán. Hủy gia hạn không tự tạo yêu cầu hoàn tiền.', [
    { text: 'Tiếp tục gia hạn', style: 'cancel' },
    { text: 'Tắt gia hạn', style: 'destructive', onPress: () => void persist({ ...state, status: 'cancelled', renew: false }) },
  ]);
  const restore = async (result: 'found' | 'missing' | 'revoked') => {
    if (!__DEV__) { Alert.alert('Chưa tích hợp khôi phục', 'Backend chưa có API đối soát giao dịch cửa hàng.'); return; }
    const next: PlusState = result === 'found'
      ? { ...state, status: 'active', transaction: receipt, verified: true, renew: true, expiresAt: '27/11/2026' }
      : { ...state, status: result === 'revoked' ? 'refunded' : 'inactive', transaction: receipt, verified: false, renew: false, expiresAt: '' };
    await persist(next);
    setStage('manage');
  };
  const statusText = state.status === 'pending' ? 'Đang xác minh' : state.status === 'active' ? 'Đang hiệu lực' : state.status === 'cancelled' ? 'Đã hủy gia hạn' : state.status === 'refunded' ? 'Giao dịch đã hoàn / thu hồi' : 'Chưa có gói';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'offer' ? router.back() : setStage('offer')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{stage === 'offer' || stage === 'checkout' ? 'Family Plus' : stage === 'restore' ? 'Khôi phục giao dịch' : 'Quản lý Family Plus'}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {stage === 'offer' && <>
          <View style={styles.hero}><Text style={styles.eyebrow}>FAMILY PLUS</Text><Text style={styles.heroTitle}>Thêm góc nhìn cho cả nhà</Text><Text style={styles.description}>Báo cáo và mẫu tổng hợp mở rộng.</Text></View>
          <View style={styles.card}>
            <Text style={styles.price}>59.000 đ <Text style={styles.priceUnit}>/ tháng</Text></Text>
            <Info label="Chu kỳ" value="1 tháng"/>
            <Info label="Gia hạn" value="Tự động nếu chưa hủy"/>
            <Info label="Bắt đầu" value="Sau khi xác minh giao dịch"/>
            <Action label="Xem lại và chọn mua" onPress={() => setStage('checkout')}/>
          </View>
          <View style={styles.card}><Text style={styles.cardTitle}>Các quyền cơ bản luôn có</Text><Text style={styles.description}>Ghi thuốc, nhập sức khỏe, biểu đồ cơ bản và xuất dữ liệu gốc vẫn dùng được. Plus không tự cấp thêm quyền truy cập hồ sơ người thân.</Text><Action label="Quản lý / khôi phục gói" secondary onPress={() => setStage('manage')}/></View>
        </>}
        {stage === 'checkout' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Family Plus · Hàng tháng</Text>
          <Info label="Giá kỳ đầu" value="59.000 đ"/>
          <Info label="Gia hạn tiếp theo" value="27/11/2026 · 59.000 đ"/>
          <Info label="Tài khoản nhận gói" value={user?.fullName || 'Tài khoản hiện tại'}/>
          <Info label="Kênh" value="Mua trong ứng dụng (mô phỏng)"/>
          <Text style={styles.note}>Trong bản mẫu, nút dưới mô phỏng kết quả từ cửa hàng. Không có giao dịch tiền thật và không yêu cầu nhập mật khẩu thanh toán.</Text>
          <Action label="Mô phỏng xác nhận mua" onPress={() => void buy()}/>
          <Action label="Quay lại offer" secondary onPress={() => setStage('offer')}/>
        </View>}
        {stage === 'manage' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Quyền lợi của bạn</Text>
          <View style={[styles.status,state.verified&&styles.statusOn]}><Text style={styles.statusText}>{statusText}</Text></View>
          <Info label="Tham chiếu" value={state.transaction || 'Chưa có'}/>
          <Info label="Quyền lợi" value={state.verified ? 'Được sử dụng đến ' + state.expiresAt : 'Chưa được kích hoạt'}/>
          <Info label="Gia hạn" value={state.renew ? 'Đang bật' : 'Đã tắt'}/>
          {state.status === 'pending' ? <Action label="Kiểm tra trạng thái xác minh" onPress={() => void verify()}/> : null}
          {state.verified ? <Action label="Quản lý gia hạn" secondary onPress={cancelRenewal}/> : <Action label="Xem Family Plus" onPress={() => setStage('offer')}/>}
          <Action label="Khôi phục giao dịch" secondary onPress={() => setStage('restore')}/>
          <Text style={styles.note}>Thanh toán, xác minh giao dịch và cấp quyền lợi là ba trạng thái khác nhau. Bản mẫu không xác nhận giao dịch cửa hàng thật.</Text>
        </View>}
        {stage === 'restore' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Kiểm tra đúng tài khoản</Text>
          <Text style={styles.description}>Chỉ khôi phục giao dịch gắn với tài khoản cửa hàng và tài khoản HealMata tương ứng.</Text>
          <Text style={styles.label}>Mã giao dịch cửa hàng</Text>
          <Text style={styles.receipt}>{receipt}</Text>
          <Action label="Tìm thấy giao dịch hợp lệ (mô phỏng)" onPress={() => void restore('found')}/>
          <Action label="Không có giao dịch" secondary onPress={() => void restore('missing')}/>
          <Action label="Đã hoàn / thu hồi" danger onPress={() => void restore('revoked')}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Action({label,onPress,secondary=false,danger=false}:{label:string;onPress:()=>void;secondary?:boolean;danger?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary,danger&&styles.danger]}><Text style={[styles.actionText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:13},hero:{backgroundColor:'#E7F6EE',padding:20,borderRadius:22},eyebrow:{color:green,fontFamily:'LatoBold',fontSize:11,letterSpacing:1.3},heroTitle:{fontSize:22,color:ink,fontFamily:'LatoBold',marginTop:9},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13,lineHeight:21,marginTop:8},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:12},price:{fontSize:26,color:green,fontFamily:'LatoBold',marginBottom:12},priceUnit:{fontSize:14,color:'#526D63',fontFamily:'LatoRegular'},info:{minHeight:40,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.3,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14,textAlign:'center'},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},danger:{backgroundColor:'#A63D3D'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:12},status:{alignSelf:'flex-start',backgroundColor:'#FFF3D6',paddingHorizontal:11,paddingVertical:7,borderRadius:14,marginBottom:8},statusOn:{backgroundColor:'#E5F5EE'},statusText:{color:green,fontFamily:'LatoBold',fontSize:12},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:10},receipt:{color:ink,fontFamily:'LatoBold',fontSize:15,padding:13,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,marginTop:8}});
