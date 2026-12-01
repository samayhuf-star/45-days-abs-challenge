/**
 * Resolve the OneSignal App ID.
 * `EXPO_PUBLIC_ONESIGNAL_APP_ID` wins when it is set.
 * A missing value or the placeholder `PENDING` is not an App ID.
 * When the env var is unset, `extra.oneSignalAppId` (or `extra.EXPO_PUBLIC_ONESIGNAL_APP_ID`) is used the same way.
 */
export function resolveOneSignalAppId(
  envValue: string | null | undefined,
  extraValue: string | null | undefined,
): string | null {
  const env = (envValue ?? '').trim();
  if (env) {
    return env.toUpperCase() === 'PENDING' ? null : env;
  }
  const extra = (extraValue ?? '').trim();
  if (!extra || extra.toUpperCase() === 'PENDING') return null;
  return extra;
}
