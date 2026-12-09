import { StyleSheet, Text } from 'react-native';
import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function ReceivedFamilyInviteScreen({ invite, en, onAccept, onDecline }: { invite: FamilyInvite; en: boolean; onAccept: () => void; onDecline: () => void }) {
  const has = (...terms: string[]) => invite.scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term)));
  const permission = (label: string, ...terms: string[]) => <FamilyInfoRow label={label} value={has(...terms) ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')} />;
  return <FamilyCard>
    <FamilyCardTitle>{en ? 'Connection invitation' : 'Lời mời kết nối'}</FamilyCardTitle>
    <FamilyInfoRow label={en ? 'Sharer' : 'Người chia sẻ'} value={en ? 'Ngoc Mai' : 'Ngọc Mai'} />
    <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={invite.name} />
    <FamilyInfoRow label="Email" value={invite.email} />
    {permission(en ? 'Medication schedules' : 'Lịch thuốc', 'lịch thuốc', 'medication schedules')}
    {permission(en ? 'Medication records' : 'Ghi nhận thuốc', 'ghi nhận thuốc', 'medication records')}
    {permission(en ? 'Health records' : 'Sức khỏe', 'sức khỏe', 'health records')}
    <FamilyInfoRow label={en ? 'On your behalf' : 'Nhập hộ'} value={has('nhập hộ', 'on your behalf', 'can enter') ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép')} />
    <Text style={styles.notice}>{en ? 'Accepting does not open shared data before the owner confirms the recipient.' : 'Chấp nhận chưa mở dữ liệu trước khi chủ hồ sơ xác nhận đúng người nhận.'}</Text>
    {invite.status === 'pending' ? <>
      <FamilyAction label={en ? 'Accept invitation' : 'Chấp nhận lời mời'} onPress={onAccept} />
      <FamilyAction label={en ? 'Decline' : 'Từ chối'} onPress={onDecline} variant="ghost" />
    </> : <Text style={styles.waiting}>{invite.status === 'accepted' ? (en ? 'You accepted. Waiting for the owner to confirm.' : 'Bạn đã nhận lời. Đang chờ chủ hồ sơ xác nhận.') : (en ? 'This invitation is no longer active.' : 'Lời mời này không còn hiệu lực.')}</Text>}
  </FamilyCard>;
}
const styles = StyleSheet.create({
  notice: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 13, padding: 12, marginTop: 12, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19 },
  waiting: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 12 },
});
