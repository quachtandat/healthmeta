import { Redirect, Stack, usePathname } from 'expo-router';
import { useAuth } from '../../features/auth/stores/AuthProvider';

export default function AppLayout() {
  const { status, requiresFirstSetup } = useAuth();
  const pathname = usePathname();
  const route = pathname.split('/').filter(Boolean).at(-1);

  if (status === 'loading') return null;
  if (status === 'guest') return <Redirect href="/login" />;
  if (requiresFirstSetup && route !== 'first-setup') return <Redirect href="/first-setup" />;
  if (!requiresFirstSetup && route === 'first-setup') return <Redirect href="/home" />;

  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
