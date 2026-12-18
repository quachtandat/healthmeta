import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet,
  Switch, Text, TextInput, View,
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
import { reminderApi, revokeCurrentDevice, type ReminderPreference } from '../../features/settings/api/reminderApi';
import { colors } from '../../theme';

type ReminderView = 'settings' | 'devices' | 'result';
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
  const [leadTime, setLeadTime] = useState('10');
  const [snooze, setSnooze] = useState('10');
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedAt, setSavedAt] = useState('');

  const applyPreference = (value: ReminderPreference) => {
    setPreference(value);
    setEnabled(value.enabled);
    setLeadTime(String(value.lead_time_minutes));
    setSnooze(String(value.snooze_minutes));
    setQuietStart(value.quiet_hours_start || '');
    setQuietEnd(value.quiet_hours_end || '');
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
    const lead = parseMinutes(leadTime);
    const snoozeMinutes = parseMinutes(snooze);
    if (!Number.isInteger(lead) || lead < 0 || !Number.isInteger(snoozeMinutes) || snoozeMinutes < 1) {
      Alert.alert(en ? 'Check reminder timing' : 'Kiểm tra thời gian nhắc', en ? 'Enter whole minutes; lead time must be zero or more and snooze must be at least one minute.' : 'Nhập số phút nguyên; thời gian nhắc trước phải từ 0 trở lên và hoãn nhắc ít nhất 1 phút.');
      return;
    }
    if ((quietStart && !validTime(quietStart)) || (quietEnd && !validTime(quietEnd)) || Boolean(quietStart) !== Boolean(quietEnd)) {
      Alert.alert(en ? 'Check quiet hours' : 'Kiểm tra giờ yên lặng', en ? 'Enter both quiet-hour times in HH:mm format, or leave both empty.' : 'Nhập đủ giờ bắt đầu và kết thúc theo HH:mm, hoặc để trống cả hai.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const updated = await reminderApi.updatePreferences(profileId, {
        enabled,
        lead_time_minutes: lead,
        snooze_minutes: snoozeMinutes,
        quiet_hours_start: quietStart || null,
        quiet_hours_end: quietEnd || null,
        channels: enabled ? (preference.channels.length ? preference.channels : ['LOCAL']) : [],
        expected_version: preference.version,
      });
      applyPreference(updated);
      if (!enabled) await revokeCurrentDevice().catch(() => undefined);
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
    else if (view === 'devices') setView('settings');
    else router.back();
  };

  const title = view === 'devices'
    ? (en ? 'Devices receiving reminders' : 'Thiết bị nhận nhắc')
    : view === 'result'
      ? (en ? 'Reminder setup result' : 'Kết quả đặt nhắc')
      : (en ? 'Reminders' : 'Lời nhắc thuốc');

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
        <Text style={styles.screenCode}>{view === 'devices' ? 'HM-SCR-37' : view === 'result' ? 'HM-SCR-18' : 'HM-SCR-18'}</Text>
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

            <View style={styles.field}>
              <Text style={styles.label}>{en ? 'Remind before dose (minutes)' : 'Nhắc trước giờ uống (phút)'}</Text>
              <TextInput value={leadTime} onChangeText={setLeadTime} keyboardType="number-pad" style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{en ? 'Snooze interval (minutes)' : 'Khoảng hoãn nhắc (phút)'}</Text>
              <TextInput value={snooze} onChangeText={setSnooze} keyboardType="number-pad" style={styles.input} />
            </View>

            <Text style={styles.section}>{en ? 'Quiet hours' : 'Giờ yên lặng'}</Text>
            <Text style={styles.hint}>{en ? 'Leave both empty to disable quiet hours.' : 'Để trống cả hai nếu không dùng giờ yên lặng.'}</Text>
            <View style={styles.timeRow}>
              <View style={styles.timeField}>
                <Text style={styles.label}>{en ? 'From' : 'Từ'}</Text>
                <TextInput value={quietStart} onChangeText={setQuietStart} placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5} style={styles.input} />
              </View>
              <View style={styles.timeField}>
                <Text style={styles.label}>{en ? 'To' : 'Đến'}</Text>
                <TextInput value={quietEnd} onChangeText={setQuietEnd} placeholder="06:00" keyboardType="numbers-and-punctuation" maxLength={5} style={styles.input} />
              </View>
            </View>

            <Pressable onPress={() => setPermissionInfoVisible(true)} style={styles.permissionLink}>
              <View style={styles.permissionIcon}><LineIcon name="bell" size={17} color={colors.brand} /></View>
              <View style={styles.permissionCopy}>
                <Text style={styles.permissionTitle}>{en ? 'Notification permission' : 'Quyền thông báo trên thiết bị'}</Text>
                <Text style={styles.hint}>{en ? 'Understand app settings vs iOS permission.' : 'Phân biệt tùy chọn app và quyền iOS.'}</Text>
              </View>
              <LineIcon name="chevron" size={17} color={colors.textMuted} />
            </Pressable>

            <Pressable onPress={() => setView('devices')} style={styles.deviceLink}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={18} color={colors.brand} /></View>
              <View style={styles.permissionCopy}>
                <Text style={styles.permissionTitle}>{en ? 'Devices receiving reminders' : 'Thiết bị nhận nhắc'}</Text>
                <Text style={styles.hint}>{en ? 'Choose where reminders should appear.' : 'Chọn thiết bị nhận lời nhắc.'}</Text>
              </View>
              <LineIcon name="chevron" size={17} color={colors.textMuted} />
            </Pressable>

            <Pressable disabled={saving} onPress={() => void save()} style={[styles.saveButton, saving && styles.disabled]}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{en ? 'Save and update reminder' : 'Lưu và cập nhật lời nhắc'}</Text>}
            </Pressable>
            <Text style={styles.version}>{en ? 'Server version' : 'Phiên bản máy chủ'}: {preference.version}</Text>
          </> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        </AppCard>
        <Text style={styles.footnote}>{en ? 'App preference, operating-system permission, scheduled request and a notification actually seen are separate results.' : 'Tùy chọn app, quyền iOS, request đã đặt và thông báo đã nhìn thấy là các kết quả riêng.'}</Text>
      </> : null}

      {!loading && view === 'devices' ? <AppCard variant="flat" style={styles.card}>
        <Text style={styles.title}>{en ? 'Choose a device' : 'Chọn thiết bị nhận nhắc'}</Text>
        <Text style={styles.description}>{en ? 'This is the device currently being used.' : 'Đây là thiết bị đang sử dụng ứng dụng HealMata.'}</Text>
        <View style={styles.deviceCard}>
          <View style={styles.deviceIconLarge}><LineIcon name="bell" size={25} color={colors.brand} /></View>
          <View style={styles.deviceDetails}>
            <Text style={styles.deviceName}>{en ? 'This device' : 'Thiết bị hiện tại'}</Text>
            <Text style={styles.deviceMeta}>{en ? 'HealMata on this phone' : 'HealMata trên điện thoại này'}</Text>
            <Text style={styles.pendingText}>{en ? 'Push token registration not confirmed' : 'Chưa xác nhận đăng ký Push Token'}</Text>
          </View>
          <View style={styles.selectedMark}><LineIcon name="check" size={15} color="#FFFFFF" /></View>
        </View>
        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>{en ? 'Device status' : 'Trạng thái thiết bị'}</Text>
          <Text style={styles.infoText}>{en ? 'Device registration and push delivery are not confirmed yet. The app needs notification permission and a push token before it can register this device for remote reminders.' : 'Chưa xác nhận đăng ký thiết bị và gửi thông báo PUSH. Ứng dụng cần quyền thông báo và Push Token trước khi đăng ký thiết bị nhận nhắc từ xa.'}</Text>
        </View>
        <Pressable onPress={() => setPermissionInfoVisible(true)} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>{en ? 'Why is permission needed?' : 'Tại sao cần cấp quyền?'}</Text>
        </Pressable>
        <Pressable onPress={() => setView('settings')} style={styles.saveButton}>
          <Text style={styles.saveText}>{en ? 'Done' : 'Hoàn tất'}</Text>
        </Pressable>
      </AppCard> : null}

      {!loading && view === 'result' ? <AppCard variant="flat" style={styles.card}>
        <View style={styles.resultHeader}>
          <View style={styles.resultIcon}><LineIcon name="bell" size={25} color={colors.brand} /></View>
          <View style={styles.resultHeading}>
            <Text style={styles.title}>{en ? 'Reminder preferences saved' : 'Đã lưu tùy chọn lời nhắc'}</Text>
            <Text style={styles.description}>{en ? 'Saved to your HealMata account' : 'Đã lưu lên tài khoản HealMata'}{savedAt ? ' · ' + savedAt : ''}</Text>
          </View>
        </View>
        <StatusRow label={en ? 'App preference' : 'Tùy chọn trong app'} value={enabled ? (en ? 'Enabled' : 'Đã bật') : (en ? 'Disabled' : 'Đã tắt')} detail={en ? 'Saved from this screen.' : 'Đã lưu từ màn hình cài đặt.'} />
        <StatusRow label={en ? 'iOS / device permission' : 'Quyền iOS / thiết bị'} value={en ? 'Not verified' : 'Chưa xác minh'} detail={en ? 'This screen does not request OS permission.' : 'Màn hình này chưa yêu cầu quyền từ hệ điều hành.'} />
        <StatusRow label={en ? 'Scheduled request' : 'Request đã đặt'} value={en ? 'Not confirmed' : 'Chưa xác nhận'} detail={en ? 'Local notification scheduling is not connected yet.' : 'Chưa kết nối chức năng lên lịch thông báo cục bộ.'} />
        <StatusRow label={en ? 'Notification seen' : 'Thông báo đã nhìn thấy'} value={en ? 'Not confirmed' : 'Chưa xác nhận'} detail={en ? 'Delivery and display must be tested on a real device.' : 'Cần kiểm thử việc gửi và hiển thị trên thiết bị thật.'} />
        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>{en ? 'Next step' : 'Bước tiếp theo'}</Text>
          <Text style={styles.infoText}>{en ? 'You can still open a medication dose from the app. Opening a reminder does not automatically record that the medicine was taken.' : 'Bạn vẫn có thể mở lần dùng thuốc trong ứng dụng. Mở lời nhắc không tự động ghi nhận đã uống thuốc.'}</Text>
        </View>
        <Pressable onPress={() => router.push('/(app)/medication-log')} style={styles.saveButton}>
          <Text style={styles.saveText}>{en ? 'Open medication dose' : 'Mở đúng lần dùng thuốc'}</Text>
        </Pressable>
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
          <Text style={styles.modalBody}>{en ? 'Turning reminders on in HealMata only saves your app preference. iOS or Android permission is a separate setting controlled by the device owner.' : 'Bật lời nhắc trong HealMata chỉ lưu tùy chọn của ứng dụng. Quyền thông báo của iOS hoặc Android là thiết lập riêng do chủ thiết bị kiểm soát.'}</Text>
          <Text style={styles.modalBody}>{en ? 'After permission is granted, the app still needs to schedule a notification request. A scheduled request does not guarantee that a notification was delivered or seen.' : 'Sau khi được cấp quyền, ứng dụng vẫn cần đặt request thông báo. Request đã đặt không đồng nghĩa thông báo chắc chắn được gửi hoặc người dùng đã nhìn thấy.'}</Text>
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
  field: { marginTop: 15 },
  input: { minHeight: 46, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 12, paddingHorizontal: 13, color: colors.textPrimary, fontFamily: 'LatoRegular', fontSize: 15, marginTop: 7 },
  section: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 16, marginTop: 21 },
  timeRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  timeField: { flex: 1 },
  permissionLink: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, marginTop: 15 },
  deviceLink: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 15 },
  permissionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceSoft, justifyContent: 'center', alignItems: 'center' },
  deviceIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceSoft, justifyContent: 'center', alignItems: 'center' },
  permissionCopy: { flex: 1 },
  permissionTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14 },
  saveButton: { minHeight: 49, borderRadius: 14, backgroundColor: colors.brand, justifyContent: 'center', alignItems: 'center', marginTop: 18, paddingHorizontal: 16 },
  saveText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
  version: { color: colors.textSecondary, fontFamily: 'LatoRegular', fontSize: 11, marginTop: 10, textAlign: 'right' },
  error: { color: colors.danger, fontFamily: 'LatoRegular', backgroundColor: colors.errorSurface, borderRadius: 11, padding: 12, marginTop: 14 },
  footnote: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 4, marginTop: 12 },
  deviceCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.brand, borderRadius: 16, backgroundColor: colors.surfaceSoft, padding: 14, marginTop: 4 },
  deviceIconLarge: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#E4F5EE', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  deviceDetails: { flex: 1 },
  deviceName: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 15 },
  deviceMeta: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, marginTop: 3 },
  pendingText: { color: colors.warning || '#956A18', fontFamily: 'LatoBold', fontSize: 11, marginTop: 7 },
  selectedMark: { width: 23, height: 23, borderRadius: 12, backgroundColor: colors.brand, justifyContent: 'center', alignItems: 'center' },
  infoBox: { backgroundColor: colors.surfaceSoft, borderRadius: 13, padding: 13, marginTop: 17 },
  infoTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 13 },
  infoText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 5 },
  secondaryButton: { minHeight: 44, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  secondaryText: { color: colors.brand, fontFamily: 'LatoBold', fontSize: 13 },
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