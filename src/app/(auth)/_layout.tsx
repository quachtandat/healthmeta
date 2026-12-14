import { Redirect, Stack, usePathname } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../../features/auth/stores/AuthProvider';
import { colors } from '../../theme';

export default function AuthLayout() {
  const { status, requiresFirstSetup, requiresEmailVerification } = useAuth();
  const pathname = usePathname();
  const route = pathname.split('/').filter(Boolean).at(-1);

  if (status === 'authenticated' && route !== 'splash' && route !== 'help' && route !== 'verify-email') {
    return <Redirect href={requiresEmailVerification ? '/verify-email' : requiresFirstSetup ? '/first-setup' : '/home'} />;
  }
  if (status === 'authenticated' && route === 'verify-email' && !requiresEmailVerification) {
    return <Redirect href={requiresFirstSetup ? '/first-setup' : '/home'} />;
  }

  if (status === 'loading' && route !== 'splash') {
    return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
