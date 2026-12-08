import { Redirect } from 'expo-router';

export default function IndexRoute() {
  // The final prototype starts with its session-check screen (sta01).
  return <Redirect href="/splash" />;
}
