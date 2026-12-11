import { colors } from '../../../theme';
import { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AuthFlowLayout, AuthCard, AuthText, authPalette } from '../components/AuthFlowLayout';
import { useAuth } from '../stores/AuthProvider';

const logo = require('../../../assets/healmata-logo.png');

export function SplashScreen() {
  const { status, requiresFirstSetup } = useAuth();

  useEffect(() => {
    if (status === 'loading' || status === 'authenticating') return;
    if (status === 'authenticated') {
      router.replace(requiresFirstSetup ? '/first-setup' : '/home');
    } else {
      router.replace('/login');
    }
  }, [requiresFirstSetup, status]);

  return (
    <AuthFlowLayout>
      <View style={styles.center}>
        <AuthCard>
          <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
          <ActivityIndicator color={authPalette.brand} size="large" style={styles.spinner} />
          <AuthText accessibilityRole="header" style={styles.heading}>Đang kiểm tra phiên</AuthText>
          <AuthText style={styles.description}>HealMata đang kết nối và xác thực phiên đăng nhập của bạn.</AuthText>
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'flex-start', paddingTop: 8 },
  logo: { alignSelf: 'center', width: 194, height: 49, marginTop: 12, marginBottom: 22 },
  spinner: { marginTop: 18, marginBottom: 18 },
  heading: { textAlign: 'center', color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 25, lineHeight: 34, marginBottom: 8 },
  description: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, textAlign: 'center' },
});
export default SplashScreen;
