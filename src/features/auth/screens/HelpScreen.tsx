import { colors } from '../../../theme';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthCard, AuthHeading, AuthText, LanguagePicker, authPalette } from '../components/AuthFlowLayout';
import { LineIcon } from '../../../components/LineIcon';
import { AppBottomNavigation } from '../../../components/AppBottomNavigation';
import { AppProfileStrip } from '../../../components/AppProfileStrip';
import { useLanguage } from '../../../i18n/LanguageProvider';


type HelpRowIconKind = 'help' | 'file' | 'shield';

function HelpRowIcon({ icon }: { icon: HelpRowIconKind }) {
  if (icon === 'help') {
    return <View style={styles.questionCircle}><Text style={styles.questionMark}>?</Text></View>;
  }
  if (icon === 'file') {
    return (
      <View style={styles.fileIcon}>
        <View style={styles.fileLineLong} />
        <View style={styles.fileLineShort} />
        <View style={styles.fileLineLong} />
      </View>
    );
  }
  return (
    <View style={styles.shieldIcon}>
      <Text style={styles.shieldCheck}>✓</Text>
    </View>
  );
}

export function HelpScreen() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const helpItems = [
    { icon: 'help' as const, title: isEnglish ? 'Send feedback' : 'Gửi phản ánh', subtitle: isEnglish ? 'Choose an issue and follow it in the app' : 'Chọn vấn đề và theo dõi trong app' },
    { icon: 'file' as const, title: isEnglish ? 'My requests' : 'Yêu cầu của tôi', subtitle: isEnglish ? 'View updates and add information' : 'Xem cập nhật và bổ sung thông tin' },
    { icon: 'shield' as const, title: isEnglish ? 'Data and privacy' : 'Dữ liệu và riêng tư', subtitle: isEnglish ? 'Export data or request deletion' : 'Xuất dữ liệu hoặc yêu cầu xóa' },
  ];

  return (
    <View style={styles.background}>
      <Image pointerEvents="none" source={require('../../../assets/background-mint.png')} resizeMode="stretch" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={styles.headerButton}>
            <LineIcon name="chevron" size={20} color={authPalette.ink} style={styles.backIcon} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>{isEnglish ? 'Help' : 'Trợ giúp'}</Text>
          <View style={styles.headerButton}><HelpRowIcon icon="help" /></View>
          <LanguagePicker placement="home" />
        </View>
        <AppProfileStrip />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <AuthCard>
            <AuthHeading>{isEnglish ? 'What do you need help with?' : 'Bạn cần hỗ trợ điều gì?'}</AuthHeading>
            {helpItems.map((item, index) => (
              <View key={item.title} style={[styles.row, index === helpItems.length - 1 && styles.lastRow]}>
                <View style={styles.iconBox}><HelpRowIcon icon={item.icon} /></View>
                <View style={styles.rowContent}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>
                <LineIcon name="chevron" size={16} color="#8A9B93" />
              </View>
            ))}
            <AuthText style={styles.note}>{isEnglish ? 'Support channel in this prototype. Actual service hours will be announced when available.' : 'Kênh hỗ trợ trong bản mẫu. Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.'}</AuthText>
          </AuthCard>
        </ScrollView>
        <AppBottomNavigation active={null} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: '#FCFEFC' },
  safeArea: { flex: 1 },
  header: { height: 66, position: 'relative', flexDirection: 'row', alignItems: 'center', paddingLeft: 19, paddingRight: 105, gap: 7 },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backIcon: { transform: [{ rotate: '180deg' }] },
  headerTitle: { flex: 1, color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 24 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 7, paddingBottom: 20 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E4ECE8' },
  lastRow: { borderBottomWidth: 0, paddingBottom: 2 },
  iconBox: { width: 40, height: 40, borderRadius: 13, backgroundColor: 'colors.surfaceMint', alignItems: 'center', justifyContent: 'center' },
  questionCircle: { width: 20, height: 20, borderWidth: 1.6, borderColor: 'colors.iconBrand', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  questionMark: { color: 'colors.iconBrand', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 17 },
  fileIcon: { width: 17, height: 21, borderWidth: 1.5, borderColor: 'colors.iconBrand', borderRadius: 2, paddingHorizontal: 3, justifyContent: 'center', gap: 3 },
  fileLineLong: { height: 1.4, backgroundColor: 'colors.iconBrand', width: '100%' },
  fileLineShort: { height: 1.4, backgroundColor: 'colors.iconBrand', width: '65%' },
  shieldIcon: { width: 19, height: 22, borderWidth: 1.5, borderColor: 'colors.iconBrand', borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 11, borderBottomRightRadius: 11, alignItems: 'center', justifyContent: 'center' },
  shieldCheck: { color: 'colors.iconBrand', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 16 },
  rowContent: { flex: 1, gap: 3 },
  rowTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
  rowSubtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  note: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 10 },
});

export default HelpScreen;
