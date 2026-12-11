import { colors } from '../../../theme';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FamilyInvite } from '../types/familyTypes';
import { FamilyCard } from '../components/FamilyFlowUI';

const permissionItems = [
  { label: 'Lịch thuốc', terms: ['lịch thuốc', 'medication schedules'], kind: 'view' },
  { label: 'Ghi nhận thuốc', terms: ['ghi nhận thuốc', 'medication records'], kind: 'view' },
  { label: 'Sức khỏe', terms: ['sức khỏe', 'dữ liệu sức khỏe', 'health records'], kind: 'view' },
  { label: 'Nhập hộ', terms: ['nhập hộ', 'on your behalf', 'can enter'], kind: 'action' },
  { label: 'Hiệu chỉnh', terms: ['hiệu chỉnh', 'amend', 'can amend'], kind: 'action' },
] as const;

export function ConnectionPermissionsScreen({ invite, en, children, onBackToFamily }: {
  invite: FamilyInvite;
  en: boolean;
  isCaregiver: boolean;
  children?: ReactNode;
  onBackToFamily: () => void;
}) {
  const scopes = invite.scopes.map(scope => scope.toLocaleLowerCase());
  const hasScope = (terms: readonly string[]) => scopes.some(scope => terms.some(term => scope.includes(term)));
  const owner = invite.ownerName || (en ? 'Ngoc Mai' : 'Ngọc Mai');
  const recipient = invite.name || 'Minh';
  const active = invite.status === 'active';
  // HM-SCR-17 represents an existing grant, not an invitation awaiting acceptance.
  const statusLabel = active ? (en ? 'Active' : 'Đang hiệu lực') : (en ? 'Sharing stopped' : 'Đã ngừng chia sẻ');

  return <>
    <FamilyCard style={styles.card}>
      <Text style={styles.direction}>{owner} → {recipient}</Text>
      <View style={[styles.statusPill, !active && styles.statusPillNeutral]}>
        <View style={[styles.statusDot, !active && styles.statusDotNeutral]} />
        <Text style={[styles.statusText, !active && styles.statusTextNeutral]}>{statusLabel}</Text>
      </View>
      <View style={styles.permissions}>
        {permissionItems.map(item => {
          const allowed = hasScope(item.terms);
          const value = item.kind === 'view'
            ? (allowed ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không được chia sẻ'))
            : (allowed ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép'));
          const english: Record<string, string> = {
            'Lịch thuốc': 'Medication schedule',
            'Ghi nhận thuốc': 'Medication records',
            'Sức khỏe': 'Health',
            'Nhập hộ': 'Enter on behalf',
            'Hiệu chỉnh': 'Amend records',
          };
          return <View key={item.label} style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>{en ? english[item.label] : item.label}</Text>
            <Text style={[styles.permissionValue, allowed ? styles.allowed : styles.denied]}>{value}</Text>
          </View>;
        })}
      </View>
      <Text style={styles.noteText}>{en
        ? 'Changes apply only to this sharing direction.'
        : 'Thay đổi chỉ áp dụng cho chiều chia sẻ này.'}</Text>
      {children}
    </FamilyCard>
    <Pressable onPress={onBackToFamily} accessibilityRole="button" style={styles.backButton}>
      <Text style={styles.backText}>{en ? 'Back to family' : 'Về gia đình'}</Text>
    </Pressable>
  </>;
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  direction: { color: 'colors.textPrimary', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24 },
  statusPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'colors.surfaceSuccess', borderRadius: 15, paddingHorizontal: 10, paddingVertical: 6, marginTop: 10, marginBottom: 8 },
  statusPillNeutral: { backgroundColor: '#EDF1F0' },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#126747' },
  statusDotNeutral: { backgroundColor: '#4D675A' },
  statusText: { color: '#126747', fontFamily: 'LatoBold', fontSize: 11, lineHeight: 16 },
  statusTextNeutral: { color: '#4D675A' },
  permissions: { marginTop: 2 },
  permissionRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', paddingVertical: 9 },
  permissionLabel: { flex: 1, color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  permissionValue: { fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  allowed: { color: 'colors.brand' },
  denied: { color: '#8B9690' },
  noteText: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 12, marginBottom: 4 },
  backButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 2, marginBottom: 12 },
  backText: { color: 'colors.brand', fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20 },
});
