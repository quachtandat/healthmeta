import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';

type ActionVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ActionStyleVariant = 'family' | 'medication';

export function AppAction({
  label,
  onPress,
  variant = 'primary',
  styleVariant = 'medication',
  disabled = false,
  style,
  labelStyle,
}: {
  label: string;
  onPress: () => void;
  variant?: ActionVariant;
  styleVariant?: ActionStyleVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}) {
  const family = styleVariant === 'family';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        family ? styles.familyAction : styles.medicationAction,
        variant === 'primary' && (family ? styles.familyPrimary : styles.medicationPrimary),
        variant === 'secondary' && (family ? styles.familySecondary : styles.medicationSecondary),
        variant === 'ghost' && (family ? styles.familyGhost : styles.medicationGhost),
        variant === 'danger' && styles.danger,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text
        style={[
          styles.actionText,
          family ? styles.familyText : styles.medicationText,
          variant === 'secondary' && (family ? styles.familySecondaryText : styles.medicationSecondaryText),
          variant === 'ghost' && (family ? styles.familyGhostText : styles.medicationGhostText),
          labelStyle,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
  familyAction: {},
  medicationAction: { width: '100%' },
  familyPrimary: { backgroundColor: '#087B68' },
  medicationPrimary: { backgroundColor: '#087B68' },
  familySecondary: { minHeight: 46, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9E3' },
  medicationSecondary: { backgroundColor: '#EDF5EF', borderWidth: 1, borderColor: '#DFE9E3' },
  familyGhost: { minHeight: 40, paddingHorizontal: 9, paddingVertical: 9, backgroundColor: 'transparent' },
  medicationGhost: { minHeight: 40, backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 9 },
  danger: { backgroundColor: '#B34232' },
  actionText: { fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center', color: '#FFFFFF' },
  familyText: {},
  medicationText: {},
  familySecondaryText: { color: '#526B61' },
  medicationSecondaryText: { color: '#285E4C' },
  familyGhostText: { color: '#167C70', fontFamily: 'LatoRegular', fontWeight: '400' },
  medicationGhostText: { color: '#096957', fontFamily: 'LatoRegular', fontWeight: '400' },
  disabled: { opacity: 0.48 },
});
