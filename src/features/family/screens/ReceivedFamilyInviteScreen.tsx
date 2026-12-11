import { StyleSheet, Text, View } from 'react-native';
import { FamilyAction, FamilyCard } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function ReceivedFamilyInviteScreen({ invite, en, onAccept, onDecline }: { invite: FamilyInvite; en: boolean; onAccept: () => void; onDecline: () => void }) {
  const has = (...terms: string[]) => invite.scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term)));
  const canSchedule = has('lịch thuốc', 'medication schedules');
  const canHealth = has('sức khỏe', 'health records', 'dữ liệu sức khỏe');
  const canWrite = has('nhập hộ', 'on your behalf', 'can enter');
  const ownerName = invite.ownerName || (en ? 'Ngoc Mai' : 'Ngọc Mai');
  const recipientName = invite.name || (en ? 'Minh' : 'Minh');
  const rows = [
    { label: en ? 'Sharing direction' : 'Chiều chia sẻ', value: `${ownerName} → ${recipientName}` },
    { label: en ? 'Medication schedules' : 'Lịch thuốc', value: canSchedule ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ') },
    { label: en ? 'Health' : 'Sức khỏe', value: canHealth ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ') },
    { label: en ? 'On your behalf' : 'Nhập hộ', value: canWrite ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép') },
  ];

  return <FamilyCard style={styles.card}>
    <Text style={styles.title}>{en ? `${ownerName} wants to share with you` : `${ownerName} muốn chia sẻ với bạn`}</Text>
    <Text style={styles.recipientNote}>{en ? 'Recipient account: ' : 'Tài khoản nhận: '}{invite.email}</Text>
    <View style={styles.summary}>
      {rows.map((row, index) => <View key={row.label} style={[styles.summaryRow, index === rows.length - 1 && styles.lastSummaryRow]}>
        <Text style={styles.summaryLabel}>{row.label}</Text>
        <Text style={styles.summaryValue}>{row.value}</Text>
      </View>)}
    </View>
    <Text style={styles.banner}>{invite.status === 'accepted'
      ? (en ? `You accepted. Waiting for ${ownerName} to confirm the correct recipient.` : `Bạn đã nhận lời. Đang chờ ${ownerName} xác nhận đúng người.`)
      : (en ? 'Accepting does not open shared data before the owner confirms the recipient.' : 'Chấp nhận chưa tự mở dữ liệu trước bước xác nhận của chủ hồ sơ.')}</Text>
    <FamilyAction label={en ? 'Accept invitation' : 'Chấp nhận lời mời'} onPress={onAccept} />
    <FamilyAction label={en ? 'Decline' : 'Từ chối'} onPress={onDecline} variant="ghost" />
  </FamilyCard>;
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  title: { color: '#334844', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 },
  recipientNote: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginBottom: 8 },
  summary: { margin: 0 },
  summaryRow: { minHeight: 36, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  lastSummaryRow: { borderBottomWidth: 0 },
  summaryLabel: { flex: 1, minWidth: 80, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  summaryValue: { flex: 1.2, maxWidth: '65%', color: '#334844', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  banner: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 13, paddingVertical: 11, paddingHorizontal: 13, marginTop: 0, marginBottom: 3, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17 },
});
