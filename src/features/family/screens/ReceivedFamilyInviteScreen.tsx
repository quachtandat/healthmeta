import { StyleSheet, Text } from 'react-native';
import { FamilyAction, FamilyCard, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function ReceivedFamilyInviteScreen({ invite, en, onAccept, onDecline }: { invite: FamilyInvite; en: boolean; onAccept: () => void; onDecline: () => void }) {
  const has = (...terms: string[]) => invite.scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term)));
  const canSchedule = has('lịch thuốc', 'medication schedules');
  const canHealth = has('sức khỏe', 'health records', 'dữ liệu sức khỏe');
  const canWrite = has('nhập hộ', 'on your behalf', 'can enter');
  return <FamilyCard>
    <Text style={styles.title}>{en ? 'Ngoc Mai wants to share with you' : 'Ngọc Mai muốn chia sẻ với bạn'}</Text>
    <Text style={styles.recipientNote}>{en ? 'Recipient account: ' : 'Tài khoản nhận: '}{invite.email}</Text>
    <FamilyInfoRow label={en ? 'Sharing direction' : 'Chiều chia sẻ'} value="Ngọc Mai → Minh" />
    <FamilyInfoRow label={en ? 'Medication schedules' : 'Lịch thuốc'} value={canSchedule ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')} />
    <FamilyInfoRow label={en ? 'Health' : 'Sức khỏe'} value={canHealth ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')} />
    <FamilyInfoRow label={en ? 'On your behalf' : 'Nhập hộ'} value={canWrite ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép')} />
    <Text style={styles.banner}>{invite.status === 'accepted'
      ? (en ? 'You accepted. Waiting for Ngoc Mai to confirm the correct recipient.' : 'Bạn đã nhận lời. Đang chờ Ngọc Mai xác nhận đúng người.')
      : (en ? 'Accepting does not open shared data before the owner confirms the recipient.' : 'Chấp nhận chưa tự mở dữ liệu trước bước xác nhận của chủ hồ sơ.')}</Text>
    {invite.status === 'pending' ? <>
      <FamilyAction label={en ? 'Accept invitation' : 'Chấp nhận lời mời'} onPress={onAccept} />
      <FamilyAction label={en ? 'Decline' : 'Từ chối'} onPress={onDecline} variant="ghost" />
    </> : <Text style={styles.waiting}>{en ? 'Waiting for the owner to confirm.' : 'Đang chờ chủ hồ sơ xác nhận.'}</Text>}
  </FamilyCard>;
}
const styles = StyleSheet.create({
  title: { color: '#334844', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 8 },
  recipientNote: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginBottom: 6 },
  banner: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 13, padding: 11, marginTop: 13, marginBottom: 3, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17 },
  waiting: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 12 },
});
