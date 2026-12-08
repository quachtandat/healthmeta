import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API đặt lại mật khẩu.'); return; }
    if (password.length < 6) { setError('Mật khẩu cần có ít nhất 6 ký tự.'); return; }
    if (password !== confirmPassword) { setError('Hai mật khẩu chưa khớp.'); return; }
    // Reset is represented locally because no reset-password endpoint exists in the current FE contract.
    authFlowDraft.demoPassword = password;
    router.replace('/login');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthText style={styles.description}>Tạo mật khẩu mới cho {authFlowDraft.recoveryEmail || authFlowDraft.email || 'tài khoản của bạn'}.</AuthText>
          <AuthField label="Mật khẩu mới" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Ít nhất 6 ký tự" />
          <AuthField label="Nhập lại mật khẩu mới" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Lưu mật khẩu mới" onPress={reset} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 25, marginBottom: 15 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
});
export default ResetPasswordScreen;
