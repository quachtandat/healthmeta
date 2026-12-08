import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AuthCard, AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthPrimaryButton } from '../components/AuthFlowControls';

export function EmailVerificationScreen() {
  return <AuthFlowLayout><View style={styles.content}><AuthCard><AuthText accessibilityRole="header" style={styles.title}>Chưa thể xác minh email</AuthText><AuthText style={styles.description}>Backend hiện chưa cung cấp API đăng ký hoặc xác minh email. Hãy đăng nhập bằng tài khoản có sẵn.</AuthText><AuthPrimaryButton label="Đến đăng nhập" onPress={() => router.replace('/login')} /></AuthCard></View></AuthFlowLayout>;
}
const styles = StyleSheet.create({ content: { paddingTop: 8 }, title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 19, marginBottom: 12 }, description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 25, marginBottom: 14 } });
export default EmailVerificationScreen;
