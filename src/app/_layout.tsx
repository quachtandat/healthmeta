import { Stack } from 'expo-router';
import { View } from 'react-native';
import { AppToastHost } from '../components/AppToast';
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
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(app)" />
          </Stack>
          <AppToastHost />
        </View>
      </AuthProvider>
    </LanguageProvider>
  );
}
