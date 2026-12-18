import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet,
  Switch, Text, View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { LineIcon } from '../../components/LineIcon';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { ApiClientError } from '../../services/apiClient';
import { reminderApi, type ReminderPreference } from '../../features/settings/api/reminderApi';
import { colors } from '../../theme';

type ReminderView = 'settings' | 'result';
export default function RemindersScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const { language } = useLanguage();
  const en = language === 'en';
  const profileId = user?.profileId || '';
  const profileName = user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi');
  const [view, setView] = useState<ReminderView>('settings');
  const [permissionInfoVisible, setPermissionInfoVisible] = useState(false);
  const [preference, setPreference] = useState<ReminderPreference | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedAt, setSavedAt] = useState('');

  const applyPreference = (value: ReminderPreference) => {
    setPreference(value);
    setEnabled(value.enabled);
  };

  const load = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      setError(en ? 'No active health profile was found.' : 'Không tìm thấy hồ sơ sức khỏe đang sử dụng.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      applyPreference(await reminderApi.getPreferences(profileId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (en ? 'Could not load reminder settings.' : 'Không tải được cài đặt nhắc nhở.'));
    } finally {
      setLoading(false);
    }
  }, [en, profileId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    if (!preference || !profileId) return;
    setSaving(true);
    setError('');
    try {
      const updated = await reminderApi.updatePreferences(profileId, {
        enabled,
        // Preserve legacy API values; these options are outside the approved Flow 08 UI.
        lead_time_minutes: preference.lead_time_minutes,
        snooze_minutes: preference.snooze_minutes,
        quiet_hours_start: preference.quiet_hours_start,
        quiet_hours_end: preference.quiet_hours_end,
        channels: preference.channels,
        expected_version: preference.version,
      });
      applyPreference(updated);
      setSavedAt(new Date().toLocaleTimeString(en ? 'en-US' : 'vi-VN', { hour: '2-digit', minute: '2-digit' }));
      setView('result');
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.code === 'VERSION_CONFLICT') {
        await load();
        Alert.alert(en ? 'Settings updated elsewhere' : 'Cài đặt đã thay đổi', en ? 'The latest server settings have been reloaded. Review and save again.' : 'Đã tải cài đặt mới nhất từ máy chủ. Vui lòng kiểm tra và lưu lại.');
      } else {
        setError(cause instanceof Error ? cause.message : (en ? 'Could not save reminder settings.' : 'Không lưu được cài đặt nhắc nhở.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (view === 'result') setView('settings');
    else router.back();
  };

  const title = view === 'result'
    ? (en ? 'Reminder setup result' : 'Kết quả đặt nhắc')
    : (en ? 'Reminder settings' : 'Cài đặt lời nhắc');

  const StatusRow = ({ label, value, detail }: { label: string; value: string; detail?: string }) => (
    <View style={styles.statusRow}>
      <View style={styles.statusDot} />
      <View style={styles.statusCopy}>
        <Text style={styles.statusLabel}>{label}</Text>
        <Text style={styles.statusValue}>{value}</Text>
        {detail ? <Text style={styles.statusDetail}>{detail}</Text> : null}
      </View>
    </View>
  );

  return <SafeAreaView style={styles.safe} edges={[]}>
    <AppScreenHeader variant="compact">
      <Pressable accessibilityRole="button" onPress={goBack} style={styles.backButton}>
        <LineIcon name="chevron" size={20} color={colors.brand} style={{ transform: [{ rotate: '180deg' }] }} />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <LanguagePicker placement="home" />
    </AppScreenHeader>

    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.eyebrowRow}>
        <Text style={styles.screenCode}>HM-SCR-18</Text>
        <Text style={styles.profileTag}>{profileName} · {en ? 'Profile owner' : 'Chủ hồ sơ'}</Text>
      </View>

      {loading ? <ActivityIndicator color={colors.brand} style={styles.loading} /> : null}

      {!loading && view === 'settings' ? <>
        <AppCard variant="flat" style={styles.card}>
          <Text style={styles.title}>{en ? 'Reminder settings' : 'Cài đặt lời nhắc'}</Text>
          <Text style={styles.description}>{en ? 'Choose how the app prepares medication reminders for this profile.' : 'Tùy chỉnh cách ứng dụng chuẩn bị lời nhắc uống thuốc cho hồ sơ này.'}</Text>
          {preference ? <>
            <View style={styles.switchRow}>
              <View style={styles.copy}>
                <Text style={styles.label}>{en ? 'Medication reminders' : 'Nhắc thuốc trong ứng dụng'}</Text>
                <Text style={styles.hint}>{en ? 'Turn app reminders on or off.' : 'Bật hoặc tắt tùy chọn nhắc thuốc trong ứng dụng.'}</Text>
              </View>
              <Switch value={enabled} onValueChange={(next) => { setEnabled(next); if (next) setPermissionInfoVisible(true); }} trackColor={{ false: '#D9E5DF', true: '#A8DCCB' }} thumbColor={enabled ? colors.brand : '#FFFFFF'} />
            </View>

            <Pressable onPress={() => setPermissionInfoVisible(true)} style={styles.permissionLink}>
              <View style={styles.permissionIcon}><LineIcon name="bell" size={17} color={colors.brand} /></View>
              <View style={styles.permissionCopy}>
                <Text style={styles.permissionTitle}>{en ? 'Operating-system permission' : 'Quyền thông báo trên thiết bị'}</Text>
                <Text style={styles.hint}>{en ? 'App preference and device permission are separate.' : 'Tùy chọn app và quyền trên thiết bị là hai trạng thái riêng.'}</Text>
              </View>
              <LineIcon name="chevron" size={17} color={colors.textMuted} />
            </Pressable>

            <Pressable disabled={saving} onPress={() => void save()} style={[styles.saveButton, saving && styles.disabled]}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{en ? 'Save reminder preference' : 'Lưu tùy chọn nhắc'}</Text>}
            </Pressable>
            <Text style={styles.version}>{en ? 'Server version' : 'Phiên bản máy chủ'}: {preference.version}</Text>
          </> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        </AppCard>
        <Text style={styles.footnote}>{en ? 'App preference, operating-system permission, scheduled request and a notification actually seen are separate results.' : 'Tùy chọn app, quyền hệ điều hành, request đã đặt và việc hiển thị thông báo là các trạng thái riêng.'}</Text>
      </> : null}


      {!loading && view === 'result' ? <AppCard variant="flat" style={styles.card}>
        <View style={styles.resultHeader}>
          <View style={styles.resultIcon}><LineIcon name="bell" size={25} color={colors.brand} /></View>
          <View style={styles.resultHeading}>
            <Text style={styles.title}>{en ? 'Reminder preferences saved' : 'Đã lưu tùy chọn lời nhắc'}</Text>
            <Text style={styles.description}>{en ? 'Saved to your HealMata account' : 'Đã lưu lên tài khoản HealMata'}{savedAt ? ' · ' + savedAt : ''}</Text>
          </View>
        </View>
        <StatusRow label={en ? 'App preference' : 'Tùy chọn trong app'} value={enabled ? (en ? 'Enabled' : 'Đã bật') : (en ? 'Disabled' : 'Đã tắt')} detail={en ? 'Saved from this screen.' : 'Đã lưu từ màn hình cài đặt.'} />
        <StatusRow label={en ? 'Operating-system permission' : 'Quyền hệ điều hành'} value={en ? 'Not verified' : 'Chưa xác minh'} detail={en ? 'This screen does not request OS permission.' : 'Màn hình này chưa yêu cầu quyền từ hệ điều hành.'} />
        <StatusRow label={en ? 'Scheduled request' : 'Request đã đặt'} value={en ? 'Not confirmed' : 'Chưa xác nhận'} detail={en ? 'Local notification scheduling is not connected yet.' : 'Chưa kết nối chức năng lên lịch thông báo cục bộ.'} />
        <StatusRow label={en ? 'Notification display' : 'Hiển thị thông báo'} value={en ? 'Unknown' : 'Chưa xác định'} detail={en ? 'The app cannot confirm that a notification was displayed or seen.' : 'Ứng dụng chưa có bằng chứng xác nhận thông báo đã hiển thị hoặc được nhìn thấy.'} />
        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>{en ? 'Next step' : 'Bước tiếp theo'}</Text>
          <Text style={styles.infoText}>{en ? 'Turning reminders off does not stop the medication schedule. Opening or dismissing a reminder does not record medication as taken.' : 'Tắt lời nhắc không dừng lịch thuốc. Mở hoặc bỏ thông báo không tự động ghi nhận đã uống thuốc.'}</Text>
        </View>
        <Pressable onPress={() => setView('settings')} style={styles.textButton}>
          <Text style={styles.textButtonLabel}>{en ? 'Back to reminder settings' : 'Quay lại cài đặt lời nhắc'}</Text>
        </Pressable>
      </AppCard> : null}
    </ScrollView>

    <Modal visible={permissionInfoVisible} transparent animationType="fade" onRequestClose={() => setPermissionInfoVisible(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.permissionModal}>
          <View style={styles.modalIcon}><LineIcon name="bell" size={24} color={colors.brand} /></View>
          <Text style={styles.modalTitle}>{en ? 'Allow notifications' : 'Giải thích quyền thông báo'}</Text>
          <Text style={styles.modalBody}>{en ? 'Turning reminders on in HealMata only saves your app preference. Notification permission is controlled separately in your device settings.' : 'Bật lời nhắc trong HealMata chỉ lưu tùy chọn của ứng dụng. Quyền thông báo được quản lý riêng trong cài đặt thiết bị.'}</Text>
          <Text style={styles.modalBody}>{en ? 'A permission grant does not confirm that a reminder request has been scheduled or that a notification was displayed.' : 'Được cấp quyền không đồng nghĩa request nhắc đã được đặt hoặc thông báo đã hiển thị.'}</Text>
          <Pressable onPress={() => { setPermissionInfoVisible(false); void Linking.openSettings().catch(() => Alert.alert(en ? 'Settings unavailable' : 'Không mở được cài đặt', en ? 'Open your device settings and find HealMata notifications.' : 'Vui lòng mở Cài đặt thiết bị và tìm quyền thông báo của HealMata.')); }} style={styles.saveButton}>
            <Text style={styles.saveText}>{en ? 'Open device settings' : 'Mở cài đặt thiết bị'}</Text>
          </Pressable>
          <Pressable onPress={() => setPermissionInfoVisible(false)} style={styles.textButton}>
            <Text style={styles.textButtonLabel}>{en ? 'Not now' : 'Để sau'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  backButton: { width: 38, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 18 },
  content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 30 },
  eyebrowRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  screenCode: { color: colors.brand, fontFamily: 'LatoBold', fontSize: 11, letterSpacing: 0.7 },
  profileTag: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 11 },
  card: { padding: 18, borderRadius: 22 },
  title: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 20, lineHeight: 28 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginTop: 5, marginBottom: 16 },
  loading: { marginVertical: 22 },
  switchRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, paddingVertical: 10 },
  copy: { flex: 1, paddingRight: 12 },
  label: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20 },
  hint: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 3 },
  permissionLink: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, marginTop: 15 },
  permissionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceSoft, justifyContent: 'center', alignItems: 'center' },
  permissionCopy: { flex: 1 },
  permissionTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14 },
  saveButton: { minHeight: 49, borderRadius: 14, backgroundColor: colors.brand, justifyContent: 'center', alignItems: 'center', marginTop: 18, paddingHorizontal: 16 },
  saveText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
  version: { color: colors.textSecondary, fontFamily: 'LatoRegular', fontSize: 11, marginTop: 10, textAlign: 'right' },
  error: { color: colors.danger, fontFamily: 'LatoRegular', backgroundColor: colors.errorSurface, borderRadius: 11, padding: 12, marginTop: 14 },
  footnote: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 4, marginTop: 12 },
  infoBox: { backgroundColor: colors.surfaceSoft, borderRadius: 13, padding: 13, marginTop: 17 },
  infoTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 13 },
  infoText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 5 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  resultIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  resultHeading: { flex: 1 },
  statusRow: { flexDirection: 'row', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  statusDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#D49B39', marginTop: 5, marginRight: 11 },
  statusCopy: { flex: 1 },
  statusLabel: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12 },
  statusValue: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14, marginTop: 3 },
  statusDetail: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  textButton: { alignItems: 'center', paddingVertical: 14 },
  textButtonLabel: { color: colors.brand, fontFamily: 'LatoBold', fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(14, 35, 29, 0.42)', justifyContent: 'center', padding: 22 },
  permissionModal: { backgroundColor: colors.surface, borderRadius: 22, padding: 21 },
  modalIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  modalTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 19, lineHeight: 26 },
  modalBody: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginTop: 11 },
  disabled: { opacity: 0.55 },
});