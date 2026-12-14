import { colors } from '../../../theme';
import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authService } from '../services/authService';
import { showAppToast } from '../../../components/AppToast';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState(authFlowDraft.recoveryEmail || authFlowDraft.email || '');
  const [busy, setBusy] = useState(false);

  const requestRecovery = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) { showAppToast('Vui lòng nhập email.'); return; }
    if (!isValidEmail(normalizedEmail)) { showAppToast('Email chưa hợp lệ.'); return; }

    setBusy(true);
    try {
      await authService.recovery(normalizedEmail);
      authFlowDraft.recoveryEmail = normalizedEmail;
      showAppToast('Nếu thông tin hợp lệ, hướng dẫn khôi phục đã được gửi qua email.');
      router.push('/reset-password');
    } catch (error) {
      showAppToast(error instanceof Error ? error.message : 'Không thể gửi yêu cầu khôi phục.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tìm lại tài khoản</AuthHeading>
          <AuthText style={styles.description}>Nhập email để nhận hướng dẫn. Phản hồi không cho biết email có tồn tại hay không.</AuthText>
          <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="Email của bạn" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
          <AuthPrimaryButton label={busy ? 'Đang gửi…' : 'Gửi hướng dẫn'} onPress={() => void requestRecovery()} disabled={busy} />
        </AuthCard>
        <AuthPrimaryButton label="Quay lại đăng nhập" variant="link" onPress={() => router.replace('/login')} disabled={busy} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 16 },
});
export default ForgotPasswordScreen;
