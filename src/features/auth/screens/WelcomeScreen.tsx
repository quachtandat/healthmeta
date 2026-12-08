import { Redirect } from 'expo-router';

/** The mentor prototype intentionally has no separate Welcome screen. */
export function WelcomeScreen() {
  return <Redirect href="/splash" />;
}
export default WelcomeScreen;
