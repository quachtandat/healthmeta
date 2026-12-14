import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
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
  return bytes >= 8 && bytes <= 72 && /[A-Z]/.test(value) && /[a-z]/.test(value)
    && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);
}
function errorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: string }).code ?? '') : '';
  if (code === 'WEAK_PASSWORD') return 'Mật khẩu cần có 8–72 byte, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.';
  if (code === 'OTP_INVALID_OR_EXPIRED') return 'Mã OTP không đúng, đã hết hạn hoặc vượt quá số lần thử.';
  if (code === 'ACCOUNT_DISABLED') return 'Tài khoản đã bị vô hiệu hóa.';
  if (code === 'RATE_LIMITED') return 'Bạn thao tác quá nhiều lần. Vui lòng đợi rồi thử lại.';
  if (code === 'AUTH_VALIDATION_ERROR') return 'Email hoặc mã OTP chưa đúng định dạng.';
  return error instanceof Error ? error.message : 'Không thể đổi mật khẩu. Vui lòng thử lại.';
}

export function ResetPasswordScreen() {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const email = authFlowDraft.recoveryEmail || authFlowDraft.email;

  const reset = async () => {
    if (!email) { showAppToast('Không tìm thấy email khôi phục. Vui lòng yêu cầu mã OTP lại.'); router.replace('/forgot-password'); return; }
    if (!/^\d{6}$/.test(code.trim())) { showAppToast('Vui lòng nhập mã OTP gồm 6 chữ số.'); return; }
    if (!isStrongPassword(password)) { showAppToast('Mật khẩu cần có 8–72 byte, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.'); return; }
    if (password !== confirmPassword) { showAppToast('Hai mật khẩu chưa khớp.'); return; }
    setBusy(true);
    try {
      const result = await authService.confirmRecovery(email, code.trim(), password);
      if (!result.sessions_revoked) { showAppToast('Không thể xác nhận trạng thái phiên. Vui lòng đăng nhập lại.'); }
      else showAppToast('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      authFlowDraft.recoveryEmail = '';
      router.replace('/login');
    } catch (error) {
      showAppToast(errorMessage(error));
    } finally { setBusy(false); }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthField label="Mã OTP khôi phục" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} placeholder="Nhập mã 6 chữ số" keyboardType="number-pad" maxLength={6} editable={!busy} />
          <AuthField label="Mật khẩu mới" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu mới" editable={!busy} />
          <AuthField label="Nhập lại mật khẩu" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" editable={!busy} />
          <AuthPrimaryButton label={busy ? 'Đang cập nhật…' : 'Lưu thay đổi'} onPress={() => void reset()} disabled={busy} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({ content: { paddingTop: 7 } });
export default ResetPasswordScreen;
