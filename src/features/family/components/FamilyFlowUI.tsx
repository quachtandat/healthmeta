import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

const ink = '#334844';
const green = '#087B68';
const brandDark = '#167C70';

export function FamilyCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function FamilyCardTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.cardTitle}>{children}</Text>;
}

export function FamilyInfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>;
}

export function FamilyAction({ label, onPress, variant = 'primary', disabled = false }: {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'secondary'; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[styles.action, variant === 'primary' && styles.primary, variant === 'secondary' && styles.secondary, variant === 'ghost' && styles.ghost, disabled && styles.disabled]}>
    <Text style={[styles.actionText, variant === 'secondary' && styles.secondaryText, variant === 'ghost' && styles.ghostText]}>{label}</Text>
  </Pressable>;
}

export function FamilyPermission({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.permission}>
    <View style={[styles.checkbox, value && styles.checkboxOn]}>{value ? <Text style={styles.checkmark}>✓</Text> : null}</View>
    <Text style={styles.permissionText}>{label}</Text>
  </Pressable>;
}

export const familyFlowColors = { ink, green };

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, padding: 18, borderWidth: 1, borderColor: '#EDF1ED', marginBottom: 14, shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  cardTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 8 },
  infoRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  infoLabel: { flex: 1, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  infoValue: { flex: 1.2, color: ink, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  action: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
  primary: { backgroundColor: '#087B68' },
  secondary: { minHeight: 46, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9E3' },
  ghost: { minHeight: 40, paddingHorizontal: 9, paddingVertical: 9, backgroundColor: 'transparent' },
  actionText: { fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center', color: '#FFFFFF' },
  secondaryText: { color: '#526B61' },
  ghostText: { color: brandDark, fontFamily: 'LatoRegular', fontWeight: '400' },
  disabled: { opacity: 0.48 },
  permission: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  permissionText: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19 },
  checkbox: { width: 18, height: 18, borderWidth: 1, borderColor: '#AABBB2', borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: green, borderColor: green },
  checkmark: { color: '#FFFFFF', fontSize: 13, lineHeight: 15, fontFamily: 'LatoBold' },
});
