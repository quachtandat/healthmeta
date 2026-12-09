import { StyleSheet, Text, View } from 'react-native';
import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function CreatedFamilyInviteScreen({ invite, en, onCopy, onCancel }: { invite: FamilyInvite; en: boolean; onCopy: () => void; onCancel: () => void }) {
  return <>
  <FamilyCard>
    <View style={styles.icon}><Text style={styles.mail}>✉</Text></View>
    <FamilyCardTitle>{en ? 'Invitation created' : 'Đã tạo lời mời'}</FamilyCardTitle>
    <Text style={styles.status}>{invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận') : (en ? 'Awaiting recipient response' : 'Chờ người nhận phản hồi')}</Text>
    <FamilyInfoRow label={en ? 'Invitation code' : 'Mã lời mời'} value={invite.code} />
    <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={invite.name} />
    <FamilyInfoRow label="Email" value={invite.email} />
    <FamilyInfoRow label={en ? 'Status' : 'Trạng thái'} value={en ? 'No data access yet' : 'Chưa cấp quyền dữ liệu'} />
    <FamilyAction label={en ? 'Copy invitation code' : 'Sao chép mã lời mời'} onPress={onCopy} />
    <FamilyAction label={en ? 'Cancel pending invitation' : 'Hủy lời mời đang chờ'} onPress={onCancel} variant="ghost" />
  </FamilyCard>
  <Text style={styles.hint}>{en ? 'To try the recipient flow, sign in with Minh from the account switcher.' : 'Để thử nhận lời mời này, đăng nhập tài khoản Minh ở phần đổi tài khoản.'}</Text>
  </>;
}
const styles = StyleSheet.create({
  icon: { width: 58, height: 58, borderRadius: 29, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginBottom: 14 },
  mail: { fontSize: 26, color: '#087B68' },
  hint: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 14 },
  status: { alignSelf: 'flex-start', color: '#9B742C', backgroundColor: '#FFF3D6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15, overflow: 'hidden', fontFamily: 'LatoBold', fontSize: 10, marginBottom: 8 },
});
