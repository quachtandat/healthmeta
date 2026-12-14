import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, authPalette } from '../../features/auth/components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../../features/auth/components/AuthFlowControls';
import { authStore } from '../../features/auth/stores/authStore';
import { authFlowDraft } from '../../features/auth/services/authFlowDraft';
import { showAppToast } from '../../components/AppToast';

export default function FirstSetupScreen() {
  const currentUser = authStore.getState().currentUser;
  const [fullName, setFullName] = useState(currentUser?.fullName ?? 'Ngọc Mai');
  const [timezone, setTimezone] = useState(authFlowDraft.timezone || 'Asia/Ho_Chi_Minh');
  const [showTimezones, setShowTimezones] = useState(false);

  const [saving, setSaving] = useState(false);
  const finish = async () => {
    if (!fullName.trim() || fullName.trim().length > 255 || !authStore.getState().currentUser) {
      showAppToast('Vui lòng nhập tên hiển thị (tối đa 255 ký tự).'); return;
    }
    setSaving(true);
    try {
      authFlowDraft.timezone = timezone;
      await authStore.createProfile(fullName.trim(), timezone);
      router.replace('/home');
    } catch (error) {
      showAppToast(error instanceof Error ? error.message : 'Không thể lưu hồ sơ. Vui lòng thử lại.');
    } finally { setSaving(false); }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Để HealMata gọi đúng tên bạn</AuthHeading>
          <AuthField label="Tên hiển thị" value={fullName} onChangeText={setFullName} placeholder="Ngọc Mai" autoCapitalize="words" />
          <Text style={styles.label}>Múi giờ chăm sóc</Text>
          <Pressable style={styles.select} onPress={() => setShowTimezones((visible) => !visible)}>
            <Text style={styles.selectText}>{timezone === 'Asia/Ho_Chi_Minh' ? 'Việt Nam · UTC+07:00' : 'Singapore · UTC+08:00'}<Text style={styles.chevron}>   ⌄</Text></Text>
          </Pressable>
          {showTimezones ? (
            <View style={styles.options}>
              <Pressable onPress={() => { setTimezone('Asia/Ho_Chi_Minh'); authFlowDraft.timezone = 'Asia/Ho_Chi_Minh'; setShowTimezones(false); }} style={styles.option}><Text style={styles.selectText}>Việt Nam · UTC+07:00</Text></Pressable>
              <Pressable onPress={() => { setTimezone('Asia/Singapore'); authFlowDraft.timezone = 'Asia/Singapore'; setShowTimezones(false); }} style={styles.option}><Text style={styles.selectText}>Singapore · UTC+08:00</Text></Pressable>
            </View>
          ) : null}
          <AuthPrimaryButton label={saving ? "Đang lưu..." : "Lưu và tiếp tục"} onPress={() => void finish()} disabled={saving} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 7 },
  select: { minHeight: 47, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#DFE9E3', backgroundColor: '#FFFFFF', marginBottom: 16 },
  selectText: { color: authPalette.ink, fontFamily: 'LatoRegular', fontSize: 16 },
  chevron: { color: authPalette.muted },
  options: { marginTop: -8, marginBottom: 12, padding: 6, backgroundColor: '#F5F8F6', borderRadius: 12 },
  option: { paddingHorizontal: 10, paddingVertical: 12 },
});
