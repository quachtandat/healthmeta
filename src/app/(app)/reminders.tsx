import { useState } from 'react';
import {
  ImageBackground, Modal, Pressable, ScrollView, StyleSheet, Text, View,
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
  const [permissionAllowed, setPermissionAllowed] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [device, setDevice] = useState('iPad ở nhà');
  const [message, setMessage] = useState('');

  const updateReminder = () => {
    if (!enabled) {
      setMessage(en
        ? 'Turn on in-app reminders first. Your medication schedule remains available.'
        : 'Hãy bật tùy chọn nhắc trong app trước. Lịch thuốc của bạn vẫn được giữ nguyên.');
      return;
    }
    if (!permissionAllowed) {
      setPermissionInfoVisible(true);
      return;
    }
    setScheduled(true);
    setMessage('');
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
          <LineIcon name="chevron" size={18} color="#167C70" style={styles.backChevron} />
        </Pressable>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? 'Help' : 'Trợ giúp'}
          onPress={() => setPermissionInfoVisible(true)}
          style={styles.helpButton}
        >
          <Text style={styles.helpGlyph}>?</Text>
        </Pressable>
        <LanguagePicker placement="home" />
      </AppScreenHeader>

      {view !== 'devices' ? <AppProfileStrip /> : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'settings' ? (
          <>
            <AppCard variant="flat" style={styles.card}>
              <Text style={styles.cardTitle}>
                {en ? 'A gentle reminder to help you stay on track' : 'Nhắc nhẹ để bạn dễ theo dõi'}
              </Text>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>
                  {en ? 'In-app reminder preference' : 'Tùy chọn nhắc trong app'}
                </Text>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: enabled }}
                  accessibilityLabel={en ? 'Turn medication reminders on or off' : 'Bật hoặc tắt nhắc thuốc'}
                  onPress={() => {
                    const next = !enabled;
                    setEnabled(next);
                    setScheduled(false);
                    setMessage('');
                    if (next && !permissionAllowed) setPermissionInfoVisible(true);
                  }}
                  style={[styles.toggleTrack, enabled && styles.toggleTrackOn]}
                >
                  <View style={[styles.toggleKnob, enabled && styles.toggleKnobOn]} />
                </Pressable>
              </View>

              <View style={styles.summary}>
                <StatusRow
                  label={en ? 'iOS permission' : 'Quyền iOS'}
                  value={permissionAllowed
                    ? (en ? 'Allowed in prototype' : 'Được cho phép trong mô phỏng')
                    : (en ? 'Not allowed yet' : 'Chưa cho phép')}
                />
                <StatusRow
                  label={en ? 'Device' : 'Thiết bị'}
                  value={en ? (device === 'iPhone của tôi' ? 'My iPhone' : device) : device}
                />
                <StatusRow
                  label={en ? 'Reminder request result' : 'Kết quả đặt nhắc'}
                  value={scheduled
                    ? (en ? 'Request placed' : 'Request đã đặt')
                    : (en ? 'Not placed / needs update' : 'Chưa đặt / cần cập nhật')}
                />
              </View>

              <Pressable
                onPress={updateReminder}
                style={[
                  styles.primaryButton,
                  permissionAllowed ? styles.scheduleButton : styles.secondaryButton,
                ]}
              >
                <Text style={[
                  styles.primaryButtonText,
                  permissionAllowed ? styles.scheduleButtonText : styles.secondaryButtonText,
                ]}>
                  {!permissionAllowed
                    ? (en ? 'Check notification permission' : 'Kiểm tra quyền thông báo')
                    : (en ? 'Update reminder schedule' : 'Cập nhật lịch nhắc')}
                </Text>
              </Pressable>
              <Pressable onPress={() => setView('plan')} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>
                  {en ? 'View reminder schedule status' : 'Xem trạng thái lịch nhắc'}
                </Text>
              </Pressable>
              <Pressable onPress={() => setView('devices')} style={styles.deviceLink}>
                <Text style={styles.deviceLinkText}>
                  {en ? 'Manage receiving devices' : 'Quản lý thiết bị nhận'}
                </Text>
              </Pressable>
            </AppCard>
            <Text style={styles.note}>
              {en
                ? 'Turning on in-app reminders and placing a request do not prove that a notification was seen.'
                : 'Bật app và request được đặt chưa chứng minh bạn đã nhìn thấy thông báo.'}
            </Text>
          </>
        ) : null}

        {view === 'plan' ? (
          <>
            <AppCard variant="flat" style={styles.card}>
              <Text style={styles.cardTitle}>{en ? 'Dose at 08:00' : 'Lần dùng 08:00'}</Text>
              <View style={styles.summary}>
                <StatusRow
                  label={en ? 'Source' : 'Nguồn'}
                  value={en ? 'Schedule Medication A · v1' : 'Lịch Thuốc A · v1'}
                />
                <StatusRow
                  label={en ? 'Reminder request' : 'Đặt request'}
                  value={scheduled
                    ? (en ? 'Placed on sample device' : 'Đã đặt trên thiết bị mẫu')
                    : (en ? 'Not updated' : 'Chưa cập nhật')}
                />
                <StatusRow
                  label={en ? 'Displayed' : 'Đã hiển thị'}
                  value={en ? 'No evidence yet' : 'Chưa có bằng chứng'}
                />
                <StatusRow
                  label={en ? 'Opened' : 'Đã mở'}
                  value={en ? 'Known only when you open it' : 'Chỉ biết khi bạn mở'}
                />
              </View>
              <Pressable onPress={updateReminder} style={[styles.primaryButton, styles.scheduleButton]}>
                <Text style={[styles.primaryButtonText, styles.scheduleButtonText]}>
                  {en ? 'Update reminder schedule' : 'Cập nhật lịch nhắc'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={en ? 'Open dose details from notification' : 'Mở chi tiết lần dùng từ thông báo'}
                onPress={() => router.push('/medication-log')}
                style={styles.openDoseButton}
              >
<ImageBackground
                  source={require('../../assets/cta-gradient.png')}
                  resizeMode="stretch"
                  imageStyle={styles.openDoseGradientImage}
                  style={styles.openDoseGradient}
                >
                  <Text style={styles.openDoseButtonText}>
                    {en ? 'Open dose from notification' : 'Mở lần dùng từ thông báo'}
                  </Text>
                </ImageBackground>
              </Pressable>
            </AppCard>
            <View style={styles.infoBanner}>
              <Text accessibilityLabel={en ? 'Privacy and safety' : 'Bảo vệ quyền riêng tư'} style={styles.shieldIcon}>⛨</Text>
              <Text style={styles.infoText}>
                {en
                  ? 'Opening a reminder only navigates to the dose. Recording medication is a separate action.'
                  : 'Mở lời nhắc chỉ điều hướng; việc ghi nhận thuốc là thao tác riêng.'}
              </Text>
            </View>
          </>
        ) : null}

        {view === 'devices' ? (
          <AppCard variant="flat" style={styles.card}>
            <Text style={styles.cardTitle}>{en ? 'Your devices' : 'Thiết bị của bạn'}</Text>
            <Pressable onPress={() => { setDevice('iPhone của tôi'); setScheduled(false); setView('settings'); }} style={styles.deviceRow}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={19} color={colors.brandDark} /></View>
              <View style={styles.deviceCopy}>
                <Text style={styles.deviceTitle}>{en ? 'My iPhone' : 'iPhone của tôi'}</Text>
                <Text style={styles.deviceHint}>{en ? 'Sample device' : 'Thiết bị mẫu'}</Text>
              </View>
              <Text style={styles.selectedText}>{device === 'iPhone của tôi' ? (en ? 'Selected' : 'Đang chọn') : ''}</Text>
            </Pressable>
            <Pressable onPress={() => { setDevice('iPad ở nhà'); setScheduled(false); setView('settings'); }} style={styles.deviceRow}>
              <View style={styles.deviceIcon}><LineIcon name="bell" size={19} color={colors.brandDark} /></View>
              <View style={styles.deviceCopy}>
                <Text style={styles.deviceTitle}>{en ? 'Home iPad' : 'iPad ở nhà'}</Text>
                <Text style={styles.deviceHint}>{en ? 'Not connected' : 'Chưa kết nối'}</Text>
              </View>
              <Text style={styles.selectedText}>{device === 'iPad ở nhà' ? (en ? 'Selected' : 'Đang chọn') : ''}</Text>
            </Pressable>
            <Text style={styles.noteInside}>
              {en
                ? 'The prototype shows sample devices. Actual device registration and cancellation are not connected.'
                : 'Prototype hiển thị thiết bị mẫu. Chức năng đăng ký và hủy trên thiết bị thật chưa được tích hợp.'}
            </Text>
          </AppCard>
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}
      </ScrollView>

      <Modal
        visible={permissionInfoVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setPermissionInfoVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en ? 'Close permission explanation' : 'Đóng giải thích quyền'}
            style={StyleSheet.absoluteFill}
            onPress={() => setPermissionInfoVisible(false)}
          />
          <View style={styles.permissionModal}>
            <View style={styles.modalGrip} />
            <Text style={styles.modalTag}>{en ? 'iOS permission simulation' : 'Mô phỏng quyền iOS'}</Text>
            <Text style={styles.modalTitle}>
              {en ? 'Receive reminders from HealMata?' : 'Nhận lời nhắc từ HealMata?'}
            </Text>
            <Text style={styles.modalBody}>
              {en
                ? 'Notifications use minimal private content. You can still view your schedule and record medication if you do not allow notifications.'
                : 'Thông báo dùng nội dung riêng tư tối thiểu. Bạn vẫn xem và ghi nhận thuốc khi không bật thông báo.'}
            </Text>
            <Pressable
              onPress={() => {
                setPermissionAllowed(true);
                setEnabled(true);
                setScheduled(false);
                setPermissionInfoVisible(false);
                setMessage(en
                  ? 'Notification permission allowed in this prototype.'
                  : 'Đã cho phép thông báo trong bản mẫu.');
              }}
              style={[styles.primaryButton, styles.modalPrimaryButton]}
            >
              <Text style={[styles.primaryButtonText, styles.modalPrimaryButtonText]}>
                {en ? 'Allow in prototype' : 'Cho phép trong bản mẫu'}
              </Text>
            </Pressable>
            <Pressable onPress={() => setPermissionInfoVisible(false)} style={styles.modalSecondaryButton}>
              <Text style={styles.modalSecondaryText}>{en ? 'Not now' : 'Để sau'}</Text>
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
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  card: { padding: 18, borderRadius: 23, marginHorizontal: 0, marginBottom: 14, shadowOpacity: 0.05, elevation: 1 },
  cardTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 23, marginBottom: 13 },

  toggleRow: { minHeight: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginVertical: 12 },
  toggleLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  toggleTrack: { width: 45, height: 27, borderRadius: 20, padding: 3, justifyContent: 'center', backgroundColor: '#DCE5DF' },
  toggleTrackOn: { backgroundColor: '#20BFA5' },
  toggleKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  toggleKnobOn: { transform: [{ translateX: 18 }] },
  summary: { marginTop: 0, marginBottom: 8 },
  summaryRow: { minHeight: 36, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  summaryLabel: { flex: 1, minWidth: 80, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
  summaryValue: { maxWidth: '65%', color: '#334844', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17, textAlign: 'right' },
  primaryButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#20BFA5', marginTop: 10 },
  scheduleButton: { minHeight: 48, backgroundColor: '#087B68' },
  scheduleButtonText: { fontSize: 16 },
  openDoseButton: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 10, marginBottom: 0, overflow: 'hidden' },
  openDoseGradient: { flex: 1, width: '100%', minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, overflow: 'hidden' },
  openDoseGradientImage: { borderRadius: 15 },
  openDoseButtonText: { color: '#254F3C', fontSize: 16, lineHeight: 23, fontFamily: 'LatoBold', textAlign: 'center' },
  planNote: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 8, marginBottom: 2 },
  
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  secondaryButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9E3', marginTop: 10 },
  secondaryButtonText: { color: '#526B61', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
  deviceLink: { minHeight: 40, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  deviceLinkText: { color: '#167C70', fontFamily: 'LatoRegular', fontSize: 12 },
  note: { color: '#8D9D92', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 16, marginHorizontal: 0, marginTop: 0 },
  noteInside: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 12 },
  infoBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#EEF7F1', borderRadius: 13, padding: 11, marginTop: 13 },
  shieldIcon: { color: '#557967', fontSize: 19, lineHeight: 21, fontFamily: 'LatoBold' },

  infoText: { color: '#5D7B6B', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16 },
  deviceRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 10 },
  deviceIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  deviceCopy: { flex: 1 },
  deviceTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 13 },
  deviceHint: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, marginTop: 4 },
  selectedText: { color: '#167C70', fontFamily: 'LatoBold', fontSize: 10 },
  message: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginHorizontal: 4, marginTop: 8 },
  modalBackdrop: { flex: 1, backgroundColor: '#183C355C', justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26 },
  permissionModal: { width: '100%', maxHeight: '90%', alignSelf: 'stretch', backgroundColor: '#FFFFFF', borderRadius: 26, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 22, overflow: 'hidden' },
  modalGrip: { width: 40, height: 4, borderRadius: 3, backgroundColor: '#DFE8E1', alignSelf: 'center', marginTop: -9, marginBottom: 18 },
  modalTag: { color: '#77A38D', fontFamily: 'LatoBold', fontSize: 10, letterSpacing: 1, marginBottom: 8, textTransform: 'uppercase' },
  modalTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 21, lineHeight: 27, marginBottom: 10 },
  modalBody: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginBottom: 10 },
  modalPrimaryButton: { minHeight: 48, backgroundColor: '#087B68' },
  modalPrimaryButtonText: { fontSize: 16 },
  modalSecondaryButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9E3', marginTop: 10 },
  modalSecondaryText: { color: '#526B61', fontFamily: 'LatoBold', fontSize: 13, textAlign: 'center' },
});
