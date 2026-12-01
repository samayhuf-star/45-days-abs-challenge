import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { resolveOneSignalAppId } from './onesignalAppId';

// OneSignal push. Initialized at startup only when a real App ID is configured.
// Missing or PENDING ids never touch the native SDK, so Expo Go and unconfigured builds keep running.
// The permission prompt is separate and only runs after the user opts in during onboarding.

type OneSignalModule = {
  OneSignal: {
    initialize: (appId: string) => void;
    Notifications: {
      requestPermission: (fallbackToSettings?: boolean) => Promise<boolean>;
    };
  };
};

let started = false;

function extraAppId(): string | undefined {
  const extra = Constants.expoConfig?.extra as
    | { oneSignalAppId?: unknown; EXPO_PUBLIC_ONESIGNAL_APP_ID?: unknown }
    | undefined;
  const fromExtra = extra?.oneSignalAppId ?? extra?.EXPO_PUBLIC_ONESIGNAL_APP_ID;
  return typeof fromExtra === 'string' ? fromExtra : undefined;
}

export function currentOneSignalAppId(): string | null {
  return resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, extraAppId());
}

function loadSdk(): OneSignalModule | null {
  if (Platform.OS === 'web') return null;
  try {
    return require('react-native-onesignal') as OneSignalModule;
  } catch (e) {
    console.log('[onesignal] native module unavailable', (e as { message?: string })?.message);
    return null;
  }
}

/** Start OneSignal when an App ID is configured. No-ops when the id is missing or PENDING. */
export function initOneSignal(): void {
  if (started) return;
  const appId = currentOneSignalAppId();
  if (!appId) return;
  const sdk = loadSdk();
  if (!sdk) return;
  try {
    sdk.OneSignal.initialize(appId);
    started = true;
  } catch (e) {
    console.log('[onesignal] init skipped', (e as { message?: string })?.message);
  }
}

/** Ask for notification permission. No-ops when OneSignal was not initialized. */
export async function requestPushPermission(): Promise<boolean> {
  initOneSignal();
  if (!started) return false;
  const sdk = loadSdk();
  if (!sdk) return false;
  try {
    return await sdk.OneSignal.Notifications.requestPermission(false);
  } catch (e) {
    console.log('[onesignal] permission skipped', (e as { message?: string })?.message);
    return false;
  }
}
