import { Pressable, StyleSheet, Text, View } from 'react-native';

const ink = '#334844';
const green = '#167C70';

export function MedicationInfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.info}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>;
}

export function MedicationAction({
  label, onPress, secondary = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text>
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', padding: 18, marginBottom: 12, shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  title: { color: ink, fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 },
  info: { minHeight: 42, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  infoLabel: { flex: 1, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  infoValue: { flex: 1, color: ink, fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  action: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, marginTop: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: green },
  actionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14, textAlign: 'center' },
  secondary: { backgroundColor: '#EDF5EF', borderWidth: 1, borderColor: '#DFE9E3' },
  secondaryText: { color: '#285E4C' },
  disabled: { opacity: 0.48 },
});
