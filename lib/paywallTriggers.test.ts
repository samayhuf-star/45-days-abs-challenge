import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, shouldShowDailyPaywall, shouldShowKeyActionPaywall } from './paywallTriggers.ts';
import { hasProEntitlement, ownsLifetime } from './entitlement.ts';

const now = new Date(2026, 11, 13, 10);
test('daily paywall once per day, never for Pro or right after onboarding', () => {
  assert.equal(shouldShowDailyPaywall({ isPro: false, lastShownDay: null, now, onboardingJustFinished: false }), true);
  assert.equal(shouldShowDailyPaywall({ isPro: false, lastShownDay: dayKey(now), now, onboardingJustFinished: false }), false);
  assert.equal(shouldShowDailyPaywall({ isPro: true, lastShownDay: null, now, onboardingJustFinished: false }), false);
  assert.equal(shouldShowDailyPaywall({ isPro: false, lastShownDay: null, now, onboardingJustFinished: true }), false);
});

test('key-action paywall every 3 actions for free users', () => {
  assert.equal(shouldShowKeyActionPaywall({ isPro: false, keyActions: 2, lastShownAtAction: 0 }), false);
  assert.equal(shouldShowKeyActionPaywall({ isPro: false, keyActions: 3, lastShownAtAction: 0 }), true);
  assert.equal(shouldShowKeyActionPaywall({ isPro: false, keyActions: 5, lastShownAtAction: 3 }), false);
  assert.equal(shouldShowKeyActionPaywall({ isPro: true, keyActions: 9, lastShownAtAction: 0 }), false);
});

test('entitlement from owned product ids', () => {
  assert.equal(hasProEntitlement(['com.momentum.abs45.weekly']), true);
  assert.equal(hasProEntitlement(['other']), false);
  assert.equal(ownsLifetime(['com.momentum.abs45.lifetime']), true);
});
