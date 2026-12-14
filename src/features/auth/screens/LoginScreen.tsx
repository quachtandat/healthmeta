import { colors } from '../../../theme';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authStore } from '../stores/authStore';
import { authService } from '../services/authService';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';

const mascot = require('../../../assets/healmata-mascot.png');
const logo = require('../../../assets/healmata-logo.png');

function errorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '')
    : '';
  if (code === 'INVALID_CREDENTIALS') return 'Email hoặc mật khẩu chưa chính xác.';
  if (code === 'ACCOUNT_DISABLED') return 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ hỗ trợ.';
  if (code === 'EMAIL_VERIFICATION_REQUIRED') return 'Email chưa được xác minh. Vui lòng hoàn tất xác minh email.';
  if (code === 'SESSION_EXPIRED' || code === 'AUTH_UNAUTHORIZED') return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (code === 'AUTH_VALIDATION_ERROR' || code === 'VALIDATION_FAILED') return 'Thông tin đăng nhập chưa đúng định dạng.';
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
      const code = error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code ?? '') : '';
      if (code === 'EMAIL_VERIFICATION_REQUIRED') {
        authFlowDraft.email = normalizedEmail;
        try { await authService.sendEmailVerification(normalizedEmail); } catch { /* Existing OTP may still be valid or cooling down. */ }
        router.push('/verify-email');
      } else {
        showAppToast(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout showContextLine={false} showLogo={false}>
      <View style={styles.content}>
        <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
        <Image source={mascot} resizeMode="contain" style={styles.mascot} accessibilityLabel="Mascot mầm cây" />
        <AuthText accessibilityRole="header" style={styles.title}>Chào bạn trở lại</AuthText>
        <AuthText style={styles.subtitle}>Cùng chăm sóc sức khỏe mỗi ngày.</AuthText>
        <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="Email của bạn" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
        <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} placeholder="Mật khẩu" secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={login} editable={!busy} />
        <AuthPrimaryButton label={busy ? 'Đang đăng nhập…' : 'Đăng nhập'} onPress={() => void login()} disabled={busy} />
        <AuthPrimaryButton label="Quên mật khẩu?" variant="link" onPress={() => router.push('/forgot-password')} disabled={busy} />
        <View style={styles.dividerRow}><View style={styles.divider} /><Text style={styles.dividerText}>HOẶC</Text><View style={styles.divider} /></View>
        <View style={styles.providersRow}>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: true }} disabled style={styles.providerButton}>
            <Text style={styles.googleMark}>G</Text>
            <Text style={styles.providerText}>Google</Text>
            <Text style={styles.providerHint}>Tạm khóa khi dùng Expo Go</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => showAppToast('Đăng nhập Facebook chưa được tích hợp.')} disabled={busy} style={styles.providerButton}>
            <Text style={styles.facebookMark}>f</Text>
            <Text style={styles.providerText}>Facebook</Text>
            <Text style={styles.providerHint}>Chưa hỗ trợ</Text>
          </Pressable>
        </View>
        <AuthPrimaryButton label="Tạo tài khoản bằng email" variant="link" onPress={() => router.push('/signup')} disabled={busy} />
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
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 0, marginBottom: 12 },
  divider: { flex: 1, height: 1, backgroundColor: '#E4ECE8' },
  dividerText: { color: '#91A198', fontFamily: 'LatoBold', fontSize: 10, letterSpacing: 1 },
  providersRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginBottom: 6 },
  providerButton: { flex: 1, minHeight: 58, borderWidth: 1, borderColor: '#DCE7E1', borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 7 },
  googleMark: { color: '#4285F4', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 20 },
  facebookMark: { color: '#1877F2', fontFamily: 'LatoBold', fontSize: 19, lineHeight: 20 },
  providerText: { color: '#35584A', fontFamily: 'LatoBold', fontSize: 12, marginTop: 2 },
  providerHint: { color: '#7C8D84', fontFamily: 'LatoRegular', fontSize: 9, marginTop: 2, textAlign: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 6, marginTop: 18, marginBottom: 10 },
  helpLink: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22 },
  footerText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
});
export default LoginScreen;
