import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi } from '../../features/medications/medicationApi';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type ReminderSettings = { preference: boolean; permission: boolean; scheduled: boolean; device: string; updatedAt: string };
const defaults: ReminderSettings = { preference: false, permission: false, scheduled: false, device: 'iPhone của tôi', updatedAt: '' };
const keyFor = (id: string) => 'HEALMATA_REMINDERS_' + id;
const green = '#167C70';
const ink = '#334844';

export default function RemindersScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [settings, setSettings] = useState<ReminderSettings>(defaults);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(keyFor(account));
      setSettings(raw ? { ...defaults, ...JSON.parse(raw) as Partial<ReminderSettings> } : defaults);
    } catch {
      setSettings(defaults);
    } finally {
      setLoading(false);
    }
  }, [account]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persist = async (next: ReminderSettings) => {
    setSettings(next);
    await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next));
  };

  const togglePreference = (enabled: boolean) => {
    const next = { ...settings, preference: enabled, scheduled: enabled ? settings.scheduled : false, updatedAt: new Date().toISOString() };
    void persist(next);
    if (enabled && !settings.permission) {
      Alert.alert(
        'Nhận lời nhắc từ HealMata?',
        'Thông báo dùng nội dung riêng tư tối thiểu. Bạn vẫn có thể xem và ghi nhận thuốc khi không bật thông báo.',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Cho phép trong bản mẫu', onPress: () => void persist({ ...next, permission: true }) },
        ],
      );
    }
  };

  const checkPermission = () => {
    if (!__DEV__) {
      Alert.alert('Chưa tích hợp quyền thông báo', 'Ứng dụng hiện chưa tích hợp API thông báo của hệ điều hành.');
      return;
    }
    Alert.alert(
      'Quyền thông báo',
      'Đây là trạng thái mô phỏng theo prototype, chưa phải quyền hệ điều hành thật.',
      [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Cho phép trong bản mẫu', onPress: () => void persist({ ...settings, permission: true, updatedAt: new Date().toISOString() }) },
      ],
    );
  };

  const updateSchedule = async () => {
    if (!settings.preference) {
      Alert.alert('Chưa bật tùy chọn', 'Hãy bật tùy chọn nhắc trong ứng dụng trước.');
      return;
    }
    if (!settings.permission) {
      checkPermission();
      return;
    }
    if (!__DEV__) {
      Alert.alert('Chưa tích hợp lịch thông báo', 'Ứng dụng hiện chưa có bộ lập lịch thông báo hệ điều hành.');
      return;
    }
    try {
      const schedules = await medicationApi.list(account, 'ACTIVE');
      if (!schedules.items.length) {
        Alert.alert('Chưa có lịch thuốc', 'Hãy tạo ít nhất một lịch thuốc đang hoạt động trước khi cập nhật lời nhắc.');
        return;
      }
      await persist({ ...settings, scheduled: true, updatedAt: new Date().toISOString() });
      Alert.alert('Đã cập nhật bản mẫu', 'Request nhắc được đánh dấu đã đặt cho lịch thuốc hiện tại trong dữ liệu mô phỏng. Điều này không chứng minh thông báo đã hiển thị trên thiết bị.');
    } catch (cause) {
      Alert.alert('Chưa cập nhật được', (cause as Error).message || 'Không đọc được lịch thuốc nguồn.');
    }
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable>
          <Text style={styles.title}>Lời nhắc thuốc</Text>
          <Pressable accessibilityRole="button" onPress={() => Alert.alert('Trợ giúp HealMata', 'Tùy chọn trong app, quyền hệ điều hành và request nhắc là các trạng thái riêng biệt.')} style={styles.help}><Text style={styles.helpText}>?</Text></Pressable>
          <LanguagePicker placement="home" />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Nhắc nhẹ để bạn dễ theo dõi</Text>
            <View style={styles.preferenceRow}>
              <View style={styles.copy}>
                <Text style={styles.label}>Tùy chọn nhắc trong app</Text>
                <Text style={styles.muted}>Bật hoặc tắt nhắc thuốc cho tài khoản này</Text>
              </View>
              <Switch value={settings.preference} onValueChange={togglePreference} trackColor={{ false: '#DCE9E2', true: '#81D5B6' }} thumbColor={settings.preference ? green : '#F5F5F5'} />
            </View>
            <Info label="Quyền thông báo" value={settings.permission ? 'Được cho phép trong mô phỏng' : 'Chưa cho phép'} />
            <Info label="Thiết bị nhận" value={settings.device} />
            <Info label="Kết quả đặt nhắc" value={settings.scheduled ? 'Request mẫu đã đặt' : 'Chưa đặt / cần cập nhật'} />
            {loading ? <Text style={styles.muted}>Đang tải trạng thái…</Text> : null}
            {!settings.permission
              ? <Action label="Kiểm tra quyền thông báo" secondary onPress={checkPermission} />
              : <Action label="Cập nhật lịch nhắc" onPress={updateSchedule} />}
            <Action label="Xem trạng thái lịch nhắc" secondary onPress={() => router.push('/reminder-plan')} />
            <Action label="Quản lý thiết bị nhận" ghost onPress={() => router.push('/reminder-devices')} />
          </View>
          <Text style={styles.note}>Bật tùy chọn trong app và đặt request chưa chứng minh bạn đã nhìn thấy thông báo. Mở lời nhắc cũng không tự xác nhận đã dùng thuốc.</Text>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>;
}
function Action({ label, onPress, secondary = false, ghost = false }: { label: string; onPress: () => void; secondary?: boolean; ghost?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.action, secondary && styles.secondary, ghost && styles.ghost]}><Text style={[styles.actionText, (secondary || ghost) && styles.secondaryText]}>{label}</Text></Pressable>;
}
const styles = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 10 },
  back: { color: green, fontSize: 34, lineHeight: 38 }, title: { flex: 1, color: ink, fontFamily: 'LatoBold', fontSize: 20 },
  help: { width: 27, height: 27, borderWidth: 1.4, borderColor: green, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  helpText: { color: green, fontFamily: 'LatoBold', fontSize: 15 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 28 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', padding: 18, marginBottom: 14 },
  cardTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 },
  preferenceRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EFF3EF', paddingVertical: 10 },
  copy: { flex: 1 }, label: { color: '#526D63', fontFamily: 'LatoBold', fontSize: 14 }, muted: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 4 },
  info: { minHeight: 43, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  infoLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20 },
  infoValue: { flex: 1.3, color: ink, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, textAlign: 'right' },
  action: { minHeight: 48, borderRadius: 15, backgroundColor: green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 11 },
  actionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14, textAlign: 'center' },
  secondary: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE9E2' },
  ghost: { backgroundColor: 'transparent' },
  secondaryText: { color: '#526D63' },
  note: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, paddingHorizontal: 4 },
});
