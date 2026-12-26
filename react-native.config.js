// Ads and Firebase Analytics are Android-only (Android is free with ads; iOS keeps its subscription paywall untouched).
// Excluding these native modules from iOS autolinking keeps the iOS binary exactly as before.
module.exports = {
  dependencies: {
    'react-native-google-mobile-ads': { platforms: { ios: null } },
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/analytics': { platforms: { ios: null } },
    // expo-video is only used by the Android build (App.android.tsx); keep it out of the iOS binary.
    'expo-video': { platforms: { ios: null } },
    // expo-av 15 does not compile against Expo SDK 58 (UIManager.resolveView removed); Android uses expo-video instead.
    'expo-av': { platforms: { android: null } },
  },
};
