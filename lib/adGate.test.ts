import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canOfferRewarded, canShowAppOpen, canShowFullscreenAd, canShowInterstitial,
  DEFAULT_AD_CAPS, isRewardUnlockActive, shouldShowAds, shouldShowBanner,
} from './adGate.ts';

const MIN = 60_000;
const base = {
  entitled: false, onboarding: false, paywallVisible: false, lastPaywallClosedAt: null,
  lastFullscreenAt: null, shownThisSession: 0, now: 10_000_000,
};

test('default caps: 1 per 3 minutes, 3 per session, 60s after paywall, 24h reward', () => {
  assert.equal(DEFAULT_AD_CAPS.fullscreenMinIntervalMs, 3 * MIN);
  assert.equal(DEFAULT_AD_CAPS.fullscreenMaxPerSession, 3);
  assert.equal(DEFAULT_AD_CAPS.postPaywallQuietMs, MIN);
  assert.equal(DEFAULT_AD_CAPS.rewardUnlockMs, 24 * 60 * MIN);
});

test('subscribers never see ads', () => {
  assert.equal(shouldShowAds(true), false);
  assert.equal(canShowFullscreenAd({ ...base, entitled: true }), false);
  assert.equal(shouldShowBanner({ entitled: true, tab: 'home' }), false);
  assert.equal(canOfferRewarded({ entitled: true, onboarding: false, paywallVisible: false }), false);
});

test('no full-screen ad during onboarding or while a paywall is visible', () => {
  assert.equal(canShowFullscreenAd({ ...base, onboarding: true }), false);
  assert.equal(canShowFullscreenAd({ ...base, paywallVisible: true }), false);
  assert.equal(canOfferRewarded({ entitled: false, onboarding: true, paywallVisible: false }), false);
});

test('60s quiet period after a paywall closes', () => {
  assert.equal(canShowFullscreenAd({ ...base, lastPaywallClosedAt: base.now - 59_000 }), false);
  assert.equal(canShowFullscreenAd({ ...base, lastPaywallClosedAt: base.now - 60_000 }), true);
});

test('max 1 full-screen ad per 3 minutes', () => {
  assert.equal(canShowFullscreenAd({ ...base, lastFullscreenAt: base.now - 179_000, shownThisSession: 1 }), false);
  assert.equal(canShowFullscreenAd({ ...base, lastFullscreenAt: base.now - 180_000, shownThisSession: 1 }), true);
});

test('max 3 full-screen ads per session', () => {
  assert.equal(canShowFullscreenAd({ ...base, shownThisSession: 2 }), true);
  assert.equal(canShowFullscreenAd({ ...base, shownThisSession: 3 }), false);
});

test('remote caps override the defaults', () => {
  const caps = { fullscreenMaxPerSession: 1 };
  assert.equal(canShowFullscreenAd({ ...base, shownThisSession: 1, caps }), false);
});

test('no app-open ad on first launch; interstitial not in first session', () => {
  assert.equal(canShowAppOpen({ ...base, isFirstLaunch: true }), false);
  assert.equal(canShowAppOpen({ ...base, isFirstLaunch: false }), true);
  assert.equal(canShowInterstitial({ entitled: false, isFirstSession: true, lastInterstitialAt: null, now: base.now }), false);
  assert.equal(canShowInterstitial({ entitled: false, isFirstSession: false, lastInterstitialAt: null, now: base.now }), true);
});

test('rewarded unlock lasts until the expiry time', () => {
  assert.equal(isRewardUnlockActive(null, 5), false);
  assert.equal(isRewardUnlockActive(100, 99), true);
  assert.equal(isRewardUnlockActive(100, 100), false);
});
