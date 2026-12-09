import { StyleSheet, Text, View } from 'react-native';
import { useAuthStore } from '../features/auth/stores/authStore';
import { useLanguage } from '../i18n/LanguageProvider';

export function AppProfileStrip() {
  const user = useAuthStore((state) => state.currentUser);
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  const context = isCaregiver
    ? `${isEnglish ? 'Viewing: Ngọc Mai · Acting as: ' : 'Đang xem: Ngọc Mai · Thao tác: '}${user?.fullName || (user?.role === 'caregiver2' ? 'Lan' : 'Minh')}`
    : `${isEnglish ? 'Profile: ' : 'Hồ sơ: '}${user?.fullName || (isEnglish ? 'Ngọc Mai' : 'Ngọc Mai')}`;

  return (
    <View style={styles.container}>
      <Text numberOfLines={1} style={styles.text}>{context}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 23, marginHorizontal: 19, marginBottom: 4, justifyContent: 'center' },
  text: { color: '#779087', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 18 },
});
