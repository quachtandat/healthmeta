import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi } from '../../features/medications/medicationApi';
import { listPendingOperations } from '../../features/medications/pendingOperations';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type ExportJob = { id: string; status: 'processing' | 'ready'; scope: string; from: string; to: string; cutoff: string };
type DeleteJob = { id: string; status: 'processing' | 'complete'; createdAt: string };
type Stage = 'menu' | 'export-form' | 'export-review' | 'export-status' | 'delete-review' | 'delete-confirm' | 'delete-status';
const green = '#167C70'; const ink = '#334844'; const prototypeDate = '2026-10-27';
const exportKey = (id: string) => 'HEALMATA_EXPORT_JOB_' + id;
const deleteKey = (id: string) => 'HEALMATA_DELETE_JOB_' + id;
const healthKey = (id: string) => 'HEALMATA_HEALTH_' + id;
const receiptsKey = (id: string) => 'HEALMATA_MEDICATION_RECEIPTS_' + id;

export default function DataPrivacyScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [stage, setStage] = useState<Stage>('menu');
  const [scope, setScope] = useState('Tất cả dữ liệu của tôi');
  const [from, setFrom] = useState('2026-10-01');
  const [to, setTo] = useState(prototypeDate);
  const [confirmation, setConfirmation] = useState('');
  const [exportJob, setExportJob] = useState<ExportJob | null>(null);
  const [deleteJob, setDeleteJob] = useState<DeleteJob | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [rawExport, rawDelete] = await Promise.all([
        SecureStore.getItemAsync(exportKey(account)),
        SecureStore.getItemAsync(deleteKey(account)),
      ]);
      setExportJob(rawExport ? JSON.parse(rawExport) as ExportJob : null);
      setDeleteJob(rawDelete ? JSON.parse(rawDelete) as DeleteJob : null);
    } catch { setError('Không đọc được trạng thái yêu cầu trên thiết bị.'); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const startExport = () => {
    setError('');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) {
      setError('Khoảng ngày chưa hợp lệ.');
      return;
    }
    setStage('export-review');
  };

  const confirmExport = async () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API tạo yêu cầu xuất dữ liệu.'); return; }
    const pending = await listPendingOperations(account);
    if (pending.length) {
      setError('Có thao tác chỉ lưu trên thiết bị chưa đồng bộ. Tệp xuất từ dữ liệu đã được máy chủ chấp nhận sẽ không bao gồm các thao tác này.');
    }
    const job: ExportJob = { id: 'EXP-20261027', status: 'processing', scope, from, to, cutoff: '27/10/2026 · 09:41' };
    setExportJob(job);
    await SecureStore.setItemAsync(exportKey(account), JSON.stringify(job));
    setStage('export-status');
  };

  const pollExport = async () => {
    if (!exportJob) return;
    const ready = { ...exportJob, status: 'ready' as const };
    setExportJob(ready);
    await SecureStore.setItemAsync(exportKey(account), JSON.stringify(ready));
  };

  const shareExport = async () => {
    if (!exportJob || exportJob.status !== 'ready') return;
    try {
      const [rawHealth, rawReceipts, schedules, pending] = await Promise.all([
        SecureStore.getItemAsync(healthKey(account)),
        SecureStore.getItemAsync(receiptsKey(account)),
        medicationApi.list(account),
        listPendingOperations(account),
      ]);
      const includeMedication = exportJob.scope !== 'Sức khỏe';
      const includeHealth = exportJob.scope !== 'Thuốc và ghi nhận';
      const healthRecords = rawHealth ? JSON.parse(rawHealth) as Array<{ date?: string }> : [];
      const receiptRecords = rawReceipts ? JSON.parse(rawReceipts) as Array<{ date?: string }> : [];
      const payload = {
        owner: user?.fullName || 'HealMata',
        account: user?.email || '',
        scope: exportJob.scope,
        range: { from: exportJob.from, to: exportJob.to },
        cutoff: exportJob.cutoff,
        timezone: 'Asia/Ho_Chi_Minh',
        medicationSchedules: includeMedication ? schedules.items.filter(item => item.recurrence.start_date <= exportJob.to && (!item.recurrence.end_date || item.recurrence.end_date >= exportJob.from)) : [],
        medicationReceipts: includeMedication ? receiptRecords.filter(item => !item.date || (item.date >= exportJob.from && item.date <= exportJob.to)) : [],
        healthRecords: includeHealth ? healthRecords.filter(item => !item.date || (item.date >= exportJob.from && item.date <= exportJob.to)) : [],
        localPendingOperationsExcluded: pending.length,
        note: 'Dữ liệu Frontend tại thời điểm tạo. Thao tác chỉ lưu trên máy và chưa được máy chủ chấp nhận không nằm trong tệp xuất.',
      };
      await Share.share({ title: 'HealMata - Dữ liệu của tôi', message: JSON.stringify(payload, null, 2) });
    } catch (cause) {
      setError((cause as Error).message || 'Không thể chia sẻ dữ liệu.');
    }
  };

  const requestDeletion = async () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API tiếp nhận yêu cầu xóa tài khoản.'); return; }
    if (confirmation.trim() !== 'XOA') { setError('Hãy nhập đúng XOA để xác nhận.'); return; }
    const job: DeleteJob = { id: 'DEL-001', status: 'processing', createdAt: new Date().toISOString() };
    setDeleteJob(job);
    await SecureStore.setItemAsync(deleteKey(account), JSON.stringify(job));
    setStage('delete-status');
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'menu' ? router.back() : setStage('menu')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>Dữ liệu và tài khoản</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {stage === 'menu' && <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Bạn quản lý dữ liệu của mình</Text>
            <Text style={styles.description}>Xuất dữ liệu gốc không yêu cầu gói Plus. Yêu cầu xóa tài khoản là quy trình riêng, không giống đăng xuất.</Text>
            <Action label="Xuất dữ liệu gốc" onPress={() => { setError(''); setStage('export-form'); }} />
            <Action label="Yêu cầu xóa tài khoản" danger onPress={() => { setError(''); setStage('delete-review'); }} />
          </View>
          {exportJob ? <View style={styles.card}><Text style={styles.cardTitle}>Yêu cầu xuất gần đây</Text><Info label="Mã yêu cầu" value={exportJob.id}/><Info label="Trạng thái" value={exportJob.status === 'ready' ? 'Tệp mẫu đã sẵn sàng' : 'Đang tạo tệp'}/><Action label="Xem trạng thái" secondary onPress={() => setStage('export-status')}/></View> : null}
          {deleteJob ? <View style={styles.card}><Text style={styles.cardTitle}>Yêu cầu xóa gần đây</Text><Info label="Mã yêu cầu" value={deleteJob.id}/><Info label="Trạng thái" value={deleteJob.status === 'complete' ? 'Hoàn tất theo phạm vi mẫu' : 'Đã tiếp nhận · Đang xử lý'}/><Action label="Theo dõi yêu cầu" secondary onPress={() => setStage('delete-status')}/></View> : null}
        </>}
        {stage === 'export-form' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Chọn phạm vi xuất</Text>
          {['Tất cả dữ liệu của tôi', 'Thuốc và ghi nhận', 'Sức khỏe'].map(option => <Choice key={option} label={option} selected={scope === option} onPress={() => setScope(option)}/>)}
          <Text style={styles.label}>Từ ngày (YYYY-MM-DD)</Text><TextInput value={from} onChangeText={setFrom} style={styles.input}/>
          <Text style={styles.label}>Đến ngày (YYYY-MM-DD)</Text><TextInput value={to} onChangeText={setTo} style={styles.input}/>
          <Info label="Định dạng" value="JSON"/>
          <Action label="Xem lại yêu cầu xuất" onPress={startExport}/>
        </View>}
        {stage === 'export-review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Tạo tệp dữ liệu?</Text>
          <Info label="Chủ dữ liệu" value={user?.fullName || 'HealMata'}/>
          <Info label="Phạm vi" value={scope}/>
          <Info label="Khoảng ngày" value={from + ' → ' + to}/>
          <Info label="Định dạng" value="JSON"/>
          <Info label="Mốc dữ liệu" value="27/10/2026 · 09:41"/>
          <Text style={styles.note}>Dữ liệu chỉ lưu trên máy, chưa đồng bộ, sẽ không có trong dữ liệu xuất từ máy chủ. Bản tải/chia sẻ ra ngoài app do bạn tự quản lý.</Text>
          <Action label="Xác nhận tạo tệp" onPress={() => void confirmExport()}/>
          <Action label="Quay lại" secondary onPress={() => setStage('export-form')}/>
        </View>}
        {stage === 'export-status' && <View style={styles.card}>
          <Text style={styles.cardTitle}>{exportJob?.status === 'ready' ? 'Tệp mẫu đã sẵn sàng' : 'Đang tạo tệp'}</Text>
          <Info label="Yêu cầu" value={exportJob?.id || 'EXP-20261027'}/>
          <Info label="Dữ liệu tại mốc" value={exportJob?.cutoff || '27/10/2026 · 09:41'}/>
          <Info label="Định dạng" value="JSON"/>
          <Action label="Kiểm tra trạng thái" secondary onPress={() => void pollExport()} />
          <Action label="Chia sẻ / lưu JSON" onPress={() => void shareExport()} />
          <Action label="Tạo yêu cầu khác" ghost onPress={() => setStage('export-form')}/>
        </View>}
        {stage === 'delete-review' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xem lại trước khi gửi</Text>
          <Text style={styles.description}>Yêu cầu dành cho tài khoản {user?.fullName || 'đang đăng nhập'}. Các bước xử lý dữ liệu được theo dõi riêng.</Text>
          <Info label="Phiên đăng nhập" value="Có thể bị khóa khi yêu cầu được tiếp nhận hợp lệ"/>
          <Info label="Chia sẻ gia đình" value="Thu hồi quyền liên quan theo chính sách"/>
          <Info label="Lịch và nhắc" value="Ngừng công việc tương lai theo chính sách"/>
          <Info label="Dữ liệu chờ" value="Không tự gửi sau khi khóa"/>
          <Info label="Tệp đã tải ngoài app" value="Bạn tự quản lý"/>
          <Action label="Xuất dữ liệu trước" secondary onPress={() => setStage('export-form')}/>
          <Action label="Tiếp tục yêu cầu xóa" danger onPress={() => { setConfirmation(''); setStage('delete-confirm'); }}/>
        </View>}
        {stage === 'delete-confirm' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xác nhận yêu cầu xóa</Text>
          <Text style={styles.description}>Nhập XOA để xác nhận có chủ ý. Tiếp nhận yêu cầu chưa có nghĩa mọi kho dữ liệu đã xử lý xong.</Text>
          <Text style={styles.label}>Gõ XOA</Text><TextInput value={confirmation} onChangeText={setConfirmation} autoCapitalize="characters" style={styles.input} placeholder="XOA"/>
          <Action label="Gửi yêu cầu xóa" danger onPress={() => void requestDeletion()}/>
          <Action label="Giữ tài khoản" secondary onPress={() => setStage('menu')}/>
        </View>}
        {stage === 'delete-status' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Yêu cầu {deleteJob?.id || 'DEL-001'}</Text>
          <Info label="Trạng thái" value={deleteJob?.status === 'complete' ? 'Hoàn tất theo phạm vi mẫu' : 'Đã tiếp nhận · Đang xử lý'}/>
          <Info label="Hồ sơ hoạt động" value="Đang chờ xử lý"/>
          <Info label="Dữ liệu sức khỏe" value="Đang chờ xử lý"/>
          <Info label="Kho tệp" value="Đang chờ xử lý"/>
          <Text style={styles.note}>Đây là trạng thái mô phỏng Frontend. Chưa có yêu cầu nào được gửi đến Backend và chưa có dữ liệu nào bị xóa.</Text>
          <Action label="Kiểm tra tiến độ" secondary onPress={() => Alert.alert('Đang chờ xử lý', 'Bản mẫu không tự hoàn tất yêu cầu xóa.')}/>
          <Action label="Trợ giúp" ghost onPress={() => router.push('/help')}/>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Action({label,onPress,secondary=false,danger=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;danger?:boolean;ghost?:boolean}){return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.action,secondary&&styles.secondary,danger&&styles.danger,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Choice({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){return <Pressable accessibilityRole="radio" accessibilityState={{selected}} onPress={onPress} style={styles.choice}><Text style={styles.choiceText}>{label}</Text><View style={[styles.radio,selected&&styles.radioOn]}>{selected?<View style={styles.dot}/>:null}</View></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:14},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:12},description:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13,lineHeight:21,marginBottom:10},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:6},input:{minHeight:46,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular'},info:{minHeight:40,flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14,textAlign:'center'},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},danger:{backgroundColor:'#A63D3D'},ghost:{backgroundColor:'transparent'},choice:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#EFF3EF'},choiceText:{color:ink,fontFamily:'LatoRegular',fontSize:14},radio:{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:'#B8C9BF',alignItems:'center',justifyContent:'center'},radioOn:{borderColor:green},dot:{width:12,height:12,borderRadius:6,backgroundColor:green},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:12},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:12}});
