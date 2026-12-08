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
  card: { backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: '#E5EEE8', padding: 18, marginBottom: 14, shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.035, shadowRadius: 18, elevation: 1 },
  title: { color: ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 26, marginBottom: 13 },
  info: { minHeight: 43, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  infoLabel: { flex: 1, color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  infoValue: { flex: 1.25, color: ink, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, textAlign: 'right' },
  action: { minHeight: 49, paddingHorizontal: 16, paddingVertical: 12, marginTop: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: green },
  actionText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22, textAlign: 'center' },
  secondary: { backgroundColor: '#EDF5EF', borderWidth: 1, borderColor: '#DCE9E0' },
  secondaryText: { color: '#285E4C' },
  disabled: { opacity: 0.48 },
});
