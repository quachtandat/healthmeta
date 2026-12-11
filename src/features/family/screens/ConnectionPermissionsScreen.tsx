import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FamilyInvite } from '../types/familyTypes';
import { FamilyCard, FamilyCardTitle } from '../components/FamilyFlowUI';

const permissionItems = [
  { label: 'Lịch thuốc', terms: ['lịch thuốc', 'medication schedules'], canView: true },
  { label: 'Ghi nhận thuốc', terms: ['ghi nhận thuốc', 'medication records'], canView: true },
  { label: 'Sức khỏe', terms: ['sức khỏe', 'dữ liệu sức khỏe', 'health records'], canView: true },
  { label: 'Nhập hộ', terms: ['nhập hộ', 'on your behalf', 'can enter'], canView: false },
  { label: 'Hiệu chỉnh', terms: ['hiệu chỉnh', 'amend', 'can amend'], canView: false },
];

export function ConnectionPermissionsScreen({ invite, en, children, onBackToFamily }: {
  invite: FamilyInvite;
  en: boolean;
  isCaregiver: boolean;
  children?: ReactNode;
  onBackToFamily: () => void;
}) {
  const scopes = invite.scopes.map(scope => scope.toLocaleLowerCase());
  const hasScope = (terms: string[]) => scopes.some(scope => terms.some(term => scope.includes(term)));
  const owner = invite.ownerName || (en ? 'Ngoc Mai' : 'Ngọc Mai');
  const recipient = invite.name || 'Minh';
  const statusLabel = invite.status === 'active'
    ? (en ? 'Sharing active' : 'Đang chia sẻ')
    : invite.status === 'revoked' || invite.status === 'canceled'
      ? (en ? 'Sharing stopped' : 'Đã ngừng chia sẻ')
      : invite.status === 'left'
        ? (en ? 'Connection left' : 'Đã rời kết nối')
        : invite.status === 'accepted'
          ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận')
          : (en ? 'Invitation pending' : 'Lời mời đang chờ');

  return <>
    <FamilyCard style={styles.card}>
      <FamilyCardTitle>{en ? 'Connection permissions' : 'Quyền kết nối'}</FamilyCardTitle>
      <Text style={styles.direction}>{owner} → {recipient}</Text>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, invite.status === 'active' && styles.statusDotActive]} />
        <Text style={styles.statusText}>{statusLabel}</Text>
      </View>
      <View style={styles.permissions}>
        {permissionItems.map(item => {
          const allowed = hasScope(item.terms);
          const value = item.canView
            ? (allowed ? (en ? 'Can view' : 'Được xem') : (en ? 'No access' : 'Không được phép'))
            : (allowed ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép'));
          const english: Record<string, string> = {
            'Lịch thuốc': 'Medication schedule',
            'Ghi nhận thuốc': 'Medication records',
            'Sức khỏe': 'Health',
            'Nhập hộ': 'Enter on behalf',
            'Hiệu chỉnh': 'Edit records',
          };
          return <View key={item.label} style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>{en ? english[item.label] : item.label}</Text>
            <Text style={[styles.permissionValue, allowed ? styles.allowed : styles.denied]}>{value}</Text>
          </View>;
        })}
      </View>
      <View style={styles.note}>
        <Text style={styles.noteText}>{en
          ? 'Changes apply only to this sharing direction.'
          : 'Thay đổi chỉ áp dụng cho chiều chia sẻ này.'}</Text>
      </View>
      {children}
    </FamilyCard>
    <Pressable onPress={onBackToFamily} accessibilityRole="button" style={styles.backButton}>
      <Text style={styles.backText}>{en ? 'Back to family' : 'Về gia đình'}</Text>
    </Pressable>
  </>;
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  direction: { color: '#334844', fontFamily: 'LatoBold', fontSize: 15, lineHeight: 22, marginTop: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#A1AAA5' },
  statusDotActive: { backgroundColor: '#087B68' },
  statusText: { color: '#657C70', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18 },
  permissions: { marginTop: 4 },
  permissionRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', paddingVertical: 9 },
  permissionLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  permissionValue: { fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  allowed: { color: '#087B68' },
  denied: { color: '#8B9690' },
  note: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 14, marginBottom: 2 },
  noteText: { color: '#5D7B6B', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  backButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 2, marginBottom: 12 },
  backText: { color: '#087B68', fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20 },
});
