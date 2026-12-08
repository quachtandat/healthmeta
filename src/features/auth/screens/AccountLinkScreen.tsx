import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { authStore } from '../stores/authStore';

export function AccountLinkScreen() {
  const [email, setEmail] = useState('mai@example.com');
  const [password, setPassword] = useState('healmata-demo');
  const [error, setError] = useState('');

  const linkAccount = () => {
    if (!isValidEmail(email) || !password) { setError('Vui lòng nhập email và mật khẩu tài khoản hiện có.'); return; }
    const normalizedEmail = email.trim().toLowerCase();
    authStore.setCurrentUser({
      userId: normalizedEmail.startsWith('minh') ? 'prototype-minh' : 'prototype-mai',
      role: normalizedEmail.startsWith('minh') ? 'caregiver' : 'owner',
      fullName: normalizedEmail.startsWith('minh') ? 'Minh' : 'Ngọc Mai',
      email: normalizedEmail,
      status: 'active',
      firstSetupCompleted: true,
    });
    authFlowDraft.email = normalizedEmail;
    authFlowDraft.provider = '';
    authFlowDraft.identityToken = undefined;
    router.replace('/home');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>Email đã có tài khoản</AuthHeading>
          <AuthText style={styles.description}>Xác thực tài khoản hiện có trước khi liên kết với {authFlowDraft.provider || 'Google'}.</AuthText>
          <AuthField label="Email tài khoản hiện có" value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <AuthField label="Mật khẩu" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry placeholder="Mật khẩu" autoCapitalize="none" autoComplete="current-password" />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label="Xác thực và liên kết" onPress={linkAccount} />
        </AuthCard>
        <AuthPrimaryButton label="Hủy liên kết" variant="link" onPress={() => { authFlowDraft.provider = ''; authFlowDraft.identityToken = undefined; router.replace('/login'); }} />
      </View>
    </AuthFlowLayout>
  );
}
const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, marginBottom: 15 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 10 },
});
export default AccountLinkScreen;
