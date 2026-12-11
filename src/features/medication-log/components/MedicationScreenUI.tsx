import { colors } from '../../../theme';
import { StyleSheet, Text } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import { AppAction } from '../../../components/AppAction';
import { AppInfoRow } from '../../../components/AppInfoRow';

const ink = 'colors.textHeading';
const green = 'colors.brand';

export function MedicationInfoRow({ label, value }: { label: string; value: string }) {
  return <AppInfoRow label={label} value={value} variant="medication" />;
}

export function MedicationAction({
  label, onPress, secondary = false, ghost = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; ghost?: boolean; disabled?: boolean;
}) {
  return <AppAction label={label} onPress={onPress} variant={ghost ? 'ghost' : secondary ? 'secondary' : 'primary'} styleVariant="medication" disabled={disabled} />;
}

export function MedicationCard({ children }: { children: React.ReactNode }) {
  return <AppCard>{children}</AppCard>;
}

export function MedicationScreenTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export const medicationScreenColors = { ink, green };

const styles = StyleSheet.create({
  title: { color: ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginBottom: 13 },
});
