import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthCard, AuthHeading, AuthText, LanguagePicker, authPalette } from '../components/AuthFlowLayout';
import { LineIcon } from '../../../components/LineIcon';
import { AppBottomNavigation } from '../../../components/AppBottomNavigation';
import { authStore } from '../stores/authStore';

const helpItems = [
  { symbol: '?', title: 'Gửi phản ánh', subtitle: 'Chọn vấn đề và theo dõi trong app' },
  { symbol: '▤', title: 'Yêu cầu của tôi', subtitle: 'Xem cập nhật và bổ sung thông tin' },
  { symbol: '◇', title: 'Dữ liệu và riêng tư', subtitle: 'Xuất dữ liệu hoặc yêu cầu xóa' },
];

export function HelpScreen() {
  const user = authStore.getState().currentUser;
  const profileContext = user?.role === 'caregiver' || user?.role === 'caregiver2'
    ? `Đang xem: Ngọc Mai · Thao tác: ${user.fullName}`
    : `Hồ sơ: ${user?.fullName || 'Ngọc Mai'}`;

  return (
    <View style={styles.background}>
      <Image pointerEvents="none" source={require('../../../assets/background-mint.png')} resizeMode="stretch" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={styles.headerButton}>
            <LineIcon name="chevron" size={20} color={authPalette.ink} style={styles.backIcon} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>Trợ giúp</Text>
          <View style={styles.headerButton}><Text style={styles.helpMark}>?</Text></View>
          <LanguagePicker placement="home" />
        </View>
        <View style={styles.profileStrip}>
          <Text style={styles.profileText}>{profileContext}</Text>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <AuthCard>
            <AuthHeading>Bạn cần hỗ trợ điều gì?</AuthHeading>
            {helpItems.map((item, index) => (
              <View key={item.title} style={[styles.row, index === helpItems.length - 1 && styles.lastRow]}>
                <View style={styles.iconBox}><Text style={styles.symbol}>{item.symbol}</Text></View>
                <View style={styles.rowContent}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>
                <LineIcon name="chevron" size={16} color="#8A9B93" />
              </View>
            ))}
            <AuthText style={styles.note}>Kênh hỗ trợ trong bản mẫu. Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.</AuthText>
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
  helpMark: { color: authPalette.muted, fontFamily: 'LatoBold', fontSize: 19 },
  profileStrip: { minHeight: 23, marginBottom: 4, paddingHorizontal: 19, justifyContent: 'center' },
  profileText: { color: '#526B61', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 7, paddingBottom: 20 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E4ECE8' },
  lastRow: { borderBottomWidth: 0, paddingBottom: 2 },
  iconBox: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#46AA93', fontFamily: 'LatoBold', fontSize: 19, lineHeight: 24 },
  rowContent: { flex: 1, gap: 3 },
  rowTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
  rowSubtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  note: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 10 },
});

export default HelpScreen;
