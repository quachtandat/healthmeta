import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState(authFlowDraft.recoveryEmail || authFlowDraft.email);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { t } = useLanguage();

  const requestRecovery = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) { setError(t('invalidEmail')); return; }
    setBusy(true);
    setError('');
    authFlowDraft.recoveryEmail = normalizedEmail;
    try {
      await authService.recovery(normalizedEmail);
      router.push('/verify-reset-code');
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      if (__DEV__ && (code === 'NETWORK_ERROR' || code === 'TIMEOUT_ERROR' || code === 'UNKNOWN_ERROR')) {
        // The prototype includes a local OTP fixture because reset verification is not in the API contract yet.
        router.push('/verify-reset-code');
      } else {
        setError((cause as Error).message || 'Không gửi được hướng dẫn khôi phục.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>{t('findAccount')}</AuthHeading>
          <AuthText style={styles.description}>{t('recoveryDescription')}</AuthText>
          <AuthField label={t('email')} value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label={busy ? 'Đang gửi…' : t('sendInstructions')} disabled={busy} onPress={() => void requestRecovery()} />
          {__DEV__ ? <AuthText style={styles.hint}>Chế độ kiểm thử Frontend: mã demo 123456.</AuthText> : null}
        </AuthCard>
        <AuthPrimaryButton label={t('backToLogin')} variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, marginBottom: 16 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 10 },
  hint: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 12, textAlign: 'center' },
});
export default ForgotPasswordScreen;
