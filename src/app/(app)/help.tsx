import { Alert, ImageBackground, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { LineIcon } from '../../components/LineIcon';

const ink = '#334844';
const brand = '#20BFA5';
const brandDark = '#167C70';

export default function HelpScreen() {
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home' as Href);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safeArea} edges={[]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={styles.backButton}>
            <LineIcon name="chevron" size={20} color={brand} style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
          <Text style={styles.title}>Trợ giúp</Text>
          <View style={styles.helpIcon}><Text style={styles.helpText}>?</Text></View>
        </View>
        <AppProfileStrip />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Bạn cần hỗ trợ điều gì?</Text>
            <HelpRow title="Gửi phản ánh" description="Chọn vấn đề và theo dõi trong app" onPress={() => Alert.alert('Gửi phản ánh', 'Luồng gửi phản ánh sẽ được mở khi Flow 17 được triển khai.')} />
            <HelpRow title="Yêu cầu của tôi" description="Xem cập nhật và bổ sung thông tin" onPress={() => Alert.alert('Yêu cầu của tôi', 'Trang theo dõi yêu cầu sẽ được mở khi Flow 17 được triển khai.')} />
            <HelpRow title="Dữ liệu và riêng tư" description="Xuất dữ liệu hoặc yêu cầu xóa" onPress={() => router.push('/personal' as Href)} last />
            <Text style={styles.note}>Kênh hỗ trợ trong bản mẫu. Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function HelpRow({ title, description, onPress, last = false }: { title: string; description: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, last && styles.lastRow]}>
      <View style={styles.rowIcon}><Text style={styles.rowQuestion}>?</Text></View>
      <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.rowDescription}>{description}</Text></View>
      <LineIcon name="chevron" size={15} color="#A1B1A7" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  header: { height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 19, gap: 7 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: ink, fontFamily: 'LatoBold', fontSize: 21 },
  helpIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  helpText: { width: 27, height: 27, borderWidth: 1.4, borderColor: brand, borderRadius: 14, color: brandDark, fontFamily: 'LatoBold', fontSize: 15, lineHeight: 24, textAlign: 'center', textAlignVertical: 'center' },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', padding: 18, marginBottom: 14, shadowColor: '#25483A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  cardTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17, marginBottom: 13 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#EDF1EE' },
  lastRow: { borderBottomWidth: 0 },
  rowIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  rowQuestion: { color: '#46AA93', fontFamily: 'LatoBold', fontSize: 20 },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 13 },
  rowDescription: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 5 },
  note: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 12 },
});
