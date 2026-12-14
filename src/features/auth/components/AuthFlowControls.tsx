import { colors } from '../../../theme';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { authPalette } from './AuthFlowLayout';

const gradientImage = require('../../../assets/cta-gradient.png');

type AuthFieldProps = TextInputProps & {
  label: string;
  error?: string;
};

export function AuthField({ label, error, style, ...inputProps }: AuthFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        style={[styles.input, error ? styles.inputError : null, style]}
        placeholderTextColor="#9AA9A2"
        selectionColor={authPalette.brandDark}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function AuthPrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link' | 'gradient';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' ? styles.secondaryButton : null,
        variant === 'link' ? styles.linkButton : null,
        variant === 'gradient' ? styles.gradientButton : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {variant === 'gradient' ? <Image pointerEvents="none" source={gradientImage} resizeMode="stretch" style={[StyleSheet.absoluteFill, styles.gradientImage]} /> : null}
      <Text style={[
        styles.buttonText,
        variant === 'secondary' ? styles.secondaryText : null,
        variant === 'link' ? styles.linkText : null,
        variant === 'gradient' ? styles.gradientText : null,
      ]}>{label}</Text>
    </Pressable>
  );
}

export function AuthCheckBox({
  label,
  checked,
  onToggle,
  error,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  error?: string;
}) {
  return (
    <View>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onToggle} style={styles.checkboxRow}>
        <View style={[styles.checkbox, checked ? styles.checkboxChecked : null]}>
          {checked ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
        <Text style={styles.checkboxLabel}>{label}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function useFormErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return {
    errors,
    setErrors,
    clearError: (key: string) => setErrors((current) => ({ ...current, [key]: '' })),
  };
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const styles = StyleSheet.create({
  field: { gap: 7, marginBottom: 16 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
  input: {
    height: 47,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: authPalette.fieldBorder,
    backgroundColor: '#FFFFFF',
    color: authPalette.ink,
    fontFamily: 'LatoRegular',
    fontSize: 16,
  },
  inputError: { borderColor: authPalette.error },
  error: { marginTop: 3, color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 18 },
  button: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 15,
    marginTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: authPalette.brand,
  },
  buttonText: { color: colors.surface, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22, textAlign: 'center' },
  secondaryButton: { borderWidth: 1, borderColor: '#DFE9E3', backgroundColor: '#EDF5EF' },
  secondaryText: { color: '#285E4C' },
  linkButton: { minHeight: 48, marginTop: 10, backgroundColor: 'transparent' },
  linkText: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontWeight: '400', fontSize: 16, lineHeight: 23 },
  gradientButton: { backgroundColor: 'transparent' },
  gradientText: { color: '#254F3C' },
  gradientImage: { borderRadius: 15 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  checkboxRow: { minHeight: 40, paddingVertical: 11, flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  checkbox: { width: 19, height: 19, borderWidth: 1, borderColor: '#85968E', borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: authPalette.brand, borderColor: authPalette.brand },
  checkMark: { color: colors.surface, fontSize: 14, lineHeight: 17 },
  checkboxLabel: { flex: 1, color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
});
