import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, LanguagePicker, authPalette } from '../components/AuthFlowLayout';
import { AuthCheckBox, AuthField, AuthPrimaryButton, isValidEmail } from '../components/AuthFlowControls';
import { authFlowDraft } from '../services/authFlowDraft';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function SignUpScreen() {
  const [fullName, setFullName] = useState(authFlowDraft.fullName);
  const [email, setEmail] = useState(authFlowDraft.email);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [openLegal, setOpenLegal] = useState<'terms' | 'privacy' | null>(null);
  const { t } = useLanguage();

  const register = () => {
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API đăng ký tài khoản.'); return; }
    if (!fullName.trim() || !isValidEmail(email) || password.length < 6 || password !== confirmPassword || !termsAccepted) {
      setError(
        !fullName.trim() ? t('nameRequired')
          : !isValidEmail(email) ? t('invalidEmail')
            : password.length < 6 ? t('passwordMin')
              : password !== confirmPassword ? t('passwordMismatch')
                : t('acceptPolicy'),
      );
      return;
    }

    // Registration API is not present in the current FE contract.
    // Keep this prototype journey local and deterministic without changing Backend.
    authFlowDraft.fullName = fullName.trim();
    authFlowDraft.email = email.trim().toLowerCase();
    authFlowDraft.demoPassword = password;
    router.push('/verify-email');
  };

  return (
    <AuthFlowLayout>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>{t('signupTitle')}</AuthHeading>
          <AuthField label={t('displayName')} value={fullName} onChangeText={(value) => { setFullName(value); setError(''); }} placeholder="Ngọc Mai" autoCapitalize="words" autoComplete="name" textContentType="name" />
          <AuthField label={t('email')} value={email} onChangeText={(value) => { setEmail(value); setError(''); }} placeholder="mai.moi@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <AuthField label={t('password')} value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry placeholder={t('passwordMin')} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
          <AuthField label={t('confirmPassword')} value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setError(''); }} secureTextEntry placeholder={t('confirmPassword')} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
          <AuthCheckBox label={t('acceptTerms')} checked={termsAccepted} onToggle={() => setTermsAccepted((value) => !value)} />
          {error ? <AuthText accessibilityRole="alert" style={styles.error}>{error}</AuthText> : null}
          <AuthPrimaryButton label={t('create')} onPress={register} />
        </AuthCard>
        <AuthPrimaryButton label={t('haveAccount')} variant="link" onPress={() => router.replace('/login')} />
        <View style={styles.legalCard}>
          <AuthText style={styles.legalTitle}>{t('readBeforeConfirm')}</AuthText>
          <Pressable accessibilityRole="button" onPress={() => setOpenLegal('terms')}><AuthText style={styles.legalLink}>{t('termsSample')}</AuthText></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setOpenLegal('privacy')}><AuthText style={styles.legalLink}>{t('privacySample')}</AuthText></Pressable>
        </View>
      </View>
      <LegalInfoSheet section={openLegal} onClose={() => setOpenLegal(null)} />
    </AuthFlowLayout>
  );
}

function LegalInfoSheet({ section, onClose }: { section: 'terms' | 'privacy' | null; onClose: () => void }) {
  const { t } = useLanguage();
  if (!section) return null;
  const title = t(section === 'terms' ? 'termsSample' : 'privacySample');
  const firstParagraph = t(section === 'terms' ? 'termsBodyOne' : 'privacyBodyOne');
  const secondParagraph = t(section === 'terms' ? 'termsBodyTwo' : 'privacyBodyTwo');

  return (
    <View style={styles.sheetOverlay}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('close')} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View pointerEvents="box-none" style={styles.sheetLanguageLayer}><LanguagePicker /></View>
      <View style={styles.sheet}>
        <View style={styles.sheetGrip} />
        <AuthText style={styles.sheetEyebrow}>HEALMATA</AuthText>
        <AuthText accessibilityRole="header" style={styles.sheetTitle}>{title}</AuthText>
        <ScrollView style={styles.sheetBody} showsVerticalScrollIndicator={false}>
          <AuthText style={styles.sheetParagraph}>{firstParagraph}</AuthText>
          <AuthText style={styles.sheetParagraph}>{secondParagraph}</AuthText>
        </ScrollView>
        <AuthPrimaryButton label={t('legalDone')} onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 5 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 12 },
  legalCard: { marginTop: 2, padding: 18, borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#FFFFFFF2', shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  legalTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, marginBottom: 8 },
  legalLink: { width: '100%', color: '#096957', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 24, paddingVertical: 16, textAlign: 'center' },
  sheetOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', backgroundColor: 'rgba(31, 63, 55, 0.45)' },
  sheetLanguageLayer: { position: 'absolute', top: 3, left: 20, right: 20, height: 54, zIndex: 5 },
  sheet: { maxHeight: '70%', minHeight: 400, marginHorizontal: 8, marginBottom: 8, paddingHorizontal: 20, paddingTop: 13, paddingBottom: 20, borderRadius: 26, backgroundColor: '#ffffff', zIndex: 2 },
  sheetGrip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 3, backgroundColor: '#DCE8E0', marginBottom: 18 },
  sheetEyebrow: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  sheetTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 20, lineHeight: 28, marginTop: 8 },
  sheetBody: { flexShrink: 1, marginTop: 15, marginBottom: 14 },
  sheetParagraph: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, marginBottom: 14 }
});

export default SignUpScreen;
