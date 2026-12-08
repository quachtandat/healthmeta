import { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../stores/AuthProvider';
import { AuthFlowLayout, AuthCard, AuthText, authPalette } from '../components/AuthFlowLayout';
import { useLanguage } from '../../../i18n/LanguageProvider';

const logo = require('../../../assets/healmata-logo.png');

export function SplashScreen() {
  const { t } = useLanguage();
  const { status, requiresFirstSetup } = useAuth();
  useEffect(() => {
    if (status === 'loading') return;
    router.replace(status === 'authenticated' ? (requiresFirstSetup ? '/first-setup' : '/home') : '/login');
  }, [requiresFirstSetup, status]);
  return (
    <AuthFlowLayout>
      <View style={styles.center}>
        <AuthCard>
          <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
          <ActivityIndicator color={authPalette.brand} size="large" style={styles.spinner} />
          <AuthText accessibilityRole="header" style={styles.heading}>{t('checkingSession')}</AuthText>
          <AuthText style={styles.description}>{t('preparingAccount')}</AuthText>
        </AuthCard>
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'flex-start', paddingTop: 8 },
  logo: { alignSelf: 'center', width: 210, height: 72 },
  spinner: { marginTop: 35, marginBottom: 30 },
  heading: { textAlign: 'center', color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 18, marginBottom: 12 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, textAlign: 'center' },
});
export default SplashScreen;
