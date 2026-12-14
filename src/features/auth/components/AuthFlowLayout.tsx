import { colors } from '../../../theme';
import { useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../../../theme';
import { useLanguage } from '../../../i18n/LanguageProvider';
import { LineIcon } from '../../../components/LineIcon';
import { AppCard } from '../../../components/AppCard';

const mintBackground = require('../../../assets/background-mint.png');
const logo = require('../../../assets/healmata-logo.png');

export function AuthFlowLayout({
  children,
  scroll = true,
  showWelcomeLine = false,
  showLogo = true,
  showContextLine = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  showWelcomeLine?: boolean;
  showLogo?: boolean;
  showContextLine?: boolean;
}) {
  return (
    <View style={styles.background}>
      <Image pointerEvents="none" source={mintBackground} resizeMode="stretch" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlowHeader showWelcomeLine={showWelcomeLine} showLogo={showLogo} reserveSpace={showContextLine} />
          {showContextLine ? <Text style={styles.contextLine}>Chào mừng đến với HealMata</Text> : null}
          {scroll ? (
            <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.scrollContent, styles.nonScrollContent]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function FlowHeader({ showWelcomeLine = false, showLogo = true, reserveSpace = false }: { showWelcomeLine?: boolean; showLogo?: boolean; reserveSpace?: boolean }) {
  const { t } = useLanguage();
  return (
    <View style={[styles.flowHeader, !showLogo && !showWelcomeLine && !reserveSpace && styles.emptyFlowHeader, showWelcomeLine && styles.welcomeFlowHeader]}>
      {showLogo ? <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" /> : null}
      {showWelcomeLine ? <Text style={styles.welcomeLine}>{t('welcome')}</Text> : null}
      <LanguagePicker placement="auth" />
    </View>
  );
}

export function LanguagePicker({ placement = 'auth' }: { placement?: 'auth' | 'home' } = {}) {
  const { language, setLanguage, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View style={[styles.languagePicker, placement === 'home' && styles.homeLanguagePicker]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('language')} accessibilityState={{ expanded: isOpen }} onPress={() => setIsOpen((open) => !open)} style={styles.languagePill}>
        <LineIcon name="globe" size={18} color={authPalette.brandDark} />
        <Text style={styles.languageText}>{language.toUpperCase()}</Text>
        <LineIcon name="chevron" size={13} color={authPalette.muted} style={styles.languageChevron} />
      </Pressable>
      {isOpen ? (
        <View style={styles.languageMenu}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: language === 'vi' }} onPress={() => { setLanguage('vi'); setIsOpen(false); }} style={[styles.languageOption, language === 'vi' && styles.languageOptionSelected]}>
            <Text style={[styles.languageOptionText, language === 'vi' && styles.languageOptionTextSelected]}>{t('vietnamese')}</Text>
            <Text style={styles.languageCode}>VI</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: language === 'en' }} onPress={() => { setLanguage('en'); setIsOpen(false); }} style={[styles.languageOption, language === 'en' && styles.languageOptionSelected]}>
            <Text style={[styles.languageOptionText, language === 'en' && styles.languageOptionTextSelected]}>{t('english')}</Text>
            <Text style={styles.languageCode}>EN</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return <AppCard variant="auth">{children}</AppCard>;
}
export function AuthText(props: React.ComponentProps<typeof Text>) { return <Text {...props} />; }
export function AuthHeading({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export const authPalette = {
  ink: colors.textHeading, muted: colors.textMuted, brand: colors.brand, brandDark: colors.brandDark,
  mint: '#DFF4ED', line: '#E4ECE8', white: '#FFFFFF', fieldBorder: colors.fieldBorder, error: '#BD5D52',
} as const;

const styles = StyleSheet.create({
  background: { flex: 1, position: 'relative', backgroundColor: '#FCFEFC' },
  safeArea: { flex: 1 }, keyboard: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: spacing.xl },
  scrollView: { flex: 1 }, nonScrollContent: { flex: 1 },
  flowHeader: { height: 66, zIndex: 20, position: 'relative', flexDirection: 'row', alignItems: 'center', marginHorizontal: 19 },
  welcomeFlowHeader: { height: 68 },
  emptyFlowHeader: { height: 0, marginHorizontal: 0 },
  contextLine: { minHeight: 23, marginHorizontal: 19, marginBottom: 4, color: colors.textNavigation, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, paddingTop: 2 },
  logo: { width: 157, height: 37, alignSelf: 'center' },
  welcomeLine: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17, marginTop: 50 },
  languagePill: { height: 44, minWidth: 72, paddingHorizontal: 12, gap: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFCC', borderWidth: 1, borderColor: '#D8E8DF', borderRadius: 13 },
  languagePicker: { position: 'absolute', top: 3, right: 0, zIndex: 30, elevation: 8 },
  homeLanguagePicker: { top: 11, right: 19 },
  languageText: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 12 },
  languageChevron: { transform: [{ rotate: '90deg' }] },
  languageMenu: { position: 'absolute', top: 50, right: 0, width: 184, padding: 7, borderRadius: 18, borderWidth: 1, borderColor: '#E4ECE8', backgroundColor: '#FFFFFF', shadowColor: colors.shadowColor, shadowOffset: { width: 0, height: 7 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 12 },
  languageOption: { minHeight: 44, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languageOptionSelected: { backgroundColor: '#E5F7EE' },
  languageOptionText: { color: colors.textNavigation, fontFamily: 'LatoRegular', fontSize: 13 },
  languageOptionTextSelected: { color: '#167C70', fontFamily: 'LatoBold' },
  languageCode: { color: '#8AA197', fontFamily: 'LatoRegular', fontSize: 10 },
  heading: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginBottom: 13 },
});
