import { useState } from 'react';
import {
  Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { LineIcon } from '../../components/LineIcon';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { colors } from '../../theme';

type ReminderView = 'settings' | 'plan' | 'devices';

export default function RemindersScreen() {
  const { language } = useLanguage();
  const en = language === 'en';
  const [view, setView] = useState<ReminderView>('settings');
  const [permissionInfoVisible, setPermissionInfoVisible] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permissionGranted] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [device, setDevice] = useState('iPhone của tôi');
  const [message, setMessage] = useState('');

  const openPermissionInfo = () => setPermissionInfoVisible(true);
  const toggleReminder = (next: boolean) => {
    setEnabled(next);
    if (next && !permissionGranted) openPermissionInfo();
    if (!next) setScheduled(false);
  };

  const openDeviceSettings = async () => {
    setPermissionInfoVisible(false);
    try {
      await Linking.openSettings();
      setMessage(en ? 'Check HealMata notification permission in device settings.' : 'Hãy kiểm tra quyền thông báo của HealMata trong Cài đặt thiết bị.');
    } catch {
      setMessage(en ? 'Could not open device settings.' : 'Không mở được Cài đặt thiết bị.');
    }
  };

  const saveReminderPlan = () => {
    if (!enabled) {
      setMessage(en ? 'Turn on app reminders first.' : 'Hãy bật tùy chọn nhắc trong app trước.');
      return;
    }
    if (!permissionGranted) {
      openPermissionInfo();
      return;
    }
    // UI-only state: no backend API or native notification scheduler is connected yet.
    setScheduled(true);
    setView('plan');
  };

  const goBack = () => {
    if (permissionInfoVisible) setPermissionInfoVisible(false);
    else if (view !== 'settings') setView('settings');
    else router.back();
  };

  const headerTitle = view === 'plan'
    ? (en ? 'Reminder status' : 'Trạng thái lịch nhắc')
    : view === 'devices'
      ? (en ? 'Reminder devices' : 'Thiết bị nhận nhắc')
      : (en ? 'Medication reminders' : 'Lời nhắc thuốc');

  const StatusRow = ({ label, value }: { label: string; value: string }) => (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <AppScreenHeader variant="standard">
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.backButton}>
          <LineIcon name="chevron" size={20} color={colors.brand} style={{ transform: [{ rotate: '180deg' }] }} />
        </Pressable>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
        <LanguagePicker placement="home" />
      </AppScreenHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'settings' ? (
          <>
            <AppCard variant="flat" style={styles.card}>
              <Text style={styles.cardTitle}>{en ? 'A gentle reminder to help you keep track' : 'Nhắc nhẹ để bạn dễ theo dõi'}</Text>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{en ? 'In-app reminder preference' : 'Tùy chọn nhắc trong app'}</Text>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: enabled }}
                  accessibilityLabel={en ? 'Turn medication reminders on or off' : 'Bật hoặc tắt nhắc thuốc'}
                  onPress={() => toggleReminder(!enabled)}
                  style={[styles.toggleTrack, enabled && styles.toggleTrackOn]}
                >
                  <View style={[styles.toggleKnob, enabled && styles.toggleKnobOn]} />
                </Pressable>
              </View>

              <View style={styles.summary}>
                <StatusRow
                  label={en ? 'iOS permission' : 'Quyền iOS'}
                  value={permissionGranted ? (en ? 'Allowed' : 'Được cho phép') : (en ? 'Not allowed yet' : 'Chưa cho phép')}
                />
                <StatusRow label={en ? 'Device' : 'Thiết bị'} value={device} />
                <StatusRow
                  label={en ? 'Reminder request' : 'Kết quả đặt nhắc'}
                  value={scheduled ? (en ? 'Request scheduled' : 'Request đã đặt') : (en ? 'Not scheduled / needs update' : 'Chưa đặt / cần cập nhật')}
                />
              </View>

              {!permissionGranted ? (
                <Pressable onPress={openPermissionInfo} style={styles.secondaryButton}>
                  <Text style={styles.secondaryButtonText}>{en ? 'Check notification permission' : 'Kiểm tra quyền thông báo'}</Text>
                </Pressable>
              ) : (
                <Pressable onPress={saveReminderPlan} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>{en ? 'Update reminder schedule' : 'Cập nhật lịch nhắc'}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setView('plan')} style={styles.linkButton}>
                <Text style={styles.linkText}>{en ? 'View reminder schedule status' : 'Xem trạng thái lịch nhắc'}</Text>
                <LineIcon name="chevron" size={16} color={colors.brandDark} />
              </Pressable>
              <Pressable onPress={() => setView('devices')} style={styles.ghostButton}>
                <Text style={styles.ghostText}>{en ? 'Manage reminder devices' : 'Quản lý thiết bị nhận'}</Text>
                <LineIcon name="chevron" size={16} color={colors.brandDark} />
              </Pressable>
            </AppCard>
            <Text style={styles.note}>
              {en
                ? 'Turning on the app preference and scheduling a request do not prove that a notification was displayed or seen.'
                : 'Bật tùy chọn trong app và đặt request chưa chứng minh thông báo đã hiển thị hoặc bạn đã nhìn thấy.'}
            </Text>
          </>
        ) : null}

        {view === 'plan' ? (
          <AppCard variant="flat" style={styles.card}>
            <Text style={styles.cardTitle}>{en ? 'Medication dose reminder' : 'Lần dùng thuốc'}</Text>
            <Text style={styles.planTime}>08:00</Text>
            <View style={styles.summary}>
              <StatusRow label={en ? 'Source' : 'Nguồn'} value={en ? 'Medication schedule' : 'Lịch thuốc đang quản lý'} />
              <StatusRow label={en ? 'Reminder request' : 'Đặt request'} value={scheduled ? (en ? 'Scheduled in local demo' : 'Đã đặt trên thiết bị mẫu') : (en ? 'Not updated' : 'Chưa cập nhật')} />
              <StatusRow label={en ? 'Displayed' : 'Đã hiển thị'} value={en ? 'No evidence yet' : 'Chưa có bằng chứng'} />
              <StatusRow label={en ? 'Opened' : 'Đã mở'} value={en ? 'Only known after you open it' : 'Chỉ biết khi bạn mở'} />
            </View>
            <Pressable onPress={saveReminderPlan} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>{en ? 'Update reminder schedule' : 'Cập nhật lịch nhắc'}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/medication-log')} style={styles.linkButton}>
              <Text style={styles.linkText}>{en ? 'Open the medication dose' : 'Mở lần dùng thuốc'}</Text>
              <LineIcon name="chevron" size={16} color={colors.brandDark} />
            </Pressable>
            <View style={styles.infoBanner}>
              <Text style={styles.infoText}>
                {en ? 'Opening a reminder only navigates to the dose. It does not record medication as taken.' : 'Mở lời nhắc chỉ điều hướng đến lần dùng; không tự động ghi nhận đã uống thuốc.'}
              </Text>
            </View>
          </AppCard>
        ) : null}

        {view === 'devices' ? (
          <AppCard variant="flat" style={styles.card}>
            <Text style={styles.cardTitle}>{en ? 'Your devices' : 'Thiết bị của bạn'}</Text>
            <Pressable onPress={() => { setDevice('iPhone của tôi'); setScheduled(false); setView('settings'); }} style={styles.deviceRow}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={19} color={colors.brandDark} /></View>
              <View style={styles.deviceCopy}>
                <Text style={styles.deviceTitle}>{en ? 'My iPhone' : 'iPhone của tôi'}</Text>
                <Text style={styles.deviceHint}>{en ? 'Current device' : 'Thiết bị hiện tại'}</Text>
              </View>
              <Text style={styles.selectedText}>{device === 'iPhone của tôi' ? (en ? 'Selected' : 'Đang chọn') : ''}</Text>
            </Pressable>
            <Pressable onPress={() => { setDevice('iPad ở nhà'); setScheduled(false); setView('settings'); }} style={styles.deviceRow}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={19} color={colors.brandDark} /></View>
              <View style={styles.deviceCopy}>
                <Text style={styles.deviceTitle}>{en ? 'iPad at home' : 'iPad ở nhà'}</Text>
                <Text style={styles.deviceHint}>{en ? 'Not connected' : 'Chưa kết nối'}</Text>
              </View>
              <Text style={styles.selectedText}>{device === 'iPad ở nhà' ? (en ? 'Selected' : 'Đang chọn') : ''}</Text>
            </Pressable>
            <Text style={styles.noteInside}>
              {en
                ? 'An old device that is offline may still have local reminders. Changing the selected device does not confirm cancellation on the old device.'
                : 'Thiết bị cũ đang offline có thể vẫn còn lời nhắc local. Đổi thiết bị không xác nhận rằng lời nhắc trên máy cũ đã được hủy.'}
            </Text>
          </AppCard>
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}
      </ScrollView>

      <Modal visible={permissionInfoVisible} transparent animationType="fade" onRequestClose={() => setPermissionInfoVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.permissionModal}>
            <View style={styles.modalGrip} />
            <Text style={styles.modalTag}>HM-POP-01</Text>
            <Text style={styles.modalTitle}>{en ? 'Receive reminders from HealMata?' : 'Nhận lời nhắc từ HealMata?'}</Text>
            <Text style={styles.modalBody}>
              {en
                ? 'Notifications use minimal private content. You can still view and record medication when notifications are turned off.'
                : 'Thông báo dùng nội dung riêng tư tối thiểu. Bạn vẫn xem và ghi nhận thuốc khi không bật thông báo.'}
            </Text>
            <Pressable onPress={openDeviceSettings} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>{en ? 'Open device settings' : 'Mở cài đặt thiết bị'}</Text>
            </Pressable>
            <Pressable onPress={() => setPermissionInfoVisible(false)} style={styles.ghostButton}>
              <Text style={styles.ghostText}>{en ? 'Not now' : 'Để sau'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  backButton: { width: 38, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#334844', fontFamily: 'LatoBold', fontSize: 21, lineHeight: 25 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  card: { padding: 18, borderRadius: 23 },
  cardTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 22, marginBottom: 13 },
  toggleRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginVertical: 12 },
  toggleLabel: { flex: 1, color: '#334844', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  toggleTrack: { width: 45, height: 27, borderRadius: 20, padding: 3, justifyContent: 'center', backgroundColor: '#DCE5DF' },
  toggleTrackOn: { backgroundColor: '#20BFA5' },
  toggleKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  toggleKnobOn: { transform: [{ translateX: 18 }] },
  summary: { marginTop: 2, marginBottom: 8 },
  summaryRow: { minHeight: 38, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  summaryLabel: { flex: 1, minWidth: 80, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
  summaryValue: { maxWidth: '65%', color: '#334844', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 17, textAlign: 'right' },
  primaryButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#20BFA5', marginTop: 10 },
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  secondaryButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9E3', marginTop: 10 },
  secondaryButtonText: { color: '#526B61', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  linkButton: { minHeight: 42, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2, marginTop: 4 },
  linkText: { color: '#167C70', fontFamily: 'LatoBold', fontSize: 12 },
  ghostButton: { minHeight: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 },
  ghostText: { color: '#167C70', fontFamily: 'LatoRegular', fontSize: 12 },
  note: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 4, marginTop: 2 },
  noteInside: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 12 },
  planTime: { color: '#20BFA5', fontFamily: 'LatoBold', fontSize: 24, marginBottom: 6 },
  infoBanner: { backgroundColor: '#EEF7F1', borderRadius: 13, padding: 11, marginTop: 13 },
  infoText: { color: '#5D7B6B', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16 },
  deviceRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 10 },
  deviceIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  deviceCopy: { flex: 1 },
  deviceTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 13 },
  deviceHint: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, marginTop: 4 },
  selectedText: { color: '#167C70', fontFamily: 'LatoBold', fontSize: 10 },
  message: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 4, marginTop: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(24,60,53,0.36)', justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26 },
  permissionModal: { backgroundColor: '#FFFFFF', borderRadius: 26, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
  modalGrip: { width: 40, height: 4, borderRadius: 3, backgroundColor: '#DFE8E1', alignSelf: 'center', marginBottom: 18 },
  modalTag: { color: '#77A38D', fontFamily: 'LatoBold', fontSize: 10, letterSpacing: 1, marginBottom: 8 },
  modalTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 21, lineHeight: 27, marginBottom: 10 },
  modalBody: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginBottom: 10 },
});
