import { Redirect } from 'expo-router';

export default function IndexRoute() {
  // The refined prototype starts with its session-check screen before Flow 01 login.
  return <Redirect href="/splash" />;
}
