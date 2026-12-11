import { colors } from '../../../theme';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authStore } from '../stores/authStore';
import { authFlowDraft } from '../services/authFlowDraft';
import { showAppToast } from '../../../components/AppToast';

const mascot = require('../../../assets/healmata-mascot.png');
const logo = require('../../../assets/healmata-logo.png');

export function LoginScreen() {
  const [email, setEmail] = useState('mai@example.com');
  const [password, setPassword] = useState('healmata-demo');

  const login = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) { showAppToast('Vui lòng nhập email và mật khẩu.'); return; }
    if (!isValidEmail(normalizedEmail)) { showAppToast('Email chưa hợp lệ.'); return; }
    const isMinh = normalizedEmail.startsWith('minh');
    authFlowDraft.email = normalizedEmail;
    authStore.setCurrentUser({
      userId: isMinh ? 'prototype-minh' : 'prototype-mai',
      role: isMinh ? 'caregiver' : 'owner',
      fullName: isMinh ? 'Minh' : 'Ngọc Mai',
      email: normalizedEmail,
      status: 'active',
      firstSetupCompleted: true,
    });
    router.replace('/home');
  };

  const socialLogin = (provider: 'Google' | 'Facebook') => {
    authFlowDraft.provider = provider;
    authFlowDraft.identityToken = undefined;
    router.push('/account-link');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
        <Image source={mascot} resizeMode="contain" style={styles.mascot} accessibilityLabel="Mascot mầm cây" />
        <AuthText accessibilityRole="header" style={styles.title}>Chào bạn trở lại</AuthText>
        <AuthText style={styles.subtitle}>Cùng chăm sóc sức khỏe mỗi ngày.</AuthText>
        <AuthField label="Email" value={email} onChangeText={setEmail} placeholder="mai@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <AuthField label="Mật khẩu" value={password} onChangeText={setPassword} placeholder="Mật khẩu" secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={login} />
        <AuthPrimaryButton label="Đăng nhập" onPress={login} />
        <AuthPrimaryButton label="Quên mật khẩu?" variant="link" onPress={() => router.push('/forgot-password')} />
        <View style={styles.divider} />
        <View style={styles.socialRow}>
          <View style={styles.socialButton}><AuthPrimaryButton label="Google" variant="secondary" onPress={() => socialLogin('Google')} /></View>
          <View style={styles.socialButton}><AuthPrimaryButton label="Facebook" variant="secondary" onPress={() => socialLogin('Facebook')} /></View>
        </View>
        <AuthPrimaryButton label="Tạo tài khoản bằng email" variant="link" onPress={() => router.push('/signup')} />
        <View style={styles.footerRow}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/help')}><Text style={styles.helpLink}>Trợ giúp</Text></Pressable>
          <Text style={styles.footerText}>Bằng việc tiếp tục, bạn đã đọc các điều khoản.</Text>
        </View>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'stretch', paddingTop: 0, paddingBottom: 14 },
  logo: { alignSelf: 'center', width: 194, height: 49, marginTop: 12, marginBottom: 22 },
  mascot: { alignSelf: 'center', width: 116, height: 124, marginTop: 8, marginBottom: 18 },
  title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 25, lineHeight: 34, textAlign: 'center', marginBottom: 8 },
  subtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 22 },
  divider: { height: 1, backgroundColor: authPalette.line, marginVertical: 14 },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialButton: { flex: 1 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 6, marginTop: 18, marginBottom: 10 },
  helpLink: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22 },
  footerText: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
});
export default LoginScreen;
