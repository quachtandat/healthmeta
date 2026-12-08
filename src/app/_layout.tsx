import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { AuthProvider } from '../features/auth/stores/AuthProvider';
import { LanguageProvider } from '../i18n/LanguageProvider';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    LatoRegular: require('../assets/fonts/Lato-Regular.ttf'),
    LatoBold: require('../assets/fonts/Lato-Bold.ttf'),
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <LanguageProvider>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
        </Stack>
      </AuthProvider>
    </LanguageProvider>
  );
}
