import { StyleSheet, Text } from 'react-native';
import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function ConfirmFamilyRecipientScreen({ invite, ownerName, en, onConfirm, onCancel }: {
  invite: FamilyInvite; ownerName: string; en: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return <FamilyCard>
    <FamilyCardTitle>{en ? 'Confirm the correct recipient' : 'Xác nhận đúng người nhận'}</FamilyCardTitle>
    <FamilyInfoRow label={en ? 'Recipient who accepted' : 'Người đã nhận lời'} value={invite.name} />
    <FamilyInfoRow label="Email" value={invite.email} />
    <FamilyInfoRow label={en ? 'Data owner' : 'Dữ liệu của'} value={ownerName} />
    <FamilyInfoRow label={en ? 'Invitation' : 'Lời mời'} value={invite.code} />
    <Text style={styles.notice}>{en ? 'Compare directly with the person you intend to share with before activating access.' : 'Đối chiếu trực tiếp với người bạn muốn chia sẻ trước khi kích hoạt.'}</Text>
    <FamilyAction label={en ? 'Correct person, activate sharing' : 'Đúng người, kích hoạt chia sẻ'} onPress={onConfirm} />
    <FamilyAction label={en ? 'Wrong recipient, cancel invitation' : 'Nhận nhầm, hủy lời mời'} onPress={onCancel} variant="ghost" />
  </FamilyCard>;
}
const styles = StyleSheet.create({
  notice: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginTop: 12 },
});
