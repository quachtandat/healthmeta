import { useRef, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authStore } from '../stores/authStore';
import { authService, getToken } from '../services/authService';
import { tokenStorageService } from '../services/tokenStorageService';
import { authFlowDraft } from '../services/authFlowDraft';
import { useLanguage } from '../../../i18n/LanguageProvider';

const logo = require('../../../assets/healmata-logo.png');
const mascot = require('../../../assets/healmata-mascot.png');
const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const googleConfigured = Boolean(googleWebClientId && (Platform.OS === 'android' || (Platform.OS === 'ios' && googleIosClientId)));
const facebookConfigured = Boolean(process.env.EXPO_PUBLIC_FACEBOOK_APP_ID && process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN);

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [oauthPrompting, setOauthPrompting] = useState(false);
  const [retryProvider, setRetryProvider] = useState<'google' | 'facebook' | null>(null);
  const socialAttemptSequence = useRef(0);
  const activeSocialAttempt = useRef<{ id: number; provider: 'google' | 'facebook' } | null>(null);
  const googleSdkConfigured = useRef(false);
  const facebookSdkConfigured = useRef(false);
  const { t } = useLanguage();

  const beginSocialLogin = async (provider: 'google' | 'facebook') => {
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      setError('Google/Facebook SDK cần bản development của HealMata. Expo Go không tích hợp các module native này.');
      return;
    }
    const configured = provider === 'google' ? googleConfigured : facebookConfigured;
    if (!configured) {
      setError(provider === 'google'
        ? Platform.OS === 'ios'
          ? 'Thiếu Google iOS Client ID. Hãy cấu hình EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID rồi tạo lại development build.'
          : 'Thiếu Google Client ID. Hãy cấu hình EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID rồi khởi động lại ứng dụng.'
        : 'Thiếu cấu hình Facebook native. Hãy điền Facebook App ID và Client Token vào file .env rồi tạo lại development build.');
      return;
    }
    if (activeSocialAttempt.current) return;

    const attempt = { id: ++socialAttemptSequence.current, provider };
    activeSocialAttempt.current = attempt;
    setRetryProvider(null); setOauthPrompting(true); setError('');
    try {
      let identityToken: string | undefined;
      if (provider === 'google') {
        const { GoogleSignin, isCancelledResponse } = await import('@react-native-google-signin/google-signin');
        if (!googleSdkConfigured.current) {
          GoogleSignin.configure({ webClientId: googleWebClientId, iosClientId: googleIosClientId || undefined, scopes: ['openid', 'profile', 'email'] });
          googleSdkConfigured.current = true;
        }
        const result = await withTimeout(GoogleSignin.signIn(), 120_000);
        if (activeSocialAttempt.current?.id !== attempt.id) return;
        if (isCancelledResponse(result)) return;
        identityToken = result.data.idToken ?? undefined;
      } else {
        const { AccessToken, LoginManager, Settings } = await import('react-native-fbsdk-next');
        if (!facebookSdkConfigured.current) {
          Settings.setAppID(process.env.EXPO_PUBLIC_FACEBOOK_APP_ID!);
          Settings.setClientToken(process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN!);
          Settings.initializeSDK();
          facebookSdkConfigured.current = true;
        }
        const result = await withTimeout(LoginManager.logInWithPermissions(['public_profile', 'email']), 120_000);
        if (activeSocialAttempt.current?.id !== attempt.id) return;
        if (result.isCancelled) return;
        identityToken = (await AccessToken.getCurrentAccessToken())?.accessToken;
      }
      if (activeSocialAttempt.current?.id !== attempt.id || activeSocialAttempt.current.provider !== provider) return;
      if (!identityToken) {
        setError(provider === 'google' ? 'Google không trả về ID token.' : 'Facebook không trả về access token.');
        setRetryProvider(provider);
        return;
      }
      await signInSocial(provider, identityToken, attempt.id);
    } catch (cause) {
      if (activeSocialAttempt.current?.id !== attempt.id) return;
      const timeout = cause instanceof Error && cause.message === 'AUTH_PROMPT_TIMEOUT';
      const errorCode = (cause as { code?: string }).code;
      const missingNativeSdk = cause instanceof Error && /RNGoogleSignin|FBLoginManager|native module/i.test(cause.message);
      setError(timeout ? 'Đăng nhập quá thời gian chờ. Hãy thử lại.' : missingNativeSdk
        ? 'SDK đăng nhập cần development build của HealMata; Expo Go không hỗ trợ. Hãy cài development build rồi thử lại.'
        : errorCode === 'IN_PROGRESS'
        ? 'Đang có yêu cầu đăng nhập khác. Hãy thử lại sau.'
        : provider === 'google' && (errorCode === 'DEVELOPER_ERROR' || errorCode === '10')
          ? 'Google Sign-In bị DEVELOPER_ERROR. Kiểm tra Web Client ID, Android package com.quachtandat.healmata và SHA-1 của development build trong Google Cloud Console.'
          : provider === 'google' && errorCode === 'PLAY_SERVICES_NOT_AVAILABLE'
            ? 'Thiết bị chưa có Google Play Services tương thích. Hãy thử trên thiết bị Android có Google Play Services.'
            : `Không lấy được token ${provider === 'google' ? 'Google' : 'Facebook'} từ SDK${errorCode ? ` (mã ${errorCode})` : ''}. Backend chưa nhận request; hãy kiểm tra cấu hình SDK rồi thử lại.`);
      setRetryProvider(provider);
    } finally {
      if (activeSocialAttempt.current?.id === attempt.id) {
        activeSocialAttempt.current = null;
        setOauthPrompting(false);
      }
    }
  };

  const finishAuth = async (result: Awaited<ReturnType<typeof authService.login>>) => {
    await tokenStorageService.saveToken(getToken(result));
    authStore.setAuthenticatedSession(result.token, result.user);
    router.replace(result.user.firstSetupCompleted ? '/home' : '/first-setup');
  };

  const signInSocial = async (provider: 'google' | 'facebook', identityToken: string, attemptId: number) => {
    setBusy(true); setError('');
    try {
      const result = await authService.socialLogin(provider, identityToken);
      if (activeSocialAttempt.current?.id !== attemptId || activeSocialAttempt.current.provider !== provider) return;
      await finishAuth(result);
    } catch (cause) {
      if (activeSocialAttempt.current?.id !== attemptId || activeSocialAttempt.current.provider !== provider) return;
      const issue = cause as { code?: string; message?: string };
      if (issue.code === 'ACCOUNT_LINK_REQUIRED') {
        authFlowDraft.provider = provider;
        authFlowDraft.identityToken = identityToken;
        router.push('/account-link' as Href);
      } else {
        setError(issue.message ?? 'Không thể đăng nhập. Vui lòng thử lại.');
        if (issue.code === 'NETWORK_ERROR' || issue.code === 'TIMEOUT_ERROR' || issue.code === 'AUTH_INTERNAL_ERROR') setRetryProvider(provider);
      }
    } finally { setBusy(false); }
  };

  const retrySocialLogin = () => { if (retryProvider) void beginSocialLogin(retryProvider); };

  const login = async () => {
    if (!isValidEmail(email) || !password) { setError(t('invalidLogin')); return; }
    setBusy(true); setError('');
    try { await authStore.login({ email: email.trim().toLowerCase(), password }); }
    finally {
      const state = authStore.getState(); setBusy(false);
      if (state.isAuthenticated && state.currentUser) {
        setPassword(''); router.replace(state.currentUser.firstSetupCompleted ? '/home' : '/first-setup');
      } else if (
        __DEV__ &&
        state.error &&
        (state.error.code === 'NETWORK_ERROR' || state.error.code === 'TIMEOUT_ERROR' || state.error.code === 'UNKNOWN_ERROR') &&
        (['mai@example.com', 'minh@example.com'].includes(email.trim().toLowerCase()) ||
          (authFlowDraft.email === email.trim().toLowerCase() && Boolean(authFlowDraft.demoPassword))) &&
        password.length >= 6 &&
        (!authFlowDraft.demoPassword || authFlowDraft.email !== email.trim().toLowerCase() || authFlowDraft.demoPassword === password)
      ) {
        // Prototype fixture fallback is development-only and is never written to secure token storage.
        const demoEmail = email.trim().toLowerCase();
        authStore.setAuthenticatedSession(
          { accessToken: 'prototype-access', refreshToken: 'prototype-refresh', expiresIn: 3600, userId: `prototype-${demoEmail}` },
          { userId: `prototype-${demoEmail}`, fullName: demoEmail.startsWith('minh') ? 'Minh' : 'Ngọc Mai', email: demoEmail, status: 'active', firstSetupCompleted: true },
        );
        setPassword('');
        router.replace('/home');
      } else if (state.error) setError(state.error.message);
    }
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
        <Image source={mascot} resizeMode="contain" style={styles.mascot} accessibilityLabel="HealMata sprout mascot" />
        <AuthText accessibilityRole="header" style={styles.title}>{t('loginGreeting')}</AuthText>
        <AuthText style={styles.subtitle}>{t('loginSubtitle')}</AuthText>
        <AuthField label={t('email')} value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="test@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
        <AuthField label={t('password')} value={password} onChangeText={(value) => { setPassword(value); setError(''); }} placeholder={t('password')} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="done" onSubmitEditing={() => void login()} />
        {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
        <AuthPrimaryButton label={busy ? 'Đang kết nối…' : t('login')} disabled={busy} onPress={() => void login()} />
        <AuthPrimaryButton label={t('forgotPassword')} variant="link" onPress={() => router.push('/forgot-password')} />
        <View style={styles.divider} />
        <View style={styles.socialRow}>
          <View style={styles.socialButton}><AuthPrimaryButton label="Google" variant="secondary" disabled={busy || oauthPrompting} onPress={() => void beginSocialLogin('google')} /></View>
          <View style={styles.socialButton}><AuthPrimaryButton label="Facebook" variant="secondary" disabled={busy || oauthPrompting} onPress={() => void beginSocialLogin('facebook')} /></View>
        </View>
        {!googleConfigured || !facebookConfigured ? <AuthText style={styles.providerSetup}>Cần cấu hình Google/Facebook SDK và tạo development build để dùng đăng nhập mạng xã hội.</AuthText> : null}
        {retryProvider ? <AuthPrimaryButton label={`Thử lại ${retryProvider === 'google' ? 'Google' : 'Facebook'}`} variant="link" disabled={busy || oauthPrompting} onPress={retrySocialLogin} /> : null}
        <AuthPrimaryButton label={t('createAccount')} variant="link" onPress={() => router.push('/signup')} />
        <AuthPrimaryButton label={t('help')} variant="link" onPress={() => router.push('/help' as Href)} />
        <AuthText style={styles.footerText}>{t('termsContinue')}</AuthText>
      </View>
    </AuthFlowLayout>
  );
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error('AUTH_PROMPT_TIMEOUT')), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}

const styles = StyleSheet.create({ content: { alignItems: 'stretch', paddingTop: 8, paddingBottom: 14 }, logo: { alignSelf: 'center', width: 194, height: 49, marginTop: 12, marginBottom: 22 }, mascot: { alignSelf: 'center', width: 116, height: 124, marginBottom: 18 }, title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 25, lineHeight: 33, textAlign: 'center', marginBottom: 8 }, subtitle: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 24, textAlign: 'center', marginBottom: 22 }, error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 }, divider: { height: 1, backgroundColor: authPalette.line, marginVertical: 14 }, socialRow: { flexDirection: 'row', gap: 10 }, socialButton: { flex: 1 }, providerSetup: { color: '#77877F', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 6, textAlign: 'center' }, footerText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 4, marginBottom: 10 } });
export default LoginScreen;
