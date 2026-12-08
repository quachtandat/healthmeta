import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function ResetPasswordScreen() {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API xác minh mã và đặt lại mật khẩu.'); return; }
    if (!/^\d{6}$/.test(code)) { setError('Vui lòng nhập mã khôi phục gồm 6 chữ số.'); return; }
    if (code !== '123456') { setError('Mã khôi phục chưa đúng. Dùng mã mẫu 123456.'); return; }
    if (password.length < 6) { setError('Mật khẩu cần có ít nhất 6 ký tự.'); return; }
    if (password !== confirmPassword) { setError('Hai mật khẩu chưa khớp.'); return; }

    // The prototype reset is simulated locally; the password is not persisted and no Backend success is claimed.
    router.replace('/login');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthText style={styles.description}>Tạo mật khẩu mới cho {authFlowDraft.recoveryEmail || authFlowDraft.email || 'tài khoản của bạn'}.</AuthText>
          <AuthField label="Mã khôi phục mẫu" value={code} onChangeText={(value) => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }} placeholder="123456" keyboardType="number-pad" maxLength={6} />
          {__DEV__ ? <AuthText style={styles.hint}>Mã dùng trong prototype: 123456</AuthText> : null}
          <AuthField label="Mật khẩu mới" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu mới" />
          <AuthField label="Nhập lại" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Lưu thay đổi" onPress={reset} />
        </AuthCard>
        <AuthPrimaryButton label="Quay lại đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 25, marginBottom: 15 },
  hint: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 12, marginBottom: 10 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
});
export default ResetPasswordScreen;
