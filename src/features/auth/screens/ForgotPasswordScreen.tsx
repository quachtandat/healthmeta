import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const { t } = useLanguage();
  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>{t('findAccount')}</AuthHeading>
          <AuthText style={styles.description}>{t('recoveryDescription')}</AuthText>
          <AuthField label={t('email')} value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label={busy ? 'Đang gửi…' : t('sendInstructions')} disabled={busy || sent} onPress={() => {
            if (!isValidEmail(email)) { setError(t('invalidEmail')); return; }
            setBusy(true); setError('');
            void authService.recovery(email.trim().toLowerCase()).then(() => { authFlowDraft.email = email.trim(); setSent(true); }).catch((cause) => setError((cause as Error).message || 'Không gửi được hướng dẫn khôi phục.')).finally(() => setBusy(false));
          }} />
          {sent ? <AuthText style={styles.description}>Nếu tài khoản phù hợp, hướng dẫn khôi phục sẽ được gửi qua email. Bạn có thể yêu cầu gửi lại sau 60 giây.</AuthText> : null}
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
});

export default ForgotPasswordScreen;
