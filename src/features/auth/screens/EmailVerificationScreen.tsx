import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../../theme';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { authStore } from '../stores/authStore';
import { showAppToast } from '../../../components/AppToast';

function verificationErrorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '') : '';
  if (code === 'OTP_INVALID_OR_EXPIRED') return 'Mã OTP không đúng hoặc đã hết hạn. Vui lòng kiểm tra email và thử lại.';
  if (code === 'AUTH_VALIDATION_ERROR') return 'Email hoặc mã OTP chưa đúng định dạng.';
  if (code === 'ACCOUNT_DISABLED') return 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ hỗ trợ.';
  if (code === 'RATE_LIMITED') return 'Bạn đã thao tác quá nhiều lần. Vui lòng đợi trước khi thử lại.';
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT_ERROR') return 'Không thể kết nối máy chủ. Vui lòng thử lại.';
  return error instanceof Error ? error.message : 'Không thể xác minh email. Vui lòng thử lại.';
}

export function EmailVerificationScreen() {
  const email = authFlowDraft.email || authStore.getState().currentUser?.email || '';
  const [code, setCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const verify = async () => {
    if (!email) { showAppToast('Không tìm thấy email đăng ký. Vui lòng đăng ký lại.'); router.replace('/signup'); return; }
    const normalizedCode = code.trim();
    if (!/^\d{6}$/.test(normalizedCode)) { showAppToast('Vui lòng nhập mã OTP gồm 6 chữ số.'); return; }

    setVerifying(true);
    try {
      const result = await authService.confirmEmailVerification(email, normalizedCode);
      if (!result.verified) { showAppToast('Email chưa được xác minh. Vui lòng thử lại.'); return; }
      showAppToast('Xác minh email thành công. Vui lòng đăng nhập.');
      if (authStore.getState().isAuthenticated) await authStore.clearAuthState();
      router.replace('/login');
    } catch (error) {
      showAppToast(verificationErrorMessage(error));
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (!email) { showAppToast('Không tìm thấy email đăng ký. Vui lòng đăng ký lại.'); router.replace('/signup'); return; }
    if (secondsLeft > 0 || resending) return;
    setResending(true);
    try {
      const result = await authService.sendEmailVerification(email);
      setSecondsLeft(result.resend_available_in_seconds ?? 60);
      showAppToast('Mã xác minh mới đã được gửi đến email của bạn.');
    } catch (error) {
      const codeValue = error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code ?? '') : '';
      if (codeValue === 'RATE_LIMITED') setSecondsLeft(60);
      showAppToast(verificationErrorMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <View style={styles.mailIcon}><AuthText style={styles.mailGlyph}>✉</AuthText></View>
          <AuthHeading>Kiểm tra hộp thư của bạn</AuthHeading>
          <AuthText style={styles.description}>Mã xác minh 6 chữ số đã được gửi tới {email || 'email đăng ký của bạn'}.</AuthText>
          <AuthField
            label="Mã xác minh email"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Nhập mã gồm 6 chữ số"
            keyboardType="number-pad"
            maxLength={6}
            editable={!verifying}
          />
          <AuthPrimaryButton label={verifying ? 'Đang xác minh…' : 'Xác minh email'} onPress={() => void verify()} disabled={verifying || resending} />
          <AuthPrimaryButton
            label={resending ? 'Đang gửi…' : secondsLeft > 0 ? `Gửi lại mã sau ${secondsLeft}s` : 'Gửi lại mã'}
            variant="link"
            onPress={() => void resend()}
            disabled={secondsLeft > 0 || resending || verifying}
          />
        </AuthCard>
        <AuthPrimaryButton label="Sửa email" variant="link" onPress={() => router.replace('/signup')} disabled={verifying || resending} />
        <AuthPrimaryButton label="Quay lại đăng nhập" variant="link" onPress={() => router.replace('/login')} disabled={verifying || resending} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  mailIcon: { width: 65, height: 65, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#E5F7EE', marginTop: 2, marginBottom: 18 },
  mailGlyph: { color: '#37A48B', fontSize: 28 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 16 },
});
export default EmailVerificationScreen;
