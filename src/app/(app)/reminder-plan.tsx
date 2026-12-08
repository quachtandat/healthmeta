import { useCallback, useState } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule } from '../../features/medications/medicationApi';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type ReminderSettings = { preference: boolean; permission: boolean; scheduled: boolean; device: string; updatedAt: string };
const defaults: ReminderSettings = { preference: false, permission: false, scheduled: false, device: 'iPhone của tôi', updatedAt: '' };
const keyFor = (id: string) => 'HEALMATA_REMINDERS_' + id;
const green = '#167C70'; const ink = '#334844';

export default function ReminderPlanScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [settings, setSettings] = useState(defaults);
  const [schedule, setSchedule] = useState<MedicationSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [raw, result] = await Promise.all([
        SecureStore.getItemAsync(keyFor(account)),
        medicationApi.list(account, 'ACTIVE'),
      ]);
      setSettings(raw ? { ...defaults, ...JSON.parse(raw) as Partial<ReminderSettings> } : defaults);
      setSchedule(result.items[0] ?? null);
    } catch (cause) {
      setError((cause as Error).message || 'Không tải được trạng thái lịch nhắc.');
    } finally { setLoading(false); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const update = async () => {
    const next = { ...settings, scheduled: Boolean(settings.preference && settings.permission && schedule), updatedAt: new Date().toISOString() };
    setSettings(next);
    await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next));
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>Trạng thái lịch nhắc</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? <ActivityIndicator color={green}/> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{schedule ? 'Lần dùng ' + (schedule.recurrence.local_times.join(', ') || '—') : 'Chưa có lịch thuốc đang hoạt động'}</Text>
          <Info label="Nguồn" value={schedule ? 'Lịch ' + schedule.medication_name + ' · v' + schedule.version : 'Không có lịch nguồn'} />
          <Info label="Tùy chọn trong app" value={settings.preference ? 'Đã bật' : 'Đã tắt'} />
          <Info label="Quyền thông báo" value={settings.permission ? 'Được cho phép trong mô phỏng' : 'Chưa cho phép'} />
          <Info label="Thiết bị" value={settings.device} />
          <Info label="Đặt request" value={settings.scheduled ? 'Đã đặt trên thiết bị mẫu' : 'Chưa cập nhật'} />
          <Info label="Đã hiển thị" value="Chưa có bằng chứng" />
          <Info label="Đã mở" value="Chỉ biết khi bạn mở" />
          <Action label="Cập nhật lịch nhắc" onPress={() => void update()} />
          <Action label="Mở lần dùng thuốc" secondary onPress={() => router.push('/medication-log')} />
        </View>
        <Text style={styles.note}>Mở lời nhắc chỉ điều hướng đến lần dùng. Người dùng vẫn phải tự xác nhận riêng trong màn hình ghi nhận thuốc.</Text>
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Action({label,onPress,secondary=false}:{label:string;onPress:()=>void;secondary?:boolean}){return <Pressable onPress={onPress} style={[styles.action,secondary&&styles.secondary]}><Text style={[styles.actionText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:28},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:12},info:{minHeight:40,flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:14},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
