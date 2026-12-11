import { colors } from '../theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useAuthStore } from '../features/auth/stores/authStore';
import { useLanguage } from '../i18n/LanguageProvider';
import { LineIcon } from './LineIcon';

export function AppProfileStrip() {
  const user = useAuthStore((state) => state.currentUser);
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  const profileName = isCaregiver ? 'Ngọc Mai' : (user?.fullName || 'Ngọc Mai');
  const actorName = user?.role === 'caregiver2' ? 'Lan' : (user?.fullName || 'Ngọc Mai');
  const subtitle = isEnglish
    ? `Switch profile · ${isCaregiver ? (user?.role === 'caregiver2' ? 'Lan' : 'Minh') : actorName}`
    : `Đổi hồ sơ · ${isCaregiver ? (user?.role === 'caregiver2' ? 'Lan' : 'Minh') : actorName}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={() => router.push('/family' as Href)}
    >
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.name}>{profileName}</Text>
        <Text numberOfLines={1} style={styles.subtitle}>{subtitle}</Text>
      </View>
      <LineIcon name="chevron" size={16} color="colors.textMuted" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 44, marginHorizontal: 19, marginBottom: 4, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  copy: { flex: 1, minWidth: 0 },
  name: { color: '#34584A', fontFamily: 'LatoBold', fontSize: 14, lineHeight: 20 },
  subtitle: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
  pressed: { opacity: 0.7 },
});
