import { colors } from '../../../theme';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyPermission } from '../components/FamilyFlowUI';

export function InviteFamilyScreen({ name, email, schedule, medicine, health, write, edit, en, onName, onEmail, onSchedule, onMedicine, onHealth, onWrite, onEdit, onReview }: {
  name: string; email: string; schedule: boolean; medicine: boolean; health: boolean; write: boolean; edit: boolean; en: boolean;
  onName: (v: string) => void; onEmail: (v: string) => void; onSchedule: (v: boolean) => void; onMedicine: (v: boolean) => void; onHealth: (v: boolean) => void; onWrite: (v: boolean) => void; onEdit: (v: boolean) => void; onReview: () => void;
}) {
  return <FamilyCard>
    <FamilyCardTitle>{en ? 'What would you like to share?' : 'Bạn muốn chia sẻ gì?'}</FamilyCardTitle>
    <Text style={styles.label}>{en ? 'Recipient' : 'Người nhận'}</Text>
    <TextInput value={name} onChangeText={onName} placeholder="Minh" style={styles.input} />
    <Text style={styles.label}>{en ? 'Recipient email' : 'Email người nhận'}</Text>
    <TextInput value={email} onChangeText={onEmail} autoCapitalize="none" keyboardType="email-address" placeholder="minh@example.com" style={styles.input} />
    <View style={styles.permissions}>
      <FamilyPermission label={en ? 'View medication schedules' : 'Xem lịch thuốc'} value={schedule} onChange={onSchedule} />
      <FamilyPermission label={en ? 'View medication records' : 'Xem ghi nhận thuốc'} value={medicine} onChange={onMedicine} />
      <FamilyPermission label={en ? 'View health records' : 'Xem dữ liệu sức khỏe'} value={health} onChange={onHealth} />
      <FamilyPermission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={onWrite} />
      <FamilyPermission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={onEdit} />
    </View>
    <Text style={styles.note}>{en ? 'Sharing is one-way from Ngoc Mai to Minh; your data is not shared back.' : 'Quyền chỉ theo chiều Ngọc Mai → Minh, không tự chia sẻ ngược.'}</Text>
    <FamilyAction label={en ? 'Review invitation' : 'Xem lại lời mời'} onPress={onReview} />
  </FamilyCard>;
}
const styles = StyleSheet.create({
  label: { color: '#657C70', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17, marginTop: 14, marginBottom: 7 },
  input: { minHeight: 47, borderWidth: 1, borderColor: 'colors.fieldBorder', borderRadius: 13, paddingHorizontal: 13, color: 'colors.textPrimary', backgroundColor: 'colors.surface', fontFamily: 'LatoRegular', fontSize: 14 },
  permissions: { marginTop: 14 },
  note: { color: 'colors.textSecondary', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 12 },
});
