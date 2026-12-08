import { Image, StyleSheet, Text, View } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { AppBottomNavigation } from '../../components/AppBottomNavigation';
import { useAuth } from '../../features/auth/stores/AuthProvider';

export default function AppLayout() {
  const { status, requiresFirstSetup } = useAuth();
  const pathname = usePathname();
  const route = pathname.split('/').filter(Boolean).at(-1);
  const user = useAuthStore((state) => state.currentUser);
  const { language } = useLanguage();
  const activeTab: 'today' | 'medicine' | 'health' | 'family' | 'personal' = route === 'medications' || route === 'medication-log' ? 'medicine' : route === 'health' ? 'health' : route === 'family' ? 'family' : route === 'personal' ? 'personal' : 'today';
  const profileContext = user?.role === 'caregiver' || user?.role === 'caregiver2'
    ? language === 'en' ? `Viewing: Ngọc Mai · Acting as: ${user?.fullName || 'Minh'}` : `Đang xem: Ngọc Mai · Thao tác: ${user.fullName}`
    : `${language === 'en' ? 'Profile: ' : 'Hồ sơ: '}${user?.fullName || (language === 'en' ? 'My profile' : 'Ngọc Mai')}`;

  if (status === 'loading') return null;
  if (status === 'guest') return <Redirect href="/login" />;
  if (requiresFirstSetup && route !== 'first-setup') return <Redirect href="/first-setup" />;
  if (!requiresFirstSetup && route === 'first-setup') return <Redirect href="/home" />;

  if (route === 'first-setup') return <Stack screenOptions={{ headerShown: false }} />;

  return (
    <SafeAreaView style={styles.shell} edges={['top']}>
      <Image pointerEvents="none" source={require('../../assets/background-mint.png')} resizeMode="stretch" style={StyleSheet.absoluteFill} />
      {route !== 'home' && route !== 'help' ? (
        <View style={styles.profileStrip}>
          <Text style={styles.profileText}>{profileContext}</Text>
        </View>
      ) : null}
      <View style={styles.screenArea}>
        <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      </View>
      <AppBottomNavigation active={activeTab} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: '#FCFEFC' },
  profileStrip: { minHeight: 23, marginBottom: 4, paddingHorizontal: 19, justifyContent: 'center' },
  profileText: { color: '#526B61', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18 },
  screenArea: { flex: 1, minHeight: 0 },
});
