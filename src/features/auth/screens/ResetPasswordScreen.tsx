import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';

export function ResetPasswordScreen() {
  const [code, setCode] = useState('123456');
  const [password, setPassword] = useState('healmata-new');
  const [confirmPassword, setConfirmPassword] = useState('healmata-new');
  const [error, setError] = useState('');

  const reset = () => {
    if (code !== '123456' || password !== confirmPassword) {
      setError('Kiểm tra mã và hai mật khẩu.');
      return;
    }
    authFlowDraft.recoveryEmail = authFlowDraft.recoveryEmail || authFlowDraft.email;
    setError('');
    router.replace('/login');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthField label="Mã khôi phục mẫu" value={code} onChangeText={(value) => { setCode(value); setError(''); }} placeholder="123456" />
          <AuthField label="Mật khẩu mới" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu mới" />
          <AuthField label="Nhập lại" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Lưu thay đổi" onPress={reset} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
});

export default ResetPasswordScreen;
