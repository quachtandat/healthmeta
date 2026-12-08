import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton } from '../components/AuthFlowControls';
import { authStore } from '../stores/authStore';
import { authFlowDraft } from '../services/authFlowDraft';

const logo = require('../../../assets/healmata-logo.png');
const mascot = require('../../../assets/healmata-mascot.png');

export function LoginScreen() {
  const [email, setEmail] = useState('mai@example.com');
  const [password, setPassword] = useState('healmata-demo');
  const [error, setError] = useState('');

  const login = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) return;
    const isMinh = normalizedEmail.startsWith('minh');
    authFlowDraft.email = normalizedEmail;
    authStore.setCurrentUser({
      userId: isMinh ? 'prototype-minh' : 'prototype-mai',
      fullName: isMinh ? 'Minh' : 'Ngọc Mai',
      email: normalizedEmail,
      status: 'active',
      firstSetupCompleted: true,
    });
    setError('');
    router.replace('/home');
  };

  const socialLogin = (provider: 'Google' | 'Facebook') => {
    authFlowDraft.provider = provider;
    authFlowDraft.identityToken = undefined;
    setError('');
    router.push('/account-link');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
        <Image source={mascot} resizeMode="contain" style={styles.mascot} accessibilityLabel="Mascot mầm cây" />
        <AuthText accessibilityRole="header" style={styles.title}>Chào bạn trở lại</AuthText>
        <AuthText style={styles.subtitle}>Cùng chăm sóc sức khỏe mỗi ngày.</AuthText>
        <AuthField label="Email" value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <AuthField label="Mật khẩu" value={password} onChangeText={(value) => { setPassword(value); setError(''); }} placeholder="Mật khẩu" secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={login} />
        {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
        <AuthPrimaryButton label="Đăng nhập" onPress={login} />
        <AuthPrimaryButton label="Quên mật khẩu?" variant="link" onPress={() => router.push('/forgot-password')} />
        <View style={styles.divider} />
        <View style={styles.socialRow}>
          <View style={styles.socialButton}><AuthPrimaryButton label="Google" variant="secondary" onPress={() => socialLogin('Google')} /></View>
          <View style={styles.socialButton}><AuthPrimaryButton label="Facebook" variant="secondary" onPress={() => socialLogin('Facebook')} /></View>
        </View>
        <AuthPrimaryButton label="Tạo tài khoản bằng email" variant="link" onPress={() => router.push('/signup')} />
        <AuthText style={styles.footerText}>Bằng việc tiếp tục, bạn đã đọc các điều khoản.</AuthText>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'stretch', paddingTop: 8, paddingBottom: 14 },
  logo: { alignSelf: 'center', width: 194, height: 49, marginTop: 12, marginBottom: 22 },
  mascot: { alignSelf: 'center', width: 116, height: 124, marginBottom: 18 },
  title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 25, lineHeight: 33, textAlign: 'center', marginBottom: 8 },
  subtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 24, textAlign: 'center', marginBottom: 22 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
  divider: { height: 1, backgroundColor: authPalette.line, marginVertical: 14 },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialButton: { flex: 1 },
  footerText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 4, marginBottom: 10 },
});
export default LoginScreen;
