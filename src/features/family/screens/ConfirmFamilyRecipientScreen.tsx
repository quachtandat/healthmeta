import { colors } from '../../../theme';
import { StyleSheet, Text } from 'react-native';
import { FamilyAction, FamilyCard, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

function maskEmail(email: string) {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  return `${local.slice(0, 1)}***@${domain}`;
}

export function ConfirmFamilyRecipientScreen({ invite, ownerName, en, onConfirm, onCancel }: {
  invite: FamilyInvite; ownerName: string; en: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return <FamilyCard>
    <Text style={styles.title}>{en ? 'Is this Minh?' : `Có đúng là ${invite.name || 'Minh'}?`}</Text>
    <FamilyInfoRow label={en ? 'Account that accepted' : 'Tài khoản đã nhận'} value={maskEmail(invite.email)} />
    <FamilyInfoRow label={en ? 'Display name' : 'Tên hiển thị'} value={invite.name} />
    <FamilyInfoRow label={en ? 'Data owner' : 'Dữ liệu của'} value={ownerName} />
    <FamilyInfoRow label={en ? 'Permissions to review' : 'Quyền được xem lại'} value={en ? 'Medication / Health as invited' : 'Thuốc / Sức khỏe theo lời mời'} />
    <Text style={styles.notice}>{en ? 'Compare directly with the person you intend to share with before activating access.' : 'Đối chiếu trực tiếp với người bạn muốn chia sẻ trước khi kích hoạt.'}</Text>
    <FamilyAction label={en ? 'Correct person, activate sharing' : 'Đúng người, kích hoạt chia sẻ'} onPress={onConfirm} />
    <FamilyAction label={en ? 'Wrong recipient, cancel invitation' : 'Nhận nhầm, hủy lời mời'} onPress={onCancel} variant="ghost" />
  </FamilyCard>;
}
const styles = StyleSheet.create({
  title: { color: 'colors.textPrimary', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 },
  notice: { color: 'colors.textMuted', backgroundColor: '#EEF7F1', borderRadius: 13, padding: 11, marginTop: 13, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17 },
});
