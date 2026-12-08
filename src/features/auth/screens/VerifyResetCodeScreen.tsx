import { router } from 'expo-router';
import { AuthPlaceholderScreen } from '../components/AuthPlaceholderScreen';

export function VerifyResetCodeScreen() {
  return <AuthPlaceholderScreen title="Xác minh mã" description="Màn hình nhập mã OTP mẫu để xác minh yêu cầu đặt lại mật khẩu." actions={[
    { label: 'Xác minh mẫu', onPress: () => router.push('/reset-password') },
    { label: 'Quay lại', onPress: () => router.back(), variant: 'secondary' },
  ]} />;
}
export default VerifyResetCodeScreen;
