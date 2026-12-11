import { GoogleSignin, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

let configured = false;

function configureGoogleSignIn() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Đăng nhập Google chỉ khả dụng trên ứng dụng Android/iOS.');
  }

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

  if (!webClientId) {
    throw new Error('Thiếu EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID trong file .env.');
  }
  if (Platform.OS === 'android' && !androidClientId) {
    throw new Error('Thiếu EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID trong file .env.');
  }

  if (!configured) {
    // ID Token được phát hành cho Web OAuth client; Android OAuth client
    // được Google xác minh bằng applicationId + SHA-1 đã đăng ký trên Google Cloud.
    GoogleSignin.configure({ webClientId, offlineAccess: false });
    configured = true;
  }
}

export async function signInWithGoogle(): Promise<string | null> {
  configureGoogleSignIn();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return null;

  const identityToken = response.data.idToken;
  if (!identityToken) {
    throw new Error('Google không trả về ID Token. Hãy kiểm tra cấu hình OAuth Client ID.');
  }
  return identityToken;
}

export function isGoogleSignInCancelled(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    (error as { code?: string }).code === statusCodes.SIGN_IN_CANCELLED,
  );
}

export async function signOutGoogle(): Promise<void> {
  try { await GoogleSignin.signOut(); } catch { /* Google sign-out is best-effort. */ }
}
