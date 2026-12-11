import { colors } from '../../../theme';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authStore } from '../stores/authStore';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';
import { isGoogleSignInCancelled, signInWithGoogle } from '../services/googleSignInService';

const mascot = require('../../../assets/healmata-mascot.png');
const logo = require('../../../assets/healmata-logo.png');

function errorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '')
    : '';
  if (code === 'INVALID_CREDENTIALS') return 'Email hoặc mật khẩu chưa chính xác.';
  if (code === 'ACCOUNT_DISABLED') return 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ hỗ trợ.';
  if (code === 'RATE_LIMITED') return 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi rồi thử lại.';
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT_ERROR') return 'Không thể kết nối máy chủ. Nếu đây là lần đầu mở app, hãy đợi máy chủ Render khởi động rồi thử lại.';
  if (error instanceof Error) return error.message;
  return 'Không thể đăng nhập. Vui lòng thử lại.';
}

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const finishLogin = () => {
    const user = authStore.getState().currentUser;
    if (!user) return;
    router.replace(user.firstSetupCompleted ? '/home' : '/first-setup');
  };

  const login = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) { showAppToast('Vui lòng nhập email và mật khẩu.'); return; }
    if (!isValidEmail(normalizedEmail)) { showAppToast('Email chưa hợp lệ.'); return; }

    setBusy(true);
    try {
      await authStore.login({ email: normalizedEmail, password });
      const state = authStore.getState();
      if (state.currentUser) finishLogin();
      else showAppToast(errorMessage(state.error));
    } catch (error) {
      showAppToast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const googleLogin = async () => {
    setBusy(true);
    try {
      const identityToken = await signInWithGoogle();
      if (!identityToken) return;

      authFlowDraft.provider = 'google';
      authFlowDraft.identityToken = identityToken;
      try {
        await authStore.socialLogin('google', identityToken);
        authFlowDraft.identityToken = undefined;
        authFlowDraft.provider = '';
        finishLogin();
      } catch (error) {
        const code = error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: string }).code ?? '')
          : '';
        if (code === 'ACCOUNT_LINK_REQUIRED') {
          // Keep the Google ID Token in memory only while the user signs in
          // to the existing HealMata account and confirms provider linking.
          router.push('/account-link');
        } else {
          authFlowDraft.identityToken = undefined;
          authFlowDraft.provider = '';
          showAppToast(errorMessage(error));
        }
      }
    } catch (error) {
      if (!isGoogleSignInCancelled(error)) showAppToast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
        <Image source={mascot} resizeMode="contain" style={styles.mascot} accessibilityLabel="Mascot mầm cây" />
        <AuthText accessibilityRole="header" style={styles.title}>Chào bạn trở lại</AuthText>
        <AuthText style={styles.subtitle}>Cùng chăm sóc sức khỏe mỗi ngày.</AuthText>
        <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="Email của bạn" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
        <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} placeholder="Mật khẩu" secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={login} editable={!busy} />
        <AuthPrimaryButton label={busy ? 'Đang đăng nhập…' : 'Đăng nhập'} onPress={() => void login()} disabled={busy} />
        <AuthPrimaryButton label="Quên mật khẩu?" variant="link" onPress={() => router.push('/forgot-password')} disabled={busy} />
        <View style={styles.divider} />
        <View style={styles.socialRow}>
          <View style={styles.socialButton}><AuthPrimaryButton label={busy ? 'Đang kết nối…' : 'Tiếp tục với Google'} variant="secondary" onPress={() => void googleLogin()} disabled={busy} /></View>
        </View>
        <AuthPrimaryButton label="Facebook (chưa hỗ trợ)" variant="link" onPress={() => showAppToast('Đăng nhập Facebook chưa nằm trong phạm vi tích hợp hiện tại.')} disabled={busy} />
        <AuthPrimaryButton label="Tạo tài khoản bằng email" variant="link" onPress={() => showAppToast('Backend hiện chưa cung cấp API đăng ký email trong API_HANDOFF_FRONTEND.md.')} disabled={busy} />
        <View style={styles.footerRow}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/help')}><Text style={styles.helpLink}>Trợ giúp</Text></Pressable>
          <Text style={styles.footerText}>Bằng việc tiếp tục, bạn đã đọc các điều khoản.</Text>
        </View>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'stretch', paddingTop: 0, paddingBottom: 14 },
  logo: { alignSelf: 'center', width: 194, height: 49, marginTop: 12, marginBottom: 22 },
  mascot: { alignSelf: 'center', width: 116, height: 124, marginTop: 8, marginBottom: 18 },
  title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 25, lineHeight: 34, textAlign: 'center', marginBottom: 8 },
  subtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 22 },
  divider: { height: 1, backgroundColor: authPalette.line, marginVertical: 14 },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialButton: { flex: 1 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 6, marginTop: 18, marginBottom: 10 },
  helpLink: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22 },
  footerText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
});
export default LoginScreen;
