import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthCheckBox, AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function SignUpScreen() {
  const [fullName, setFullName] = useState(authFlowDraft.fullName);
  const [email, setEmail] = useState(authFlowDraft.email);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const { t } = useLanguage();

  const register = () => {
    if (!fullName.trim()) { setError(t('nameRequired')); return; }
    if (!isValidEmail(email)) { setError(t('invalidEmail')); return; }
    if (password.length < 6) { setError(t('passwordMin')); return; }
    if (password !== confirmPassword) { setError(t('passwordMismatch')); return; }
    if (!termsAccepted) { setError(t('acceptPolicy')); return; }

    // Keep only non-sensitive navigation data in memory; registration remains a Backend operation.
    authFlowDraft.fullName = fullName.trim();
    authFlowDraft.email = email.trim().toLowerCase();
    router.push('/verify-email');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Bắt đầu cùng HealMata</AuthHeading>
          <AuthField label={t('displayName')} value={fullName} onChangeText={(value) => { setFullName(value); setError(''); }} placeholder="Ngọc Mai" autoCapitalize="words" autoComplete="name" textContentType="name" />
          <AuthField label={t('email')} value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai.moi@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <AuthField label={t('password')} value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry placeholder={t('passwordMin')} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
          <AuthField label={t('confirmPassword')} value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry placeholder={t('confirmPassword')} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
          <AuthCheckBox label="Tôi đã đọc điều khoản và chính sách riêng tư" checked={termsAccepted} onToggle={() => setTermsAccepted((value) => !value)} />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Tạo tài khoản" onPress={register} />
        </AuthCard>
        <AuthPrimaryButton label="Đã có tài khoản? Đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
export default SignUpScreen;
