import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authStore } from '../stores/authStore';
import { authService } from '../services/authService';
import { tokenStorageService } from '../services/tokenStorageService';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function AccountLinkScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { t } = useLanguage();

  const linkAccount = async () => {
    const provider = authFlowDraft.provider;
    const identityToken = authFlowDraft.identityToken;
    if (!isValidEmail(email) || !password || !provider || !identityToken) { setError('Vui lòng đăng nhập và thử lại kết nối mạng xã hội.'); return; }
    setBusy(true); setError('');
    try {
      const result = await authService.login({ email: email.trim().toLowerCase(), password });
      await tokenStorageService.saveToken(result.token);
      await authService.linkProvider(provider as 'google' | 'facebook', identityToken);
      authStore.setAuthenticatedSession(result.token, result.user);
      authFlowDraft.provider = ''; authFlowDraft.identityToken = undefined;
      router.replace(result.user.firstSetupCompleted ? '/home' : '/first-setup');
    } catch (cause) { await tokenStorageService.clearSession().catch(() => undefined); setError((cause as Error).message ?? 'Không thể liên kết tài khoản.'); }
    finally { setBusy(false); }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>{t('emailExists')}</AuthHeading>
          <AuthText style={styles.description}>{t('verifyExisting')} {authFlowDraft.provider || 'Google'}.</AuthText>
          <AuthField label={t('existingEmail')} value={email} onChangeText={setEmail} placeholder="test@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthField label={t('password')} value={password} onChangeText={setPassword} secureTextEntry placeholder={t('password')} autoCapitalize="none" autoComplete="current-password" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label={busy ? 'Đang liên kết…' : t('verifyAndLink')} disabled={busy} onPress={() => void linkAccount()} />
        </AuthCard>
        <AuthPrimaryButton label={t('cancelLink')} variant="link" onPress={() => { authFlowDraft.provider = ''; authFlowDraft.identityToken = undefined; router.replace('/login'); }} />
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({ content: { paddingTop: 7 }, description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, marginBottom: 15 }, error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 10 } });
export default AccountLinkScreen;
