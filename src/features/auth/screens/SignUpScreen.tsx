import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading } from '../components/AuthFlowLayout';
import { AuthCheckBox, AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';

export function SignUpScreen() {
  const [fullName, setFullName] = useState(authFlowDraft.fullName || 'Ngọc Mai');
  const [email, setEmail] = useState(authFlowDraft.email || 'mai.moi@example.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const register = () => {
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) { showAppToast('Vui lòng điền đầy đủ thông tin.'); return; }
    if (!isValidEmail(email)) { showAppToast('Email chưa hợp lệ.'); return; }
    if (password !== confirmPassword) { showAppToast('Hai mật khẩu chưa khớp.'); return; }
    if (!termsAccepted) { showAppToast('Hãy đọc và chọn xác nhận điều khoản.'); return; }
    authFlowDraft.fullName = fullName;
    authFlowDraft.email = email.trim().toLowerCase();
    router.push('/verify-email');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Bắt đầu cùng HealMata</AuthHeading>
          <AuthField label="Tên hiển thị" value={fullName} onChangeText={setFullName} placeholder="Ngọc Mai" autoCapitalize="words" />
          <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="mai.moi@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Mật khẩu" />
          <AuthField label="Nhập lại mật khẩu" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Nhập lại mật khẩu" />
          <AuthCheckBox label="Tôi đã đọc điều khoản và chính sách riêng tư" checked={termsAccepted} onToggle={() => setTermsAccepted((value) => !value)} />
          <AuthPrimaryButton label="Tạo tài khoản" onPress={register} />
        </AuthCard>
        <AuthPrimaryButton label="Đã có tài khoản? Đăng nhập" variant="link" onPress={() => router.replace('/login')} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({ content: { paddingTop: 7 } });
export default SignUpScreen;
