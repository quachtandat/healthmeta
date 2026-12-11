import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { router, type Href } from 'expo-router';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

const ink = 'colors.textPrimary';
const brand = 'colors.brand';

export default function HelpScreen() {
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home' as Href);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safeArea} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={styles.backButton}>
            <LineIcon name="chevron" size={20} color={brand} style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>Trợ giúp</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Trợ giúp" onPress={() => router.replace('/help' as Href)} style={styles.helpButton}>
            <View style={styles.helpCircle}><Text style={styles.helpQuestion}>?</Text></View>
          </Pressable>
          <LanguagePicker placement="home" />
        </AppScreenHeader>
        <AppProfileStrip />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <AppCard variant="elevated">
            <Text style={styles.cardTitle}>Bạn cần hỗ trợ điều gì?</Text>
            <HelpRow icon="help" title="Gửi phản ánh" description="Chọn vấn đề và theo dõi trong app" />
            <HelpRow icon="file" title="Yêu cầu của tôi" description="Xem cập nhật và bổ sung thông tin" />
            <HelpRow icon="shield" title="Dữ liệu và riêng tư" description="Xuất dữ liệu hoặc yêu cầu xóa" last />
            <Text style={styles.note}>Kênh hỗ trợ trong bản mẫu. Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.</Text>
          </AppCard>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function HelpRow({ icon, title, description, last = false }: { icon: 'help' | 'file' | 'shield'; title: string; description: string; last?: boolean }) {
  return (
    <View style={[styles.row, last && styles.lastRow]}>
      <View style={styles.rowIcon}>
        {icon === 'help' ? <View style={styles.questionCircle}><Text style={styles.questionMark}>?</Text></View> : null}
        {icon === 'file' ? <View style={styles.fileShape}><View style={styles.fileFold} /><View style={styles.fileLineOne} /><View style={styles.fileLineTwo} /></View> : null}
        {icon === 'shield' ? <View style={styles.shieldShape}><Text style={styles.shieldCheck}>✓</Text></View> : null}
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <LineIcon name="chevron" size={15} color="colors.iconMuted" />
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  header: { height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 19, gap: 7 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, marginRight: 130, color: 'colors.textHeading', fontFamily: 'LatoBold', fontSize: 18, lineHeight: 23 },
  helpButton: { position: 'absolute', right: 105, top: 11, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  helpCircle: { width: 18, height: 18, borderWidth: 1.5, borderColor: brand, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  helpQuestion: { fontSize: 12, lineHeight: 15, color: brand, fontFamily: 'LatoBold' },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  cardTitle: { color: 'colors.textHeading', fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginBottom: 13 },
  row: { minHeight: 77, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: 'colors.borderSoft' },
  lastRow: { borderBottomWidth: 0 },
  rowIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'colors.surfaceMint', alignItems: 'center', justifyContent: 'center' },
  questionCircle: { width: 17, height: 17, borderWidth: 1.3, borderColor: 'colors.iconBrand', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  questionMark: { color: 'colors.iconBrand', fontFamily: 'LatoBold', fontSize: 11, lineHeight: 14 },
  fileShape: { width: 14, height: 18, borderWidth: 1.3, borderColor: 'colors.iconBrand', borderRadius: 1, position: 'relative' },
  fileFold: { position: 'absolute', top: -1, right: -1, width: 5, height: 5, backgroundColor: 'colors.surfaceMint', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: 'colors.iconBrand' },
  fileLineOne: { position: 'absolute', left: 3, right: 2, top: 8, height: 1, backgroundColor: 'colors.iconBrand' },
  fileLineTwo: { position: 'absolute', left: 3, right: 2, top: 12, height: 1, backgroundColor: 'colors.iconBrand' },
  shieldShape: { width: 17, height: 19, borderWidth: 1.3, borderColor: 'colors.iconBrand', borderRadius: 6, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, alignItems: 'center', justifyContent: 'center' },
  shieldCheck: { color: 'colors.iconBrand', fontFamily: 'LatoBold', fontSize: 11 },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { color: 'colors.textHeading', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 24 },
  rowDescription: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 5 },
  note: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 12 },
});
