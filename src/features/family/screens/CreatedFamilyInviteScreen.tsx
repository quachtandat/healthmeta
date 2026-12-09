import { StyleSheet, Text } from 'react-native';
import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function CreatedFamilyInviteScreen({ invite, en, onCopy, onCancel }: { invite: FamilyInvite; en: boolean; onCopy: () => void; onCancel: () => void }) {
  return <>
  <FamilyCard>
    <FamilyCardTitle>{en ? 'Invitation created' : 'Đã tạo lời mời'}</FamilyCardTitle>
    <Text style={styles.status}>{invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận') : (en ? 'Awaiting recipient response' : 'Chờ người nhận phản hồi')}</Text>
    <FamilyInfoRow label={en ? 'Invitation code' : 'Mã lời mời'} value={invite.code} />
    <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={invite.name} />
    <FamilyInfoRow label="Email" value={invite.email} />
    <FamilyInfoRow label={en ? 'Status' : 'Trạng thái'} value={en ? 'No data access yet' : 'Chưa cấp quyền dữ liệu'} />
    <FamilyAction label={en ? 'Copy invitation code' : 'Sao chép mã lời mời'} onPress={onCopy} />
    <FamilyAction label={en ? 'Cancel pending invitation' : 'Hủy lời mời đang chờ'} onPress={onCancel} variant="ghost" />
  </FamilyCard>
  <Text style={styles.hint}>{en ? 'To respond, sign out and sign in with the invited recipient account (Minh).' : 'Để phản hồi, đăng xuất rồi đăng nhập bằng tài khoản người nhận (Minh).'}</Text>
  </>;
}
const styles = StyleSheet.create({
  hint: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 14 },
  status: { alignSelf: 'flex-start', color: '#9B742C', backgroundColor: '#FFF3D6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15, overflow: 'hidden', fontFamily: 'LatoBold', fontSize: 10, marginBottom: 8 },
});
