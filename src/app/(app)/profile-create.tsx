import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AuthCard, authPalette } from '../../features/auth/components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../../features/auth/components/AuthFlowControls';
import { profileApi } from '../../features/auth/api/profileApi';
import { authStore } from '../../features/auth/stores/authStore';
import { showAppToast } from '../../components/AppToast';

const green = '#167C70';

export default function CreatePatientProfileScreen() {
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh');
  const [showTimezones, setShowTimezones] = useState(false);
  const [saving, setSaving] = useState(false);

  const create = async () => {
    const name = displayName.trim();
    if (!name || name.length > 255) {
      showAppToast('Vui lòng nhập tên hồ sơ (tối đa 255 ký tự).');
      return;
    }
    if (!authStore.getState().currentUser) {
      showAppToast('Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.');
      router.replace('/login');
      return;
    }
    setSaving(true);
    try {
      await profileApi.create({ display_name: name, timezone });
      showAppToast('Đã tạo hồ sơ bệnh nhân.');
      router.replace('/personal');
    } catch (error) {
      showAppToast(error instanceof Error ? error.message : 'Không thể tạo hồ sơ. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppScreenHeader variant="compact">
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable>
        <Text style={styles.title}>Tạo hồ sơ bệnh nhân</Text>
        <View style={{ width: 34 }} />
      </AppScreenHeader>
      <View style={styles.content}>
        <AuthCard>
          <Text style={styles.heading}>Tạo hồ sơ mới</Text>
          <Text style={styles.description}>Mỗi hồ sơ giúp bạn quản lý thông tin chăm sóc sức khỏe riêng biệt.</Text>
          <AuthField label="Tên hiển thị" value={displayName} onChangeText={setDisplayName} placeholder="Ví dụ: Nguyễn Văn A" autoCapitalize="words" editable={!saving} maxLength={255} />
          <Text style={styles.label}>Múi giờ chăm sóc</Text>
          <Pressable disabled={saving} style={styles.select} onPress={() => setShowTimezones((visible) => !visible)}>
            <Text style={styles.selectText}>{timezone === 'Asia/Ho_Chi_Minh' ? 'Việt Nam · UTC+07:00' : 'Singapore · UTC+08:00'}<Text style={styles.chevron}>   ⌄</Text></Text>
          </Pressable>
          {showTimezones ? <View style={styles.options}>
            <Pressable onPress={() => { setTimezone('Asia/Ho_Chi_Minh'); setShowTimezones(false); }} style={styles.option}><Text style={styles.selectText}>Việt Nam · UTC+07:00</Text></Pressable>
            <Pressable onPress={() => { setTimezone('Asia/Singapore'); setShowTimezones(false); }} style={styles.option}><Text style={styles.selectText}>Singapore · UTC+08:00</Text></Pressable>
          </View> : null}
          <AuthPrimaryButton label={saving ? 'Đang tạo hồ sơ…' : 'Lưu hồ sơ'} onPress={() => void create()} disabled={saving} />
          <AuthPrimaryButton label="Hủy" variant="link" onPress={() => router.back()} disabled={saving} />
        </AuthCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5FBF7' },
  back: { color: green, fontSize: 34, lineHeight: 38 },
  title: { color: '#244C3B', fontFamily: 'LatoBold', fontSize: 18 },
  content: { padding: 18, paddingTop: 10 },
  heading: { color: '#244C3B', fontFamily: 'LatoBold', fontSize: 19, marginBottom: 8 },
  description: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginBottom: 18 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 7 },
  select: { minHeight: 47, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#DFE9E3', backgroundColor: '#FFFFFF', marginBottom: 16 },
  selectText: { color: authPalette.ink, fontFamily: 'LatoRegular', fontSize: 15 },
  chevron: { color: authPalette.muted },
  options: { marginTop: -8, marginBottom: 12, padding: 6, backgroundColor: '#F5F8F6', borderRadius: 12 },
  option: { paddingHorizontal: 10, paddingVertical: 12 },
});
