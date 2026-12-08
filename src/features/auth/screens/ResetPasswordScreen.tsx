import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';

export function ResetPasswordScreen() {
  const [code, setCode] = useState('123456');
  const [password, setPassword] = useState('healmata-new');
  const [confirmPassword, setConfirmPassword] = useState('healmata-new');

  const reset = () => {
    if (code !== '123456' || password !== confirmPassword) {
      showAppToast('Kiểm tra mã và hai mật khẩu.');
      return;
    }
    authFlowDraft.recoveryEmail = authFlowDraft.recoveryEmail || authFlowDraft.email;
    showAppToast('Đã đổi mật khẩu mẫu. Hãy đăng nhập lại.');
    router.replace('/login');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Tạo mật khẩu mới</AuthHeading>
          <AuthField label="Mã khôi phục mẫu" value={code} onChangeText={setCode} placeholder="123456" />
          <AuthField label="Mật khẩu mới" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu mới" />
          <AuthField label="Nhập lại" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          <AuthPrimaryButton label="Lưu thay đổi" onPress={reset} />
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
});

export default ResetPasswordScreen;
