import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

/** Android is free with ads: every feature is unlocked and no purchase UI is shown. iOS is unchanged (paywall + purchases). */
export const FREE_WITH_ADS = Platform.OS === 'android';

const PUB = 'ca-app-pub-1744216572388334';
/** Production AdMob IDs for 45 Days Abs Challenge (com.momentum.abs45). Google test IDs are used only in __DEV__. */
export const ADMOB_ANDROID = {
  appId: PUB + '~4627564461',
  banner: PUB + '/3382252208',
  interstitial: PUB + '/2069170534',
  rewarded: PUB + '/6140277484',
  appOpen: PUB + '/8443007197',
};

let M = null;
function mod() {
  if (!FREE_WITH_ADS) return null;
  if (M === null) { try { M = require('react-native-google-mobile-ads'); } catch { M = false; } }
  return M || null;
}
function unit(k) {
  const m = mod();
  if (__DEV__ && m) return { banner: m.TestIds.BANNER, interstitial: m.TestIds.INTERSTITIAL, rewarded: m.TestIds.REWARDED, appOpen: m.TestIds.APP_OPEN }[k];
  return ADMOB_ANDROID[k];
}

let ready = false; const listeners = new Set();
let inter = null; let interLoaded = false;
let appOpen = null; let appOpenLoaded = false;
let rewarded = null; let rewardedLoaded = false;
let lastFullscreen = Date.now(); const GAP_MS = 120000; let pauses = 0;

function loadInterstitial() {
  const m = mod(); if (!m) return;
  inter = m.InterstitialAd.createForAdRequest(unit('interstitial')); interLoaded = false;
  inter.addAdEventListener(m.AdEventType.LOADED, () => { interLoaded = true; });
  inter.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadInterstitial(); });
  inter.addAdEventListener(m.AdEventType.ERROR, () => { interLoaded = false; });
  inter.load();
}
function loadAppOpen() {
  const m = mod(); if (!m) return;
  appOpen = m.AppOpenAd.createForAdRequest(unit('appOpen')); appOpenLoaded = false;
  appOpen.addAdEventListener(m.AdEventType.LOADED, () => { appOpenLoaded = true; });
  appOpen.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadAppOpen(); });
  appOpen.addAdEventListener(m.AdEventType.ERROR, () => { appOpenLoaded = false; });
  appOpen.load();
}
function loadRewarded() {
  const m = mod(); if (!m) return;
  rewarded = m.RewardedAd.createForAdRequest(unit('rewarded')); rewardedLoaded = false;
  rewarded.addAdEventListener(m.RewardedAdEventType.LOADED, () => { rewardedLoaded = true; });
  rewarded.addAdEventListener(m.AdEventType.CLOSED, () => { lastFullscreen = Date.now(); loadRewarded(); });
  rewarded.addAdEventListener(m.AdEventType.ERROR, () => { rewardedLoaded = false; });
  rewarded.load();
}

/** Firebase Analytics (Android). Safe no-op if the native module is unavailable. */
export async function logEvent(name, params) {
  if (!FREE_WITH_ADS) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const analytics = require('@react-native-firebase/analytics').default;
    await analytics().logEvent(name, params);
  } catch { /* analytics unavailable */ }
}

export async function initAds() {
  const m = mod(); if (!m || ready) return;
  logEvent('app_open_custom').catch(() => {});
  try {
    const { AdsConsent, AdsConsentStatus } = m;
    try {
      const info = await AdsConsent.requestInfoUpdate();
      if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) await AdsConsent.showForm();
    } catch { /* consent unavailable: continue with default ads */ }
    await m.default().initialize();
    ready = true; loadInterstitial(); loadAppOpen(); loadRewarded(); listeners.forEach((l) => l());
    let prev = AppState.currentState ?? 'active';
    AppState.addEventListener('change', (next) => {
      if (/inactive|background/.test(prev) && next === 'active' && appOpenLoaded && Date.now() - lastFullscreen > GAP_MS * 2) {
        lastFullscreen = Date.now(); try { appOpen.show(); } catch { /* ignore */ }
      }
      prev = next;
    });
  } catch { /* ads stay off until next launch */ }
}

/** Natural pause (end of a round / match): shows on every 3rd call and respects a 2 minute gap. */
export function maybeShowInterstitial() {
  if (!ready) return; pauses += 1;
  if (pauses % 3 !== 0 || !interLoaded || Date.now() - lastFullscreen < GAP_MS) return;
  lastFullscreen = Date.now(); try { inter.show(); } catch { /* ignore */ }
}

export function rewardedReady() { return ready && rewardedLoaded; }

/** Shows the rewarded ad. Resolves true when the user earned the reward. */
export function showRewarded(onReward) {
  const m = mod();
  if (!m || !ready || !rewardedLoaded || !rewarded) return Promise.resolve(false);
  return new Promise((resolve) => {
    let earned = false;
    const offEarned = rewarded.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => { earned = true; try { onReward(); } catch { /* ignore */ } });
    const offClosed = rewarded.addAdEventListener(m.AdEventType.CLOSED, () => {
      try { offEarned?.(); offClosed?.(); } catch { /* ignore */ }
      resolve(earned);
    });
    try { rewarded.show(); } catch { resolve(false); }
  });
}

export function BannerSlot() {
  const [, setTick] = useState(0);
  useEffect(() => { const l = () => setTick((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const m = mod(); if (!m || !ready) return null;
  const { BannerAd, BannerAdSize } = m;
  return <View style={{ alignItems: 'center' }}><BannerAd unitId={unit('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} /></View>;
}
