import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthCheckBox, AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function SignUpScreen() {
  const [fullName, setFullName] = useState(authFlowDraft.fullName || 'Ngọc Mai');
  const [email, setEmail] = useState(authFlowDraft.email || 'mai.moi@example.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');

  const register = () => {
    if (password !== confirmPassword) { setError('Hai mật khẩu chưa khớp.'); return; }
    if (!termsAccepted) { setError('Hãy đọc và chọn xác nhận điều khoản.'); return; }
    authFlowDraft.fullName = fullName;
    authFlowDraft.email = email.trim().toLowerCase();
    router.push('/verify-email');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Bắt đầu cùng HealMata</AuthHeading>
          <AuthField label="Tên hiển thị" value={fullName} onChangeText={(value) => { setFullName(value); setError(''); }} placeholder="Ngọc Mai" autoCapitalize="words" />
          <AuthField label="Email" value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai.moi@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthField label="Mật khẩu" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu" />
          <AuthField label="Nhập lại mật khẩu" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          <AuthCheckBox label="Tôi đã đọc điều khoản và chính sách riêng tư" checked={termsAccepted} onToggle={() => setTermsAccepted((value) => !value)} />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Tạo tài khoản" onPress={register} />
        </AuthCard>
        <AuthPrimaryButton label="Đã có tài khoản? Đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
export default SignUpScreen;
