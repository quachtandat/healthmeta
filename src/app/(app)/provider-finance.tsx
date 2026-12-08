import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Role = 'finance' | 'reviewer' | 'executor' | 'doctor';
type Payout = { gross: number; fee: number; net: number; eligible: boolean; payeeVerified: boolean; hold: boolean; holdReason: string; version: number; destination: { name: string; bank: string; last4: string } | null; proposal: { id: string; version: number } | null; approved: boolean; payout: 'none' | 'processing' | 'unknown' | 'paid' | 'failed'; reference: string };
type Ledger = { matched: boolean; adjusted: boolean; adjustmentReason: string; adjustmentReference: string };
type Stage = 'overview' | 'ledger' | 'discrepancy' | 'payee' | 'proposal' | 'approval' | 'payout' | 'statement';
const defaults: Payout = { gross: 240000, fee: 40000, net: 200000, eligible: true, payeeVerified: false, hold: false, holdReason: '', version: 1, destination: null, proposal: null, approved: false, payout: 'none', reference: '' };
const defaultLedger: Ledger = { matched: false, adjusted: false, adjustmentReason: '', adjustmentReference: 'SOURCE-DEMO-001' };
const keyFor = (id: string) => 'HEALMATA_PROVIDER_FINANCE_' + id;
const green = '#167C70'; const ink = '#334844';

export default function ProviderFinanceScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [role, setRole] = useState<Role>('finance');
  const [stage, setStage] = useState<Stage>('overview');
  const [payout, setPayout] = useState<Payout>(defaults);
  const [ledger, setLedger] = useState<Ledger>(defaultLedger);
  const [payeeName, setPayeeName] = useState('CINDY HOA');
  const [bank, setBank] = useState('Ngân hàng mẫu A');
  const [last4, setLast4] = useState('2468');
  const [evidence, setEvidence] = useState('VERIFY-DEMO-001');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(keyFor(account));
      if (raw) { const value = JSON.parse(raw) as { payout?: Payout; ledger?: Ledger }; setPayout({ ...defaults, ...value.payout }); setLedger({ ...defaultLedger, ...value.ledger }); }
    } catch { setPayout(defaults); setLedger(defaultLedger); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const persist = async (nextPayout: Payout, nextLedger = ledger) => {
    setPayout(nextPayout); setLedger(nextLedger);
    await SecureStore.setItemAsync(keyFor(account), JSON.stringify({ payout: nextPayout, ledger: nextLedger }));
  };
  const requireRole = (required: Role) => {
    if (role !== required) { setError('Thao tác này cần vai trò ' + roleLabel(required) + '.'); return false; }
    if (!__DEV__) { setError('Công cụ Finance chỉ khả dụng trong môi trường kiểm thử.'); return false; }
    setError(''); return true;
  };
  const matchLedger = async () => {
    if (!requireRole('finance')) return;
    await persist(payout, { ...ledger, matched: true });
  };
  const adjustLedger = async () => {
    if (!requireRole('finance')) return;
    if (!ledger.adjustmentReason.trim() || !ledger.adjustmentReference.trim()) { setError('Nhập tham chiếu bằng chứng và lý do điều chỉnh.'); return; }
    await persist({ ...payout, version: payout.version + 1, approved: false, proposal: null }, { ...ledger, adjusted: true });
  };
  const verifyPayee = async () => {
    if (!requireRole('finance')) return;
    if (!/^\\d{4}$/.test(last4) || !payeeName.trim() || !evidence.trim()) { setError('Cần đối chiếu tên, bằng chứng và 4 số cuối tài khoản hợp lệ.'); return; }
    await persist({ ...payout, payeeVerified: true, destination: { name: payeeName.trim(), bank, last4 }, version: payout.version + 1, proposal: null, approved: false });
  };
  const toggleHold = async () => {
    if (!requireRole('finance')) return;
    const hold = !payout.hold;
    if (hold && !payout.holdReason.trim()) { setError('Nhập lý do hold trước khi đặt giữ.'); return; }
    await persist({ ...payout, hold, version: payout.version + 1, proposal: null, approved: false });
  };
  const createProposal = async () => {
    if (!requireRole('finance')) return;
    if (!payout.eligible || !payout.payeeVerified || payout.hold || !ledger.matched) { setError('Cần đủ điều kiện dịch vụ, khớp nguồn, xác minh đích nhận và không bị hold.'); return; }
    await persist({ ...payout, proposal: { id: 'PROPOSAL-042', version: payout.version }, approved: false });
  };
  const approve = async () => {
    if (!requireRole('reviewer')) return;
    if (!payout.proposal || payout.proposal.version !== payout.version || payout.hold || !payout.payeeVerified) { setError('Đề nghị không còn hợp lệ hoặc chưa đủ điều kiện. Finance cần chuẩn bị lại.'); return; }
    await persist({ ...payout, approved: true });
  };
  const execute = async (result: 'processing' | 'unknown') => {
    if (!requireRole('executor')) return;
    if (!payout.proposal || !payout.approved || payout.proposal.version !== payout.version || payout.hold || !payout.payeeVerified) { setError('Cần đề nghị đúng phiên bản đã được duyệt, đích nhận hợp lệ và không bị hold.'); return; }
    await persist({ ...payout, payout: result, reference: 'PAYOUT-' + Date.now() });
  };
  const poll = async () => {
    if (!requireRole('executor')) return;
    if (payout.payout !== 'processing' && payout.payout !== 'unknown') { setError('Không có lệnh chi đang chờ tra cứu.'); return; }
    await persist({ ...payout, payout: 'paid' });
  };
  const roleLabel = (value: Role) => value === 'finance' ? 'Finance · Chuẩn bị' : value === 'reviewer' ? 'Finance · Phê duyệt' : value === 'executor' ? 'Finance · Thực hiện chi' : 'Bác sĩ';
  const statusLabel = payout.payout === 'paid' ? 'Đã xác minh chi thành công' : payout.payout === 'processing' ? 'Đang xử lý' : payout.payout === 'unknown' ? 'Chưa rõ kết quả · cần tra cứu' : payout.payout === 'failed' ? 'Thất bại' : 'Chưa thực hiện';
  const headerTitle = stage === 'overview' ? 'Khoản phải trả' : stage === 'ledger' ? 'Sổ và đối soát' : stage === 'discrepancy' ? 'Xử lý sai lệch' : stage === 'payee' ? 'Xác minh đích nhận' : stage === 'proposal' ? 'Chuẩn bị đề nghị chi' : stage === 'approval' ? 'Phê duyệt đề nghị chi' : stage === 'payout' ? 'Thực hiện chi' : 'Sao kê của bác sĩ';

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'overview' ? router.back() : setStage('overview')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{headerTitle}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.roleCard}><Text style={styles.roleLabel}>Vai trò mô phỏng</Text><View style={styles.roles}>{(['finance','reviewer','executor','doctor'] as Role[]).map(item=><Pressable key={item} onPress={()=>{setRole(item);setError('');setStage(item==='doctor'?'statement':'overview')}} style={[styles.role,role===item&&styles.roleOn]}><Text style={[styles.roleText,role===item&&styles.roleTextOn]}>{item==='finance'?'Chuẩn bị':item==='reviewer'?'Phê duyệt':item==='executor'?'Thực hiện':'Bác sĩ'}</Text></Pressable>)}</View></View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'overview' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Đủ điều kiện chi trả?</Text>
          <Info label="Tham chiếu" value="PAYABLE-042"/><Info label="Nhà cung cấp" value="BS. Cindy Hoa"/><Info label="Dịch vụ" value={payout.eligible?'Đủ điều kiện ghi nhận':'Chưa đủ điều kiện'}/><Info label="Gross" value="240.000 đ"/><Info label="Phí nền tảng" value="40.000 đ"/><Info label="Net phải trả" value="200.000 đ"/><Info label="Hold" value={payout.hold?'Đang hold':'Không'}/><Info label="Phiên bản" value={String(payout.version)}/><Info label="Bên nhận" value={payout.payeeVerified?'Đã xác minh đích nhận':'Chưa xác minh'}/><Info label="Đề nghị" value={payout.proposal?.id || 'Chưa tạo'}/><Info label="Phê duyệt" value={payout.approved?'Đã duyệt phiên bản hiện tại':'Chưa duyệt'}/><Info label="Chi trả" value={statusLabel}/>
          <Action label="Sổ và đối soát" onPress={() => setStage('ledger')}/><Action label="Xác minh bên nhận" secondary onPress={() => setStage('payee')}/><Action label="Chuẩn bị đề nghị chi" onPress={() => setStage('proposal')}/><Action label="Phê duyệt đề nghị" secondary onPress={() => setStage('approval')}/><Action label="Thực hiện chi" secondary onPress={() => setStage('payout')}/>
        </View>}
        {stage === 'ledger' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Đối soát kỳ 27/10/2026</Text><Status label={ledger.matched?'Đã khớp nguồn':'Chờ đối chiếu'}/><Info label="Giao dịch nguồn" value="PAY-DEMO-042"/><Info label="Nhận từ khách" value="240.000 đ"/><Info label="Khoản phải trả" value="200.000 đ"/><Info label="Phí nền tảng" value="40.000 đ"/><Info label="Tổng phân bổ" value="240.000 đ"/><Text style={styles.note}>Sổ cân bằng chưa chứng minh đã khớp nguồn thanh toán. Bút toán điều chỉnh được ghi thêm, không sửa lịch sử.</Text><Action label="Đối chiếu và xác nhận nguồn" onPress={() => void matchLedger()}/><Action label="Xử lý sai lệch" secondary onPress={() => setStage('discrepancy')}/>
        </View>}
        {stage === 'discrepancy' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Sai lệch nguồn đối soát</Text><Info label="Mã sai lệch" value="DIFF-001"/><Info label="Số tiền" value="10.000 đ"/><Info label="Trạng thái" value={ledger.adjusted?'Đã ghi bút toán điều chỉnh':'Chưa xử lý'}/><Field label="Tham chiếu bằng chứng" value={ledger.adjustmentReference} onChangeText={value=>setLedger(current=>({...current,adjustmentReference:value}))}/><Field label="Lý do và cặp bút toán" value={ledger.adjustmentReason} onChangeText={value=>setLedger(current=>({...current,adjustmentReason:value}))} multiline/><Action label="Ghi thêm bút toán điều chỉnh" onPress={() => void adjustLedger()}/>
        </View>}
        {stage === 'payee' && <View style={styles.card}>
          <Text style={styles.cardTitle}>BS. Cindy Hoa</Text><Field label="Tên chủ tài khoản" value={payeeName} onChangeText={setPayeeName}/><Field label="Ngân hàng" value={bank} onChangeText={setBank}/><Field label="4 số cuối tài khoản" value={last4} onChangeText={setLast4} keyboardType="number-pad"/><Field label="Tham chiếu bằng chứng" value={evidence} onChangeText={setEvidence}/><Text style={styles.note}>Không lưu số tài khoản đầy đủ. Chỉ hiển thị thông tin đã che và trạng thái xác minh mô phỏng.</Text><Action label="Xác nhận đích nhận" onPress={() => void verifyPayee()}/>
        </View>}
        {stage === 'proposal' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Đề nghị chi PAYABLE-042</Text><Info label="Gross" value="240.000 đ"/><Info label="Phí" value="40.000 đ"/><Info label="Net" value="200.000 đ"/><Info label="Đích nhận" value={payout.destination?'•••• '+payout.destination.last4:'Chưa xác minh'}/><Info label="Ledger" value={ledger.matched?'Đã đối chiếu':'Chưa đối chiếu'}/><Info label="Hold" value={payout.hold?'Đang hold':'Không'}/><Field label="Lý do hold (nếu cần)" value={payout.holdReason} onChangeText={value=>setPayout(current=>({...current,holdReason:value}))}/><Action label={payout.hold?'Gỡ hold':'Đặt hold'} secondary onPress={() => void toggleHold()}/><Action label="Tạo đề nghị chi phiên bản hiện tại" onPress={() => void createProposal()}/><Text style={styles.note}>Người chuẩn bị không tự phê duyệt hoặc thực hiện chi.</Text>
        </View>}
        {stage === 'approval' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Kiểm tra phiên bản trước duyệt</Text><Info label="Đề nghị" value={payout.proposal?.id || 'Chưa có'}/><Info label="Phiên bản đề nghị" value={payout.proposal?.version ? String(payout.proposal.version) : '—'}/><Info label="Phiên bản khoản phải trả" value={String(payout.version)}/><Info label="Người chuẩn bị" value="Finance · Chuẩn bị"/><Info label="Đích nhận" value={payout.destination?'•••• '+payout.destination.last4:'Chưa xác minh'}/><Action label={payout.approved?'Đã phê duyệt':'Phê duyệt đúng phiên bản'} onPress={() => void approve()} disabled={payout.approved}/><Text style={styles.note}>Duyệt là authorization cho phạm vi cụ thể, chưa thực thi chuyển tiền.</Text>
        </View>}
        {stage === 'payout' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Thực hiện chi trả</Text><Info label="Đề nghị" value={payout.proposal?.id || 'Chưa có'}/><Info label="Số tiền" value="200.000 đ"/><Info label="Đích nhận" value={payout.destination?'•••• '+payout.destination.last4:'Chưa xác minh'}/><Info label="Phê duyệt" value={payout.approved?'Đã duyệt':'Chưa duyệt'}/><Info label="Trạng thái" value={statusLabel}/><Info label="Tham chiếu payout" value={payout.reference || 'Chưa có'}/><Action label="Gửi lệnh chi (mô phỏng)" onPress={() => void execute('processing')}/><Action label="Kết quả chưa rõ" secondary onPress={() => void execute('unknown')}/><Action label="Tra cứu cùng tham chiếu" ghost onPress={() => void poll()}/><Text style={styles.note}>Không có lệnh chuyển tiền thật. Retry không tạo lệnh chi mới trong bản mô phỏng.</Text>
        </View>}
        {stage === 'statement' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Sao kê kỳ 27/10/2026</Text><Info label="Phiên tư vấn" value="HM-2810-042"/><Info label="Gross" value="240.000 đ"/><Info label="Phí nền tảng" value="40.000 đ"/><Info label="Net" value="200.000 đ"/><Info label="Tình trạng chi" value={statusLabel}/><Info label="Tham chiếu" value={payout.reference || 'Chưa có'}/><Action label="Phản ánh khoản đối soát này" secondary onPress={() => router.push('/support')}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function roleLabel(role:Role){return role==='finance'?'Finance · Chuẩn bị':role==='reviewer'?'Finance · Phê duyệt':role==='executor'?'Finance · Thực hiện chi':'Bác sĩ'}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Field({label,value,onChangeText,multiline=false,keyboardType}:{label:string;value:string;onChangeText:(value:string)=>void;multiline?:boolean;keyboardType?:'default'|'number-pad'}){return <View><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} multiline={multiline} keyboardType={keyboardType} style={[styles.input,multiline&&styles.multiline]}/></View>}
function Action({label,onPress,secondary=false,ghost=false,disabled=false}:{label:string;onPress:()=>void;secondary?:boolean;ghost?:boolean;disabled?:boolean}){return <Pressable disabled={disabled} onPress={onPress} style={[styles.action,secondary&&styles.secondary,ghost&&styles.ghost,disabled&&styles.disabled]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Status({label}:{label:string}){return <View style={styles.status}><Text style={styles.statusText}>{label}</Text></View>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},roleCard:{backgroundColor:'#E7F6EE',borderRadius:18,padding:12},roleLabel:{color:'#526D63',fontFamily:'LatoBold',fontSize:11,marginBottom:8},roles:{flexDirection:'row',flexWrap:'wrap',gap:6},role:{paddingHorizontal:10,paddingVertical:8,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},roleOn:{backgroundColor:green,borderColor:green},roleText:{color:'#526D63',fontFamily:'LatoRegular',fontSize:11},roleTextOn:{color:'#fff',fontFamily:'LatoBold'},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:10},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},action:{minHeight:47,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},ghost:{backgroundColor:'transparent'},disabled:{opacity:0.45},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},multiline:{minHeight:80,paddingTop:10,textAlignVertical:'top'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:12},status:{alignSelf:'flex-start',backgroundColor:'#FFF3D6',borderRadius:13,paddingHorizontal:10,paddingVertical:6,marginBottom:8},statusText:{color:green,fontFamily:'LatoBold',fontSize:12},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
