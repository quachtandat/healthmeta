import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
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

const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const parseMinutes = (value: string) => Number(value.trim());

export default function RemindersScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const { language } = useLanguage();
  const en = language === 'en';
  const profileId = user?.profileId || '';
  const [preference, setPreference] = useState<ReminderPreference | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [leadTime, setLeadTime] = useState('10');
  const [snooze, setSnooze] = useState('10');
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
      Alert.alert(en ? 'Saved' : 'Đã lưu', en ? 'Reminder preferences were saved to your account.' : 'Cài đặt nhắc nhở đã được lưu vào tài khoản.');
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

  return <SafeAreaView style={styles.safe} edges={[]}>
    <AppScreenHeader variant="compact">
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
        <LineIcon name="chevron" size={20} color={colors.brand} style={{ transform: [{ rotate: '180deg' }] }} />
      </Pressable>
      <Text style={styles.headerTitle}>{en ? 'Reminders' : 'Lời nhắc'}</Text>
      <LanguagePicker placement="home" />
    </AppScreenHeader>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <AppCard variant="flat" style={styles.card}>
        <Text style={styles.title}>{en ? 'Medication reminders' : 'Nhắc uống thuốc'}</Text>
        <Text style={styles.description}>{en ? 'Manage reminder preferences for the active health profile.' : 'Quản lý cài đặt nhắc nhở cho hồ sơ sức khỏe đang sử dụng.'}</Text>
        {loading ? <ActivityIndicator color={colors.brand} style={styles.loading} /> : null}
        {!loading && preference ? <>
          <View style={styles.switchRow}>
            <View style={styles.copy}>
              <Text style={styles.label}>{en ? 'Enable reminders' : 'Bật nhắc nhở'}</Text>
              <Text style={styles.hint}>{en ? 'Save your reminder preference on the server.' : 'Lưu tùy chọn nhắc nhở trên máy chủ.'}</Text>
            </View>
            <Switch value={enabled} onValueChange={setEnabled} trackColor={{ false: '#D9E5DF', true: '#A8DCCB' }} thumbColor={enabled ? colors.brand : '#FFFFFF'} />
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
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>{en ? 'Notification channels' : 'Kênh thông báo'}</Text>
            <Text style={styles.infoText}>{en ? 'Preferences are saved on the server. Local notification scheduling and PUSH delivery still require the device notification module and registered push token.' : 'Cài đặt được lưu trên máy chủ. Việc lên lịch thông báo cục bộ và gửi PUSH vẫn cần module thông báo của thiết bị cùng push token đã đăng ký.'}</Text>
          </View>
          <Pressable disabled={saving} onPress={() => void save()} style={[styles.saveButton, saving && styles.disabled]}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{en ? 'Save settings' : 'Lưu cài đặt'}</Text>}
          </Pressable>
          <Text style={styles.version}>{en ? 'Server version' : 'Phiên bản máy chủ'}: {preference.version}</Text>
        </> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </AppCard>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  backButton: { width: 38, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 19 },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28 },
  card: { padding: 18, borderRadius: 22 },
  title: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 20, lineHeight: 28 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 6, marginBottom: 18 },
  loading: { marginVertical: 22 },
  switchRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.borderSoft, paddingVertical: 10 },
  copy: { flex: 1, paddingRight: 12 },
  label: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20 },
  hint: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 3 },
  field: { marginTop: 16 },
  input: { minHeight: 46, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 12, paddingHorizontal: 13, color: colors.textPrimary, fontFamily: 'LatoRegular', fontSize: 15, marginTop: 7 },
  section: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 16, marginTop: 22 },
  timeRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  timeField: { flex: 1 },
  infoBox: { backgroundColor: colors.surfaceSoft, borderRadius: 13, padding: 13, marginTop: 20 },
  infoTitle: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 14 },
  infoText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 5 },
  saveButton: { minHeight: 48, borderRadius: 14, backgroundColor: colors.brand, justifyContent: 'center', alignItems: 'center', marginTop: 18 },
  saveText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 15 },
  version: { color: colors.textSecondary, fontFamily: 'LatoRegular', fontSize: 11, marginTop: 10, textAlign: 'right' },
  error: { color: colors.danger, fontFamily: 'LatoRegular', backgroundColor: colors.errorSurface, borderRadius: 11, padding: 12, marginTop: 14 },
  disabled: { opacity: 0.55 },
});
