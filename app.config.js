const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const googleIosUrlScheme = googleIosClientId
  ? `com.googleusercontent.apps.${googleIosClientId.split('.apps.googleusercontent.com')[0]}`
  : '';
module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  plugins.push(googleIosUrlScheme
    ? ['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }]
    : '@react-native-google-signin/google-signin');
  return { ...config, plugins };
};
