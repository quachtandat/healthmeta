import { useState } from 'react';
import {
  Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { AppProfileStrip } from '../../components/AppProfileStrip';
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
  const [scheduled, setScheduled] = useState(false);
  const [message, setMessage] = useState('');

  const openDeviceSettings = async () => {
    setPermissionInfoVisible(false);
    try {
      await Linking.openSettings();
      setMessage(en ? 'Check the actual notification permission in device settings, then return to HealMata.' : 'Kiểm tra quyền thông báo thực tế trong Cài đặt thiết bị, sau đó quay lại HealMata.');
    } catch {
      setMessage(en ? 'Could not open device settings.' : 'Không mở được Cài đặt thiết bị.');
    }
  };

  const updateReminder = () => {
    if (!enabled) {
      setMessage(en ? 'Turn on medication reminders in the app first. Your medication schedule remains available.' : 'Hãy bật nhắc thuốc trong ứng dụng trước. Lịch thuốc của bạn vẫn được giữ nguyên.');
      return;
    }
    setPermissionInfoVisible(true);
  };

  const goBack = () => {
    if (permissionInfoVisible) setPermissionInfoVisible(false);
    else if (view !== 'settings') setView('settings');
    else router.back();
  };

  const headerTitle = view === 'plan'
    ? (en ? 'Reminder status' : 'Trạng thái lời nhắc')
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
          <LineIcon name="chevron" size={18} color="#167C70" style={styles.backChevron} />
        </Pressable>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Help' : 'Trợ giúp'} onPress={() => setPermissionInfoVisible(true)} style={styles.helpButton}>
          <Text style={styles.helpGlyph}>?</Text>
        </Pressable>
        <LanguagePicker placement="home" />
      </AppScreenHeader>

      {view === 'settings' ? <AppProfileStrip /> : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'settings' ? (
          <>
            <AppCard variant="flat" style={styles.card}>
              <Text style={styles.cardTitle}>{en ? 'Your reminders' : 'Lời nhắc của bạn'}</Text>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{en ? 'Medication reminders in app' : 'Nhắc thuốc trong ứng dụng'}</Text>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: enabled }}
                  accessibilityLabel={en ? 'Turn medication reminders on or off' : 'Bật hoặc tắt nhắc thuốc'}
                  onPress={() => {
                    setEnabled((current) => !current);
                    setScheduled(false);
                    if (!enabled) setPermissionInfoVisible(true);
                  }}
                  style={[styles.toggleTrack, enabled && styles.toggleTrackOn]}
                >
                  <View style={[styles.toggleKnob, enabled && styles.toggleKnobOn]} />
                </Pressable>
              </View>

              <View style={styles.summary}>
                <StatusRow
                  label={en ? 'Notifications on sample device' : 'Thông báo trên thiết bị mẫu'}
                  value={en ? 'Allowed' : 'Đã cho phép'}
                />
                <StatusRow label={en ? 'Receiving device' : 'Thiết bị nhận'} value={en ? 'My iPhone' : 'iPhone của tôi'} />
                <StatusRow
                  label={en ? 'Reminder preparation' : 'Chuẩn bị lời nhắc'}
                  value={scheduled ? (en ? 'Update complete (demo)' : 'Đã cập nhật (bản mẫu)') : (en ? 'Needs update' : 'Cần cập nhật')}
                />
              </View>

              <Pressable onPress={updateReminder} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>{en ? 'Update reminders' : 'Cập nhật lời nhắc'}</Text>
              </Pressable>
              <Pressable onPress={() => setView('plan')} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>{en ? 'View reminder status' : 'Xem trạng thái lời nhắc'}</Text>
              </Pressable>
              <Pressable onPress={() => setView('devices')} style={styles.deviceLink}>
                <Text style={styles.deviceLinkText}>{en ? 'Manage receiving devices' : 'Quản lý thiết bị nhận'}</Text>
              </Pressable>
            </AppCard>
            <Text style={styles.note}>
              {en
                ? 'You can still view your schedule and record medication when reminders are turned off.'
                : 'Bạn vẫn có thể xem lịch và ghi nhận thuốc khi không bật lời nhắc.'}
            </Text>
          </>
        ) : null}

        {view === 'plan' ? (
          <AppCard variant="flat" style={styles.card}>
            <Text style={styles.cardTitle}>{en ? 'Reminder status' : 'Trạng thái lời nhắc'}</Text>
            <View style={styles.summary}>
              <StatusRow label={en ? 'In-app preference' : 'Tùy chọn trong ứng dụng'} value={enabled ? (en ? 'On' : 'Đang bật') : (en ? 'Off' : 'Đang tắt')} />
              <StatusRow label={en ? 'OS permission' : 'Quyền hệ điều hành'} value={en ? 'Not checked by this demo' : 'Bản mẫu chưa kiểm tra quyền thật'} />
              <StatusRow label={en ? 'Reminder request' : 'Request lời nhắc'} value={scheduled ? (en ? 'Demo updated' : 'Đã cập nhật bản mẫu') : (en ? 'Needs update' : 'Cần cập nhật')} />
              <StatusRow label={en ? 'Notification displayed' : 'Thông báo đã hiển thị'} value={en ? 'Unknown' : 'Chưa xác định'} />
            </View>
            <Pressable onPress={updateReminder} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>{en ? 'Update reminders' : 'Cập nhật lời nhắc'}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/medication-log')} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>{en ? 'Open medication dose' : 'Mở lần dùng thuốc'}</Text>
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
            <Text style={styles.cardTitle}>{en ? 'Receiving device' : 'Thiết bị nhận'}</Text>
            <View style={styles.deviceRow}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={19} color={colors.brandDark} /></View>
              <View style={styles.deviceCopy}>
                <Text style={styles.deviceTitle}>{en ? 'My iPhone' : 'iPhone của tôi'}</Text>
                <Text style={styles.deviceHint}>{en ? 'Sample device in prototype' : 'Thiết bị mẫu trong prototype'}</Text>
              </View>
              <Text style={styles.selectedText}>{en ? 'Selected' : 'Đang chọn'}</Text>
            </View>
            <Text style={styles.noteInside}>
              {en
                ? 'The prototype shows a sample device. Actual device registration and cancellation have not been connected.'
                : 'Prototype đang hiển thị thiết bị mẫu. Chức năng đăng ký và hủy trên thiết bị thật chưa được tích hợp.'}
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
                ? 'Notifications use minimal private content. You can still view your schedule and record medication if you do not allow notifications.'
                : 'Thông báo sử dụng nội dung riêng tư tối thiểu. Bạn vẫn xem lịch và ghi nhận thuốc nếu không cấp quyền thông báo.'}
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
  backButton: { width: 22, height: 44, justifyContent: 'center', alignItems: 'flex-start' },
  backChevron: { transform: [{ rotate: '180deg' }] },
  headerTitle: { flex: 1, color: '#334844', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22, marginLeft: 2 },
  helpButton: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  helpGlyph: { width: 16, height: 16, borderRadius: 9, borderWidth: 1.5, borderColor: '#167C70', color: '#167C70', fontFamily: 'LatoBold', fontSize: 11, lineHeight: 14, textAlign: 'center' },
  content: { paddingHorizontal: 5, paddingTop: 0, paddingBottom: 22 },
  card: { padding: 18, borderRadius: 23, marginHorizontal: 0, marginBottom: 14, shadowOpacity: 0.05, elevation: 1 },
  cardTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22, marginBottom: 8 },
  toggleRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 5 },
  toggleLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  toggleTrack: { width: 42, height: 24, borderRadius: 20, padding: 3, justifyContent: 'center', backgroundColor: '#DCE5DF' },
  toggleTrackOn: { backgroundColor: '#20BFA5' },
  toggleKnob: { width: 18, height: 18, borderRadius: 10, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  toggleKnobOn: { transform: [{ translateX: 18 }] },
  summary: { marginTop: 0, marginBottom: 8 },
  summaryRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  summaryLabel: { flex: 1, minWidth: 80, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
  summaryValue: { maxWidth: '45%', color: '#334844', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17, textAlign: 'right' },
  primaryButton: { minHeight: 45, borderRadius: 14, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#087B68', marginTop: 8 },
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  secondaryButton: { minHeight: 45, borderRadius: 14, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#EDF5F0', borderWidth: 1, borderColor: '#E4ECE8', marginTop: 8 },
  secondaryButtonText: { color: '#385748', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  deviceLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  deviceLinkText: { color: '#167C70', fontFamily: 'LatoRegular', fontSize: 13 },
  note: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 0, marginTop: 0 },
  noteInside: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 12 },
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
  ghostButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: '#167C70', fontFamily: 'LatoRegular', fontSize: 12 },
});
