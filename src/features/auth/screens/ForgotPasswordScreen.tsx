import { colors } from '../../../theme';
import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState(authFlowDraft.recoveryEmail || authFlowDraft.email || 'mai@example.com');

  const requestRecovery = () => {
    if (!email.trim()) { showAppToast('Vui lòng nhập email.'); return; }
    if (!isValidEmail(email)) { showAppToast('Email chưa hợp lệ.'); return; }
    authFlowDraft.recoveryEmail = email.trim().toLowerCase();
    showAppToast('Nếu thông tin hợp lệ, hướng dẫn đã được gửi.');
    router.push('/reset-password');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tìm lại tài khoản</AuthHeading>
          <AuthText style={styles.description}>Nhập email để nhận hướng dẫn. Phản hồi không cho biết email có tồn tại hay không.</AuthText>
          <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthPrimaryButton label="Gửi hướng dẫn" onPress={requestRecovery} />
        </AuthCard>
        <AuthPrimaryButton label="Quay lại đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 16 },
});
export default ForgotPasswordScreen;
