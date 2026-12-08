import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState(authFlowDraft.recoveryEmail || authFlowDraft.email || 'mai@example.com');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const requestRecovery = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) { setError('Vui lòng nhập địa chỉ email hợp lệ.'); return; }
    authFlowDraft.recoveryEmail = normalizedEmail;
    setError('');
    setSent(true);
    router.push('/reset-password');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tìm lại tài khoản</AuthHeading>
          <AuthText style={styles.description}>Nhập email để nhận hướng dẫn. Phản hồi không cho biết email có tồn tại hay không.</AuthText>
          <AuthField label="Email" value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          {sent ? <AuthText style={styles.description}>Nếu thông tin hợp lệ, hướng dẫn đã được gửi.</AuthText> : null}
          <AuthPrimaryButton label="Gửi hướng dẫn" onPress={requestRecovery} />
        </AuthCard>
        <AuthPrimaryButton label="Quay lại đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 15, lineHeight: 24, marginBottom: 16 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 10 },
});
export default ForgotPasswordScreen;
