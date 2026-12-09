import { Pressable, StyleSheet, Text, View } from 'react-native';

const ink = '#29483E';
const green = '#087B68';

export function MedicationInfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.info}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>;
}

export function MedicationAction({
  label, onPress, secondary = false, ghost = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; ghost?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[styles.action, secondary && styles.secondary, ghost && styles.ghost, disabled && styles.disabled]}>
    <Text style={[styles.actionText, secondary && styles.secondaryText, ghost && styles.ghostText]}>{label}</Text>
  </Pressable>;
}

export function MedicationCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function MedicationScreenTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export const medicationScreenColors = { ink, green };

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', padding: 18, marginBottom: 14, shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  title: { color: ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginBottom: 13 },
  info: { minHeight: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  infoLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  infoValue: { flex: 1.25, color: ink, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, textAlign: 'right' },
  action: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 12, marginTop: 10, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: green },
  actionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  secondary: { backgroundColor: '#EDF5EF', borderWidth: 1, borderColor: '#DFE9E3' },
  secondaryText: { color: '#285E4C' },
  ghost: { minHeight: 40, backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 9 },
  ghostText: { color: '#096957', fontFamily: 'LatoRegular', fontWeight: '400' },
  disabled: { opacity: 0.48 },
});
