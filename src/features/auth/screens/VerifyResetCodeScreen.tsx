import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function VerifyResetCodeScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const verify = () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API xác minh mã khôi phục.'); return; }
    if (code !== '123456') { setError('Mã khôi phục không đúng hoặc đã hết hạn.'); return; }
    router.push('/reset-password');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Nhập mã khôi phục</AuthHeading>
          <AuthText style={styles.description}>Nhập mã được gửi tới {authFlowDraft.recoveryEmail || authFlowDraft.email || 'email của bạn'}.</AuthText>
          <AuthField label="Mã khôi phục" value={code} onChangeText={(value) => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }} placeholder="000000" keyboardType="number-pad" maxLength={6} />
          {__DEV__ ? <AuthText style={styles.hint}>Mã demo để kiểm thử: 123456</AuthText> : null}
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Xác minh mã" onPress={verify} />
        </AuthCard>
        <AuthPrimaryButton label="Quay lại" variant="link" onPress={() => router.back()} />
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
export default VerifyResetCodeScreen;
