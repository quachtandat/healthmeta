import { colors } from '../../../theme';
import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authStore } from '../stores/authStore';
import { showAppToast } from '../../../components/AppToast';

export function AccountLinkScreen() {
  const [email, setEmail] = useState('mai@example.com');
  const [password, setPassword] = useState('healmata-demo');

  const linkAccount = () => {
    if (!email.trim() || !password) { showAppToast('Vui lòng nhập email và mật khẩu.'); return; }
    if (!isValidEmail(email)) { showAppToast('Email chưa hợp lệ.'); return; }
    const normalizedEmail = email.trim().toLowerCase();
    authStore.setCurrentUser({
      userId: 'prototype-mai',
      role: 'owner',
      fullName: 'Ngọc Mai',
      email: normalizedEmail,
      status: 'active',
      firstSetupCompleted: true,
    });
    authFlowDraft.email = normalizedEmail;
    authFlowDraft.provider = '';
    authFlowDraft.identityToken = undefined;
    showAppToast('Đã xác thực và liên kết danh tính mẫu.');
    router.replace('/home');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Email đã có tài khoản</AuthHeading>
          <AuthText style={styles.description}>Xác thực tài khoản hiện có trước khi liên kết với {authFlowDraft.provider || 'Google'}.</AuthText>
          <AuthField label="Email tài khoản hiện có" value={email} onChangeText={setEmail} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry placeholder="Mật khẩu" autoCapitalize="none" autoComplete="current-password" />
          <AuthPrimaryButton label="Xác thực và liên kết" onPress={linkAccount} />
        </AuthCard>
        <AuthPrimaryButton label="Hủy liên kết" variant="link" onPress={() => { authFlowDraft.provider = ''; authFlowDraft.identityToken = undefined; router.replace('/login'); }} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 15 },
});
export default AccountLinkScreen;
