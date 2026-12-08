import { Redirect } from 'expo-router';

export default function IndexRoute() {
  // Flow 01 starts directly at the login screen; the mentor prototype has no Welcome or splash step.
  return <Redirect href="/login" />;
}
