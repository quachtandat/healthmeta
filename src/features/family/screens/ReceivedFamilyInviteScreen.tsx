import { colors } from '../../../theme';
import { StyleSheet, Text, View } from 'react-native';
import { FamilyAction, FamilyCard } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function ReceivedFamilyInviteScreen({ invite, en, onAccept, onDecline }: { invite: FamilyInvite; en: boolean; onAccept: () => void; onDecline: () => void }) {
  const canWrite = invite.scopes.some(scope => ['nhập hộ', 'on your behalf', 'can enter'].some(term => scope.toLocaleLowerCase().includes(term)));
  const ownerName = invite.ownerName || (en ? 'Ngoc Mai' : 'Ngọc Mai');
  const recipientName = invite.name || 'Minh';

  const rows = [
    { label: en ? 'Sharer' : 'Người chia sẻ', value: ownerName },
    { label: en ? 'Recipient' : 'Người nhận', value: recipientName },
    { label: 'Email', value: invite.email },
    { label: en ? 'On your behalf' : 'Nhập hộ', value: canWrite ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép') },
  ];

  return <FamilyCard style={styles.card}>
    <Text style={styles.title}>{en ? 'Connection invitation' : 'Lời mời kết nối'}</Text>

    <View style={styles.summary}>
      {rows.map((row, index) => <View key={row.label} style={[styles.summaryRow, index === rows.length - 1 && styles.lastSummaryRow]}>
        <Text style={styles.summaryLabel}>{row.label}</Text>
        <Text style={styles.summaryValue}>{row.value}</Text>
      </View>)}
    </View>

    <View style={styles.banner}>
      <View style={styles.bannerIcon}><Text style={styles.bannerCheck}>✓</Text></View>
      <Text style={styles.bannerText}>{en
        ? 'Accepting does not open shared data before the owner confirms the recipient.'
        : 'Chấp nhận chưa tự mở dữ liệu trước bước xác nhận của chủ hồ sơ.'}</Text>
    </View>

    <FamilyAction label={en ? 'Accept invitation' : 'Chấp nhận lời mời'} onPress={onAccept} />
    <FamilyAction label={en ? 'Decline' : 'Từ chối'} onPress={onDecline} variant="ghost" />
  </FamilyCard>;
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  title: { color: 'colors.textPrimary', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 },
  summary: { margin: 0 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: 'colors.borderDivider' },
  lastSummaryRow: { borderBottomWidth: 0 },
  summaryLabel: { flex: 1, minWidth: 80, color: 'colors.textSecondary', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  summaryValue: { flexGrow: 0, flexShrink: 1, maxWidth: '65%', color: 'colors.textPrimary', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17.4, textAlign: 'right' },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#EEF7F1', borderRadius: 13, paddingVertical: 11, paddingHorizontal: 13, marginTop: 12, marginBottom: 3 },
  bannerIcon: { width: 16, height: 17, borderWidth: 1.3, borderColor: '#5D7B6B', borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  bannerCheck: { color: '#5D7B6B', fontSize: 9, lineHeight: 11, fontFamily: 'LatoBold' },
  bannerText: { flex: 1, color: '#5D7B6B', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16.5 },
});
