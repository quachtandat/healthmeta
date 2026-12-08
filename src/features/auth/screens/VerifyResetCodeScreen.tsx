import { Redirect } from 'expo-router';

/** The mentor prototype keeps recovery code and password fields together on HM-SCR-25. */
export function VerifyResetCodeScreen() {
  return <Redirect href="/reset-password" />;
}
export default VerifyResetCodeScreen;
