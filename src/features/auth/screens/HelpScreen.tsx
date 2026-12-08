import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AuthCard, AuthFlowLayout, AuthHeading, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthPrimaryButton } from '../components/AuthFlowControls';
import { useLanguage } from '../../../i18n/LanguageProvider';

export function HelpScreen() {
  const { t } = useLanguage();
  return (
    <AuthFlowLayout showLogo={false} showContextLine={false}>
      <View style={styles.content}>
        <AuthCard>
          <AuthHeading>{t('helpTitle')}</AuthHeading>
          <AuthText style={styles.paragraph}>{t('helpIntro')}</AuthText>
          <AuthText style={styles.paragraph}>{t('helpLogin')}</AuthText>
          <AuthText style={styles.paragraph}>{t('helpPassword')}</AuthText>
          <AuthText style={styles.note}>{t('helpPending')}</AuthText>
        </AuthCard>
        <AuthPrimaryButton label={t('back')} variant="link" onPress={() => router.back()} />
      </View>
    </AuthFlowLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 7 },
  paragraph: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 26, marginBottom: 13 },
  note: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 3 },
});

export default HelpScreen;
