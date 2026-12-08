import { StyleSheet, Text, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { LineIcon } from '../../../components/LineIcon';

const helpItems = [
  { symbol: '?', title: 'Gửi phản ánh', subtitle: 'Chọn vấn đề và theo dõi trong app' },
  { symbol: '▤', title: 'Yêu cầu của tôi', subtitle: 'Xem cập nhật và bổ sung thông tin' },
  { symbol: '◇', title: 'Dữ liệu và riêng tư', subtitle: 'Xuất dữ liệu hoặc yêu cầu xóa' },
];

export function HelpScreen() {
  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Bạn cần hỗ trợ điều gì?</AuthHeading>
          {helpItems.map((item, index) => (
            <View key={item.title} style={[styles.row, index === helpItems.length - 1 && styles.lastRow]}>
              <View style={styles.iconBox}>
                <Text style={styles.symbol}>{item.symbol}</Text>
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
              </View>
              <LineIcon name="chevron" size={16} color="#8A9B93" />
            </View>
          ))}
        </AuthCard>
        <AuthText style={styles.note}>Kênh hỗ trợ trong bản mẫu. Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.</AuthText>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E4ECE8' },
  lastRow: { borderBottomWidth: 0, paddingBottom: 2 },
  iconBox: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#EDF5EF', alignItems: 'center', justifyContent: 'center' },
  symbol: { color: authPalette.brand, fontFamily: 'LatoBold', fontSize: 19, lineHeight: 24 },
  rowContent: { flex: 1, gap: 3 },
  rowTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
  rowSubtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  note: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, paddingHorizontal: 4, marginTop: 1 },
});

export default HelpScreen;
