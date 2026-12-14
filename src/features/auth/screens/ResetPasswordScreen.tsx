import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { showAppToast } from '../../../components/AppToast';

export function ResetPasswordScreen() {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = async () => {
    const email = (authFlowDraft.recoveryEmail || authFlowDraft.email).trim().toLowerCase();
    if (!email) {
      showAppToast('Không tìm thấy email khôi phục. Vui lòng thực hiện lại.');
      router.replace('/forgot-password');
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      showAppToast('Mã OTP phải gồm 6 chữ số.');
      return;
    }
    if (password.length < 8 || password.length > 72 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      showAppToast('Mật khẩu cần 8–72 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.');
      return;
    }
    if (password !== confirmPassword) {
      showAppToast('Mật khẩu xác nhận không khớp.');
      return;
    }

    setBusy(true);
    try {
      await authService.confirmRecovery(email, code.trim(), password);
      authFlowDraft.email = email;
      authFlowDraft.recoveryEmail = '';
      showAppToast('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      router.replace('/login');
    } catch (error) {
      showAppToast(error instanceof Error ? error.message : 'Không thể đổi mật khẩu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthField label="Mã OTP khôi phục" value={code} onChangeText={setCode} placeholder="Nhập mã 6 chữ số" keyboardType="number-pad" editable={!busy} />
          <AuthField label="Mật khẩu mới" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu mới" editable={!busy} />
          <AuthField label="Nhập lại mật khẩu" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" editable={!busy} />
          <AuthPrimaryButton label={busy ? 'Đang lưu…' : 'Lưu thay đổi'} onPress={() => void reset()} disabled={busy} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
});

export default ResetPasswordScreen;
