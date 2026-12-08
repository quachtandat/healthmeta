import { useCallback, useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type ReminderSettings = { preference: boolean; permission: boolean; scheduled: boolean; device: string; updatedAt: string };
const defaults: ReminderSettings = { preference: false, permission: false, scheduled: false, device: 'iPhone của tôi', updatedAt: '' };
const keyFor = (id: string) => 'HEALMATA_REMINDERS_' + id;
const green = '#167C70'; const ink = '#334844';

export default function ReminderDevicesScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [settings, setSettings] = useState(defaults);

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(keyFor(account));
      setSettings(raw ? { ...defaults, ...JSON.parse(raw) as Partial<ReminderSettings> } : defaults);
    } catch { setSettings(defaults); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const choose = async (device: string) => {
    const next = { ...settings, device, scheduled: false, updatedAt: new Date().toISOString() };
    setSettings(next);
    await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next));
    router.replace('/reminders');
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>Thiết bị nhận nhắc</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Thiết bị của bạn</Text>
          <Device label="iPhone của tôi" selected={settings.device === 'iPhone của tôi'} onPress={() => void choose('iPhone của tôi')} />
          <Device label="iPad ở nhà · Chưa kết nối" selected={settings.device === 'iPad ở nhà'} onPress={() => void choose('iPad ở nhà')} />
        </View>
        <Text style={styles.note}>Máy cũ offline có thể còn request nhắc local. Chọn thiết bị mới sẽ đánh dấu request cần cập nhật; bản mẫu không xác nhận đã hủy request trên thiết bị cũ.</Text>
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Device({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){return <Pressable accessibilityRole="button" onPress={onPress} style={styles.device}><View style={{flex:1}}><Text style={styles.deviceName}>{label}</Text><Text style={styles.muted}>{selected?'Đang chọn':'Chọn làm thiết bị nhận'}</Text></View><View style={[styles.radio,selected&&styles.radioOn]}>{selected?<View style={styles.dot}/>:null}</View></Pressable>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:28},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:12},device:{minHeight:66,flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderBottomColor:'#EFF3EF',paddingVertical:10},deviceName:{color:ink,fontFamily:'LatoBold',fontSize:14},muted:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,marginTop:4},radio:{width:22,height:22,borderRadius:12,borderWidth:1.5,borderColor:'#B8C9BF',alignItems:'center',justifyContent:'center'},radioOn:{borderColor:green},dot:{width:12,height:12,borderRadius:6,backgroundColor:green},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:14}});
