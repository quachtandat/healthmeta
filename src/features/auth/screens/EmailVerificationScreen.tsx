import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authStore } from '../stores/authStore';

export function EmailVerificationScreen() {
  const [code, setCode] = useState('123456');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const verify = () => {
    if (code !== '123456') { setError('Mã mẫu chưa đúng. Dùng 123456.'); return; }
    if (!authFlowDraft.email || !authFlowDraft.fullName) {
      setError('Phiên đăng ký đã hết hạn. Vui lòng đăng ký lại.');
      return;
    }
    authStore.setCurrentUser({
      userId: `prototype-${authFlowDraft.email}`,
      role: 'owner',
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
          <AuthText style={styles.description}>Mã đã gửi tới {authFlowDraft.email || 'mai.moi@example.com'}</AuthText>
          <AuthField label="Mã xác minh mẫu" value={code} onChangeText={(value) => { setCode(value); setError(''); }} placeholder="123456" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          {notice ? <AuthText style={styles.notice}>{notice}</AuthText> : null}
          <AuthPrimaryButton label="Xác minh email" onPress={verify} />
          <AuthPrimaryButton label="Gửi lại mã" variant="link" onPress={() => setNotice('Đã gửi lại mã mẫu 123456.')} />
        </AuthCard>
        <AuthPrimaryButton label="Sửa email" variant="link" onPress={() => router.replace('/signup')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  mailIcon: { width: 65, height: 65, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#E5F7EE', marginTop: 2, marginBottom: 18 },
  mailGlyph: { color: '#37A48B', fontSize: 28 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginBottom: 16 },
  notice: { color: '#167C70', fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19, marginBottom: 10 },
});
export default EmailVerificationScreen;
