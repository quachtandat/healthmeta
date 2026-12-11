import { StyleSheet, Text, View } from 'react-native';
import type { FamilyInvite } from '../types/familyTypes';
import { FamilyCard, FamilyCardTitle } from '../components/FamilyFlowUI';

const permissionItems = [
  { label: 'Lịch thuốc', terms: ['lịch thuốc', 'medication schedules'] },
  { label: 'Ghi nhận thuốc', terms: ['ghi nhận thuốc', 'medication records'] },
  { label: 'Dữ liệu sức khỏe', terms: ['dữ liệu sức khỏe', 'health records'] },
  { label: 'Cho phép nhập hộ', terms: ['nhập hộ', 'on your behalf', 'can enter'] },
  { label: 'Cho phép hiệu chỉnh', terms: ['hiệu chỉnh', 'amend'] },
];

export function ConnectionPermissionsScreen({ invite, en, isCaregiver }: {
  invite: FamilyInvite; en: boolean; isCaregiver: boolean;
}) {
  const scopes = invite.scopes.map(scope => scope.toLocaleLowerCase());
  const hasScope = (terms: string[]) => scopes.some(scope => terms.some(term => scope.includes(term)));
  const owner = invite.ownerName || (en ? 'Ngoc Mai' : 'Ngọc Mai');
  const recipient = invite.name || 'Minh';
  const active = invite.status === 'active';
  const statusLabel = active ? (en ? 'Active' : 'Đang hiệu lực')
    : invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận')
    : invite.status === 'pending' ? (en ? 'Invitation pending' : 'Lời mời đang chờ')
    : (en ? 'Connection ended' : 'Kết nối đã kết thúc');
  const englishLabels: Record<string, string> = {
    'Lịch thuốc': 'Medication schedules',
    'Ghi nhận thuốc': 'Medication records',
    'Dữ liệu sức khỏe': 'Health records',
    'Cho phép nhập hộ': 'Allow entries on your behalf',
    'Cho phép hiệu chỉnh': 'Allow amendments',
  };

  return <FamilyCard style={styles.card}>
    <FamilyCardTitle>{en ? 'Connection permissions' : 'Quyền kết nối'}</FamilyCardTitle>
    <Text style={styles.direction}>{owner} → {recipient}</Text>
    <View style={styles.status}>
      <View style={styles.dot} />
      <Text style={styles.statusText}>{statusLabel}</Text>
    </View>
    <Text style={styles.sectionTitle}>{en ? 'Granted permissions' : 'Phạm vi được cấp'}</Text>
    {permissionItems.map(item => {
      const enabled = hasScope(item.terms);
      return <View key={item.label} style={styles.permissionRow}>
        <Text style={styles.permissionLabel}>{en ? englishLabels[item.label] : item.label}</Text>
        <View style={[styles.indicator, enabled && active && styles.indicatorOn]}>
          <Text style={[styles.indicatorText, enabled && active && styles.indicatorTextOn]}>{enabled && active ? '✓' : '—'}</Text>
        </View>
      </View>;
    })}
    <View style={styles.note}>
      <Text style={styles.noteText}>{en
        ? 'These permissions apply only to this sharing direction.'
        : 'Thay đổi chỉ áp dụng cho chiều chia sẻ này.'}</Text>
    </View>
    {isCaregiver ? <Text style={styles.footer}>{en
      ? 'You can access only the data groups and actions listed above.'
      : 'Bạn chỉ được xem hoặc thao tác trong các phạm vi được liệt kê ở trên.'}</Text> : null}
  </FamilyCard>;
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  direction: { color: '#334844', fontFamily: 'LatoBold', fontSize: 15, lineHeight: 22, marginTop: 2 },
  status: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#E6F3EC', borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7, marginTop: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#087B68' },
  statusText: { color: '#087B68', fontFamily: 'LatoBold', fontSize: 11 },
  sectionTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20, marginTop: 20, marginBottom: 4 },
  permissionRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', paddingVertical: 9 },
  permissionLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  indicator: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#F0F3F1', alignItems: 'center', justifyContent: 'center' },
  indicatorOn: { backgroundColor: '#E5F5EE' },
  indicatorText: { color: '#A1B1A7', fontSize: 12, fontFamily: 'LatoBold' },
  indicatorTextOn: { color: '#087B68' },
  note: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 14 },
  noteText: { color: '#5D7B6B', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  footer: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 12 },
});
