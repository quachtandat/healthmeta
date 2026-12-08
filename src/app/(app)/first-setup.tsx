import { useState } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthPrimaryButton } from '../../features/auth/components/AuthFlowControls';
import { authPalette, LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { authStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';

const background = require('../../assets/background-mint.png');
export default function FirstSetupScreen() {
  const { t } = useLanguage();
  const currentUser = authStore.getState().currentUser;
  const [fullName, setFullName] = useState(currentUser?.fullName ?? 'Ngọc Mai');
  const [timezone, setTimezone] = useState('Vietnam');
  const [showTimezones, setShowTimezones] = useState(false);
  const [error, setError] = useState('');

  const finish = () => {
    const user = authStore.getState().currentUser;
    if (!fullName.trim() || !user) { setError(t('nameRequired')); return; }
    authStore.setCurrentUser({ ...user, fullName: fullName.trim(), firstSetupCompleted: true });
    router.replace('/home');
  };

  return (
    <View style={styles.background}>
      <Image pointerEvents="none" source={background} resizeMode="stretch" style={[StyleSheet.absoluteFill, {width: '100%',height: '100%',}]} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topLine}>
          <Text style={styles.welcome}>{t('welcome')}</Text>
          <LanguagePicker />
        </View>
        <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.heading}>{t('firstSetupTitle')}</Text>
            <Text style={styles.label}>{t('displayName')}</Text>
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Ngọc Mai" autoCapitalize="words" style={styles.input} />
            <Text style={styles.label}>{t('timezone')}</Text>
            <Pressable style={styles.input} onPress={() => setShowTimezones((visible) => !visible)}>
              <Text style={styles.inputText}>{timezone === 'Vietnam' ? t('vietnamTimezone') : t('singaporeTimezone')}<Text style={styles.chevron}>   ⌄</Text></Text>
            </Pressable>
            {showTimezones ? ['Vietnam', 'Singapore'].map((value) => (
              <Pressable key={value} onPress={() => { setTimezone(value); setShowTimezones(false); }} style={styles.timezoneOption}>
                <Text style={styles.inputText}>{value === 'Vietnam' ? t('vietnamTimezone') : t('singaporeTimezone')}</Text>
              </Pressable>
            )) : null}
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <AuthPrimaryButton label={t('saveContinue')} onPress={finish} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, position: 'relative', backgroundColor: '#FCFEFC' },
  safeArea: { flex: 1 },
  scrollView: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 28 },

  topLine: { height: 68, position: 'relative', marginHorizontal: 20 },

  welcome: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17, marginTop: 50 },
  language: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 12, padding: 13, borderRadius: 15, backgroundColor: '#FFFFFF', borderColor: '#DCE9E2', borderWidth: 1 },
  card: { marginTop: 8, padding: 18, borderRadius: 23, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#FFFFFFF2', shadowColor: '#25483A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  heading: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginBottom: 14 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginBottom: 7 },
  input: { minHeight: 47, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#DFE9E3', backgroundColor: '#FFFFFF', color: authPalette.ink, marginBottom: 16 },
  inputText: { color: authPalette.ink, fontFamily: 'LatoRegular', fontSize: 16 },
  chevron: { color: authPalette.muted },
  timezoneOption: { paddingHorizontal: 13, paddingVertical: 12, backgroundColor: '#F5F8F6', borderRadius: 10, marginBottom: 6 },
  error: { color: authPalette.error, fontFamily: 'LatoRegular', fontSize: 13, marginBottom: 10 },
});
