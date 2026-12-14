import { Platform } from 'react-native';
let configured = false;
async function getGoogleSdk() {
  // Lazy-load the native SDK: Expo Go does not contain this native module.
  return import('@react-native-google-signin/google-signin');
}
export async function signInWithGoogle(): Promise<string | null> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') throw new Error('Đăng nhập Google chỉ khả dụng trên ứng dụng Android/iOS.');
  const { GoogleSignin, isSuccessResponse } = await getGoogleSdk();
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) throw new Error('Thiếu EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID trong file .env.');
  if (!configured) { GoogleSignin.configure({ webClientId, offlineAccess: false }); configured = true; }
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return null;
  const identityToken = response.data.idToken;
  if (!identityToken) throw new Error('Google không trả về ID Token. Hãy kiểm tra cấu hình OAuth Client ID.');
  return identityToken;
}
export function isGoogleSignInCancelled(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error
    && (error as { code?: string }).code === 'SIGN_IN_CANCELLED');
}
export async function signOutGoogle(): Promise<void> {
  try { const { GoogleSignin } = await getGoogleSdk(); await GoogleSignin.signOut(); } catch { /* best effort */ }
}
