import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MedicationInfoRow } from './MedicationScreenUI';

export function MedicationReviewSheet({ visible, eyebrow = 'XEM LẠI TRƯỚC KHI TIẾP TỤC', title, rows, note, confirmLabel, backLabel, busy, onConfirm, onBack }: {
  visible: boolean; eyebrow?: string; title: string; rows: { label: string; value: string }[]; note: string;
  confirmLabel: string; backLabel: string; busy?: boolean; onConfirm: () => void; onBack: () => void;
}) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onBack}>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onBack} accessibilityRole="button" accessibilityLabel={backLabel} />
      <View style={styles.sheet}>
        <View style={styles.grip} />
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.rows}>{rows.map((row) => <MedicationInfoRow key={row.label} label={row.label} value={row.value} />)}</View>
        <Text style={styles.note}>{note}</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onConfirm} style={[styles.primary, busy && styles.disabled]}>
          <Text style={styles.primaryText}>{confirmLabel}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.secondary}>
          <Text style={styles.secondaryText}>{backLabel}</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26, backgroundColor: 'rgba(24,60,53,0.36)' },
  sheet: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 26, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 22, shadowColor: '#17382E', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 12 },
  grip: { width: 40, height: 4, borderRadius: 3, backgroundColor: '#DFE8E1', alignSelf: 'center', marginTop: -9, marginBottom: 18 },
  eyebrow: { color: '#496B58', fontFamily: 'LatoBold', fontSize: 12, letterSpacing: 1, marginBottom: 8 },
  title: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 20, lineHeight: 28, marginBottom: 10 },
  rows: { marginTop: 2 },
  note: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 13, marginBottom: 5 },
  primary: { minHeight: 48, borderRadius: 15, backgroundColor: '#087B68', alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  primaryText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  secondary: { minHeight: 48, borderRadius: 15, backgroundColor: '#EDF5EF', alignItems: 'center', justifyContent: 'center', marginTop: 8, borderWidth: 1, borderColor: '#DFE9E3' },
  secondaryText: { color: '#285E4C', fontFamily: 'LatoBold', fontSize: 16 },
  disabled: { opacity: 0.55 },
});
