import { colors } from '../../../theme';
import { StyleSheet, Text, View } from 'react-native';
import { FamilyAction, FamilyCard, FamilyInfoRow } from '../components/FamilyFlowUI';
import type { FamilyInvite } from '../types/familyTypes';

export function CreatedFamilyInviteScreen({ invite, en, onCopy, onCancel }: { invite: FamilyInvite; en: boolean; onCopy: () => void; onCancel: () => void }) {
  return <>
    <FamilyCard>
      <View style={styles.largeIcon}><Text style={styles.mailGlyph}>✉</Text></View>
      <Text style={styles.title}>{en ? 'Invitation created' : 'Đã tạo lời mời'}</Text>
      <View style={styles.status}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>{invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận') : (en ? 'Awaiting Minh response' : 'Chờ Minh phản hồi')}</Text>
      </View>
      <FamilyInfoRow label={en ? 'Invitation code' : 'Mã lời mời'} value={invite.code} />
      <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={invite.email} />
      <FamilyInfoRow label={en ? 'Status' : 'Trạng thái'} value={en ? 'No data access yet' : 'Chưa cấp quyền dữ liệu'} />
      <FamilyAction label={en ? 'Copy invitation code' : 'Sao chép mã lời mời'} onPress={onCopy} />
      <FamilyAction label={en ? 'Cancel pending invitation' : 'Hủy lời mời đang chờ'} onPress={onCancel} variant="ghost" />
    </FamilyCard>
    <Text style={styles.hint}>{en ? 'To test the recipient side, switch to Minh in the role selector or open the recipient step in the flow map.' : 'Để thử phía người nhận, chọn Minh ở thanh vai hoặc mở bước người nhận trên sơ đồ.'}</Text>
  </>;
}
const styles = StyleSheet.create({
  largeIcon: { width: 65, height: 65, borderRadius: 22, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginTop: 2, marginBottom: 18 },
  mailGlyph: { color: '#32A78C', fontSize: 28, lineHeight: 34 },
  title: { color: 'colors.textPrimary', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, textAlign: 'center', marginBottom: 10 },
  status: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'colors.warningSurface', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, marginBottom: 8 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#9B742C' },
  statusText: { color: '#9B742C', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14 },
  hint: { color: 'colors.textSecondary', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 0, paddingHorizontal: 4 },
});
