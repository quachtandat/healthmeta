import { colors } from '../theme';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type InfoVariant = 'family' | 'medication';

export function AppInfoRow({
  label,
  value,
  variant = 'medication',
  style,
}: {
  label: string;
  value: string;
  variant?: InfoVariant;
  style?: StyleProp<ViewStyle>;
}) {
  const family = variant === 'family';
  return (
    <View style={[styles.row, family ? styles.familyRow : styles.medicationRow, style]}>
      <Text style={[styles.label, family ? styles.familyLabel : styles.medicationLabel]}>{label}</Text>
      <Text style={[styles.value, family ? styles.familyValue : styles.medicationValue]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  familyRow: { minHeight: 40, alignItems: 'center' },
  medicationRow: { minHeight: 0, alignItems: 'flex-start' },
  label: { fontFamily: 'LatoRegular' },
  value: { fontFamily: 'LatoRegular', textAlign: 'right' },
  familyLabel: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  familyValue: { flex: 1.2, color: colors.textPrimary, fontSize: 12, lineHeight: 18 },
  medicationLabel: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  medicationValue: { flex: 1.25, maxWidth: '62%', color: colors.textHeading, fontSize: 14, lineHeight: 21 },
});
