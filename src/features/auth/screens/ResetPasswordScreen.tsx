import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AuthCard, AuthFlowLayout, AuthText, authPalette } from '../components/AuthFlowLayout';
import { AuthPrimaryButton } from '../components/AuthFlowControls';

export function ResetPasswordScreen() {
  return <AuthFlowLayout><View style={styles.content}><AuthCard><AuthText accessibilityRole="header" style={styles.title}>Đã gửi yêu cầu khôi phục</AuthText><AuthText style={styles.description}>Backend hiện chỉ hỗ trợ gửi hướng dẫn khôi phục qua email. API xác minh mã và đặt mật khẩu mới chưa được cung cấp.</AuthText><AuthPrimaryButton label="Quay lại đăng nhập" onPress={() => router.replace('/login')} /></AuthCard></View></AuthFlowLayout>;
}
const styles = StyleSheet.create({ content: { paddingTop: 8 }, title: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 19, marginBottom: 12 }, description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 16, lineHeight: 25, marginBottom: 14 } });
export default ResetPasswordScreen;
