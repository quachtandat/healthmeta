import { colors } from '../../../theme';
import type { ReactNode } from 'react';
import { AppCard } from '../../../components/AppCard';
import { AppAction } from '../../../components/AppAction';
import { AppInfoRow } from '../../../components/AppInfoRow';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

const ink = colors.textPrimary;
const green = colors.brand;

export function FamilyCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <AppCard style={style}>{children}</AppCard>;
}

export function FamilyCardTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.cardTitle}>{children}</Text>;
}

export function FamilyInfoRow({ label, value }: { label: string; value: string }) {
  return <AppInfoRow label={label} value={value} variant="family" />;
}

export function FamilyAction({ label, onPress, variant = 'primary', disabled = false }: {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'secondary'; disabled?: boolean;
}) {
  return <AppAction label={label} onPress={onPress} variant={variant} styleVariant="family" disabled={disabled} />;
}

export function FamilyPermission({ label, value, onChange, variant = 'default' }: { label: string; value: boolean; onChange: (value: boolean) => void; variant?: 'default' | 'owner' }) {
  const owner = variant === 'owner';
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={[styles.permission, owner && styles.ownerPermission]}>
    {owner ? <Text style={styles.ownerPermissionText}>{label}</Text> : null}
    <View style={[styles.checkbox, owner && styles.ownerCheckbox, value && styles.checkboxOn]}>{value ? <Text style={styles.checkmark}>✓</Text> : null}</View>
    {!owner ? <Text style={styles.permissionText}>{label}</Text> : null}
  </Pressable>;
}

export const familyFlowColors = { ink, green };

const styles = StyleSheet.create({
  cardTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 8 },
  permission: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  permissionText: { flex: 1, color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  ownerPermission: { justifyContent: 'space-between', paddingVertical: 7 },
  ownerPermissionText: { flex: 1, paddingRight: 10, color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13 },
  ownerCheckbox: { width: 20, height: 20, borderWidth: 1.5, borderColor: '#B8CBC0', borderRadius: 5 },
  checkbox: { width: 18, height: 18, borderWidth: 1, borderColor: '#AABBB2', borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: green, borderColor: green },
  checkmark: { color: '#FFFFFF', fontSize: 13, lineHeight: 15, fontFamily: 'LatoBold' },
});
