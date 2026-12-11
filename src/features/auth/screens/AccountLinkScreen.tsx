import { colors } from '../../../theme';
import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { authStore } from '../stores/authStore';
import { showAppToast } from '../../../components/AppToast';

function messageFor(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '')
    : '';
  if (code === 'INVALID_CREDENTIALS') return 'Email hoặc mật khẩu chưa chính xác.';
  if (code === 'PROVIDER_ALREADY_LINKED') return 'Tài khoản Google này đã được liên kết với tài khoản HealMata khác.';
  if (code === 'EMAIL_CONFLICT') return 'Email Google không khớp với email tài khoản đang đăng nhập.';
  if (code === 'ACCOUNT_DISABLED') return 'Tài khoản đã bị vô hiệu hóa.';
  return error instanceof Error ? error.message : 'Không thể liên kết tài khoản. Vui lòng thử lại.';
}

export function AccountLinkScreen() {
  const [email, setEmail] = useState(authFlowDraft.email || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const linkAccount = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const identityToken = authFlowDraft.identityToken;
    if (!normalizedEmail || !password) { showAppToast('Vui lòng nhập email và mật khẩu tài khoản HealMata hiện có.'); return; }
    if (!isValidEmail(normalizedEmail)) { showAppToast('Email chưa hợp lệ.'); return; }
    if (!identityToken) { showAppToast('Phiên xác thực Google đã hết. Vui lòng đăng nhập Google lại.'); router.replace('/login'); return; }

    setBusy(true);
    try {
      await authStore.login({ email: normalizedEmail, password });
      const user = authStore.getState().currentUser;
      if (!user) {
        showAppToast(messageFor(authStore.getState().error));
        return;
      }
      await authService.linkProvider('google', identityToken);
      authFlowDraft.email = normalizedEmail;
      authFlowDraft.provider = '';
      authFlowDraft.identityToken = undefined;
      showAppToast('Đã liên kết Google với tài khoản HealMata.');
      router.replace(user.firstSetupCompleted ? '/home' : '/first-setup');
    } catch (error) {
      showAppToast(messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    authFlowDraft.provider = '';
    authFlowDraft.identityToken = undefined;
    router.replace('/login');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Email đã có tài khoản</AuthHeading>
          <AuthText style={styles.description}>Đăng nhập tài khoản HealMata hiện có để xác nhận liên kết với Google. Hai tài khoản sẽ không tự động được gộp.</AuthText>
          <AuthField label="Email tài khoản hiện có" value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
          <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry placeholder="Mật khẩu" autoCapitalize="none" autoComplete="current-password" editable={!busy} />
          <AuthPrimaryButton label={busy ? 'Đang xác thực…' : 'Xác thực và liên kết Google'} onPress={() => void linkAccount()} disabled={busy} />
        </AuthCard>
        <AuthPrimaryButton label="Hủy" variant="link" onPress={cancel} disabled={busy} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 15 },
});
export default AccountLinkScreen;
