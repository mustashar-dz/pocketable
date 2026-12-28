import { Redirect } from 'expo-router';

/** An old or mistyped link opens the home screen. */
export default function NotFound() {
  return <Redirect href="/" />;
}
