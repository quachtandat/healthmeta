import { Redirect } from 'expo-router';

export default function IndexRoute() {
  // Flow 01 starts directly at the login screen; the prototype has no Welcome or splash screen.
  return <Redirect href="/login" />;
}
