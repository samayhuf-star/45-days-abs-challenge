# iOS push report: ios-push/spec-1213 (base: PR #6 head)

## What changed
1. **RevenueCat removed** (`react-native-purchases`, `-ui`, RC keys/env, offerings code, RC paywall). Purchases now use native StoreKit 2 via `expo-iap` (`lib/purchases.ts`, `lib/entitlement.ts`). Pro = owning any of the 4 product IDs. Restore Purchases is on the paywall and in Settings.
2. **Paywall**: own screen in a full-screen modal (`lib/PaywallHost.tsx`, `screens/Paywall.tsx`) with a visible ✕ from the first frame (no delay). Shown right after onboarding, on the first open of each day (free users, `lib/paywallTriggers.ts`), every 3rd completed workout, on tapping a Pro-gated feature (Form videos), and from Settings / the Go Pro button. Placements are logged.
3. **Onboarding**: already 10 screens (welcome, name, 5 personalization questions, train time, reminders primer, plan summary), kept. The reminder step now asks for local + OneSignal permission and saves the train time.
4. **OneSignal**: `react-native-onesignal` + `onesignal-expo-plugin` kept as they were. **App ID**: existing id `808a7f43-3549-44f2-bb33-901030db1942` kept (app.json `extra.oneSignalAppId` and eas.json env). **App Group** for the NSE: `group.com.momentum.abs45.onesignal` (NSE bundle id `com.momentum.abs45.OneSignalNotificationServiceExtension`, declared under `extra.eas.build.experimental.ios.appExtensions`; projectId untouched). Create that App Group and the NSE app id in the Apple developer portal if EAS does not do it for you.
5. **Local notifications**: 3 per day (tip, workout time from the onboarding answer, evening streak check) via `expo-notifications` (`lib/notifications.ts`, `lib/notificationPlan.ts`). Opt-out toggle in Settings.
6. **Firebase**: `@react-native-firebase/app`, `analytics`, `remote-config`; `ios.googleServicesFile` = `./GoogleService-Info.plist` (gitignored, not committed); `expo-build-properties` `ios.useFrameworks: "static"`. Events: `onboarding_start`, `onboarding_complete`, `paywall_view`, `paywall_dismissed`, `purchase_started`, `purchase`, `purchase_completed`, `purchase_restored`, `ad_*`.
7. **AdMob** (`react-native-google-mobile-ads`): banner, interstitial, rewarded, native, app-open in `lib/ads/*`. ATT (`expo-tracking-transparency`) then UMP (`AdsConsent`) run before the first ad request (`lib/ads/init.ts`), started after onboarding. SKAdNetworkItems come from `app.config.js` (Google list copied from the Divi reference).
8. **Ad caps** (`lib/adGate.ts`, tested): 1 full-screen ad per 3 min, 3 per session, none in onboarding or within 60 s after a paywall closes, no app-open on first launch (also no interstitial in the first session), rewarded is opt-in only and unlocks **Form videos for 24 h**. Subscribers see no ads. Unit IDs and caps can be overridden from Remote Config keys (`admob_ios_<format>_unit_id`, `admob_fullscreen_min_interval_ms`, `admob_fullscreen_max_per_session`, `admob_post_paywall_quiet_ms`, `admob_reward_unlock_hours`).
9. **Config**: version `1.0`, `ios.buildNumber` `6`, `eas.json` `appVersionSource: local`, production without `autoIncrement`. Bundle id unchanged. No "2026 Krosz Inc" copyright string existed in the repo, so none was added. Privacy page text updated (no RevenueCat, ads and analytics disclosed).

## Product IDs (already in code, reused)
`com.momentum.abs45.weekly` ($2.99), `.monthly` ($5.99), `.yearly` ($29.99, 7-day intro offer), `.lifetime` ($39.99, non-consumable). Fallback trial display is 7 days on yearly only (weekly/monthly 0); with live products the trial shown comes from the StoreKit intro offer, so set the intro offer on yearly only in App Store Connect. The optional app-side lifetime trial was not implemented.

## AdMob TEST IDs
All IDs in `admob.config.js` are Google TEST IDs marked `// TEST` (iOS app id `ca-app-pub-3940256099942544~1458002511`). No real iOS units exist for publisher `pub-1744216572388334` yet. Replace before release; builds must not ship with test units.

## Tests
- `npx tsc --noEmit`: passes.
- Unit tests: 28 pass (existing plans/personalize plus new ad-cap, paywall-trigger, entitlement and notification-plan tests). Note `npm test` needs Node >= 22.6 (`--experimental-strip-types`); the machine default is Node 20, so I ran it with a temporary Node 22.
- `npx expo config --type public`: works (Node 22); version 1.0, buildNumber 6, static frameworks, SKAdNetwork items present.
- `npx expo-doctor`: 2 failing checks. (a) `assets/icon.png` and `assets/android-icon-foreground.png` are referenced but not in the repo (already missing at the base). (b) Expo package patch/minor mismatches (expo 58.0.26 vs 58.1.3, react-native 0.88.1 vs 0.88.2, expo-status-bar); SDK left as is per the brief.
- `npm install` succeeds (npm audit reports 11 vulnerabilities, not addressed).

## Remaining gaps
- Nothing was run on a device or simulator (Linux box, no native build). StoreKit, ATT/UMP, AdMob, Firebase and OneSignal behavior are unverified at runtime; do a TestFlight pass.
- Add the missing icon assets before building.
- Create the real AdMob units, StoreKit products/intro offer and the OneSignal APNs setup in the respective consoles.
- Ads are shown only on the Home screen (banner, native card, interstitial after workouts, app-open); Settings has no ads.
- Not pushed; no EAS build/submit run.
