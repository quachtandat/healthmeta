import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authStore } from '../stores/authStore';

export function EmailVerificationScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const verify = () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API xác minh email.'); return; }
    if (!/^\d{6}$/.test(code)) { setError('Vui lòng nhập mã xác minh gồm 6 chữ số.'); return; }
    if (code !== '123456') { setError('Mã xác minh chưa chính xác. Vui lòng thử lại.'); return; }
    if (!authFlowDraft.email || !authFlowDraft.fullName) {
      setError('Phiên đăng ký đã hết hạn. Vui lòng đăng ký lại.');
      return;
    }

    // Development fixture only: keeps the FE flow testable without creating a Backend account.
    authStore.setCurrentUser({
      userId: `prototype-${authFlowDraft.email}`,
      fullName: authFlowDraft.fullName,
      email: authFlowDraft.email,
      status: 'active',
      firstSetupCompleted: false,
    });
    router.replace('/first-setup');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <View style={styles.mailIcon}><AuthText style={styles.mailGlyph}>✉</AuthText></View>
          <AuthHeading>Kiểm tra hộp thư của bạn</AuthHeading>
          <AuthText style={styles.description}>Mã xác minh đã được gửi tới {authFlowDraft.email || 'địa chỉ email của bạn'}.</AuthText>
          <AuthField label="Mã xác minh" value={code} onChangeText={(value) => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }} placeholder="000000" keyboardType="number-pad" maxLength={6} />
          {__DEV__ ? <AuthText style={styles.hint}>Mã demo để kiểm thử giao diện: 123456</AuthText> : null}
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Xác minh email" onPress={verify} />
          <AuthPrimaryButton label="Gửi lại mã" variant="link" onPress={() => setError(__DEV__ ? 'Mã demo vẫn là 123456.' : 'Nếu email hợp lệ, mã xác minh sẽ được gửi lại.')} />
        </AuthCard>
        <AuthPrimaryButton label="Sửa email" variant="link" onPress={() => router.replace('/signup')} />
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  mailIcon: { width: 62, height: 62, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 31, backgroundColor: '#E5F7EE', marginBottom: 16 },
  mailGlyph: { color: '#167C70', fontSize: 28 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 15, lineHeight: 24, marginBottom: 16 },
  hint: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginBottom: 12 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19, marginBottom: 10 },
});
export default EmailVerificationScreen;
