# 45 Days Abs Challenge

Practical 45-day progressive abs and core challenge app built with Expo / React Native.

## Phases
- **Foundation (1–10):** Form & Activation
- **Build (11–25):** Strength & Volume
- **Intensify (26–40):** Density & Control
- **Peak (41–45):** Finish Strong

## Features
- Full progressive 45-day workout plan (all days defined)
- Daily streak tracking
- Progress calendar
- Local persistence with AsyncStorage
- Dark UI
- Optional Pro (form videos) with Weekly, Monthly, Yearly, and Lifetime plans
- No accounts and no ads

## Legal
- Privacy: https://samayhuf-star.github.io/45-days-abs-challenge/privacy/
- Support: https://samayhuf-star.github.io/45-days-abs-challenge/support/

## Store
See `store/listing.md` for copy and `store/assets-prompts.md` for icon/screenshot prompts.

## Pro and reminders
Subscriptions: Weekly $2.99, Monthly $5.99, Yearly $29.99, each with a 7-day free trial. Lifetime is $39.99 once. The paywall shows those prices until the store returns a localized price.

Purchases use native StoreKit 2 through expo-iap (no third-party purchase service). Set this before a store build. `PENDING` or a blank OneSignal App ID skips push setup.

```bash
EXPO_PUBLIC_ONESIGNAL_APP_ID=
```

Product IDs: `com.momentum.abs45.weekly`, `.monthly`, `.yearly`, `.lifetime`.

## Run
```bash
npm install
npx expo start
```

Bundle ID: `com.momentum.abs45`
