import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading } from '../components/AuthFlowLayout';
import { AuthCheckBox, AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { showAppToast } from '../../../components/AppToast';

function utf8ByteLength(value: string) {
  return Array.from(value).reduce((total, character) => {
    const point = character.codePointAt(0) ?? 0;
    return total + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
  }, 0);
}

function isStrongPassword(value: string) {
  const bytes = utf8ByteLength(value);
  return bytes >= 8 && bytes <= 72
    && /[A-Z]/.test(value)
    && /[a-z]/.test(value)
    && /[0-9]/.test(value)
    && /[^A-Za-z0-9]/.test(value);
}

function registrationErrorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '') : '';
  if (code === 'WEAK_PASSWORD') return 'Mật khẩu cần có 8–72 byte, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.';
  if (code === 'AUTH_VALIDATION_ERROR') return 'Email hoặc họ tên chưa đúng định dạng.';
  if (code === 'REGISTRATION_CONFLICT') return 'Email đã được sử dụng. Vui lòng đăng nhập hoặc dùng chức năng khôi phục tài khoản.';
  if (code === 'RATE_LIMITED') return 'Bạn đã đăng ký quá nhiều lần. Vui lòng đợi một phút rồi thử lại.';
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT_ERROR') return 'Không thể kết nối máy chủ. Nếu đây là lần đầu mở app, hãy đợi Render khởi động rồi thử lại.';
  return error instanceof Error ? error.message : 'Không thể tạo tài khoản. Vui lòng thử lại.';
}

export function SignUpScreen() {
  const [fullName, setFullName] = useState(authFlowDraft.fullName);
  const [email, setEmail] = useState(authFlowDraft.email);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const register = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || !confirmPassword) { showAppToast('Vui lòng nhập email và mật khẩu.'); return; }
    if (!isValidEmail(normalizedEmail)) { showAppToast('Email chưa hợp lệ.'); return; }
    if (!isStrongPassword(password)) { showAppToast('Mật khẩu cần có 8–72 byte, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.'); return; }
    if (password !== confirmPassword) { showAppToast('Hai mật khẩu chưa khớp.'); return; }
    if (Array.from(fullName.trim()).length > 255) { showAppToast('Họ tên không được vượt quá 255 ký tự.'); return; }
    if (!termsAccepted) { showAppToast('Hãy đọc và chọn xác nhận điều khoản.'); return; }

    setBusy(true);
    try {
      const result = await authService.register({ fullName, email: normalizedEmail, password });
      authFlowDraft.fullName = fullName.trim();
      authFlowDraft.email = result.email || normalizedEmail;
      if (!result.verification_required) {
        showAppToast('Tài khoản đã được tạo. Vui lòng đăng nhập.');
        router.replace('/login');
        return;
      }
      router.push('/verify-email');
    } catch (error) {
      showAppToast(registrationErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Bắt đầu cùng HealMata</AuthHeading>
          <AuthField label="Tên hiển thị (không bắt buộc)" value={fullName} onChangeText={setFullName} placeholder="Nguyễn Văn A" autoCapitalize="words" editable={!busy} />
          <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="email@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
          <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu" editable={!busy} />
          <AuthField label="Nhập lại mật khẩu" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" editable={!busy} />
          <AuthCheckBox label="Tôi đã đọc điều khoản và chính sách riêng tư" checked={termsAccepted} onToggle={() => setTermsAccepted((value) => !value)} />
          <AuthPrimaryButton label={busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'} onPress={() => void register()} disabled={busy} />
        </AuthCard>
        <AuthPrimaryButton label="Đã có tài khoản? Đăng nhập" variant="link" onPress={() => router.replace('/login')} disabled={busy} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({ content: { paddingTop: 7 } });
export default SignUpScreen;
