import { ImageBackground, StyleSheet, View } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNavigation } from '../../components/AppBottomNavigation';
import { useAuth } from '../../features/auth/stores/AuthProvider';

export default function AppLayout() {
  const { status, requiresFirstSetup, requiresEmailVerification } = useAuth();
  const pathname = usePathname();
  const route = pathname.split('/').filter(Boolean).at(-1);
  const activeTab: 'today' | 'medicine' | 'health' | 'family' | 'personal' | null = route === 'help' ? null : route === 'medications' || route === 'medication-log' ? 'medicine' : route === 'health' ? 'health' : route === 'family' ? 'family' : route === 'personal' ? 'personal' : 'today';

  if (status === 'loading') return null;
  if (status === 'guest') return <Redirect href="/login" />;
  if (requiresEmailVerification) return <Redirect href="/verify-email" />;
  if (requiresFirstSetup && route !== 'first-setup') return <Redirect href="/first-setup" />;
  if (!requiresFirstSetup && route === 'first-setup') return <Redirect href="/home" />;

  if (route === 'first-setup') return <Stack screenOptions={{ headerShown: false }} />;

  return (
    <ImageBackground
      source={require('../../assets/background-mint.png')}
      resizeMode="stretch"
      style={styles.shell}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.screenArea}>
          <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
        </View>
        <AppBottomNavigation active={activeTab} />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  screenArea: { flex: 1, minHeight: 0 },
});
