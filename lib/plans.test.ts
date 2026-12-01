import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveOneSignalAppId } from './onesignalAppId.ts';
import {
  PLANS,
  ctaLabel,
  purchaseSummary,
  introTrialDays,
  nextPhase,
  onboardingFlagsBeforeRefresh,
  phaseTrialDays,
  storeTrialDays,
  packageMatchesPlan,
  planDetail,
  purchaseDisclosure,
  resolveTrialDays,
  toDisplayPlan,
} from './plans.ts';

test('catalog has four plans with the locked fallback prices', () => {
  assert.deepEqual(
    PLANS.map((plan) => [plan.kind, plan.fallbackPrice, plan.fallbackTrialDays]),
    [
      ['weekly', '$2.99', 7],
      ['monthly', '$5.99', 7],
      ['yearly', '$29.99', 7],
      ['lifetime', '$39.99', 0],
    ],
  );
  assert.deepEqual(
    PLANS.map((plan) => plan.productId),
    [
      'com.momentum.abs45.weekly',
      'com.momentum.abs45.monthly',
      'com.momentum.abs45.yearly',
      'com.momentum.abs45.lifetime',
    ],
  );
});

test('fallback display copy uses a 7-day trial on subscriptions and not on lifetime', () => {
  const shown = PLANS.map((def) => toDisplayPlan(def, null, false, null, null));
  assert.equal(planDetail(shown[0]), '7-day free trial, then $2.99/week. Auto-renews until cancelled.');
  assert.equal(planDetail(shown[1]), '7-day free trial, then $5.99/month. Auto-renews until cancelled.');
  assert.equal(planDetail(shown[2]), '7-day free trial, then $29.99/year. Auto-renews until cancelled.');
  assert.equal(planDetail(shown[3]), '$39.99 one-time. No subscription and no free trial.');
  assert.equal(ctaLabel(shown[2]), 'Start 7-day free trial');
  assert.equal(ctaLabel(shown[3]), 'Continue for $39.99');
  assert.match(purchaseSummary(shown[0]), /7-day free trial, then \$2\.99 per 1 week/);
  assert.match(purchaseSummary(shown[0]), /at least 24 hours/);
  assert.match(purchaseSummary(shown[3]), /does not auto-renew/);
});

test('live localized prices replace fallbacks and the store trial length is kept', () => {
  const yearly = PLANS[2];
  const shown = toDisplayPlan(yearly, '€29,99', true, 7, 'eligible');
  assert.equal(shown.price, '€29,99');
  assert.equal(shown.trialDays, 7);
  assert.match(planDetail(shown), /7-day free trial, then €29,99\/year/);
  const disclosure = purchaseDisclosure(shown);
  assert.match(disclosure, /7-day free trial/);
  assert.match(disclosure, /€29,99 per 1 year/);
  assert.match(disclosure, /at least 24 hours/);
  assert.match(disclosure, /Apple ID/);
  assert.doesNotMatch(purchaseDisclosure(shown, 'Google Play'), /Apple ID/);
  assert.match(purchaseDisclosure(shown, 'Google Play'), /Google Play/);
});

test('a live product with no free trial does not claim 7 days', () => {
  const weekly = PLANS[0];
  const shown = toDisplayPlan(weekly, '$2.99', true, null, 'none');
  assert.equal(shown.trialDays, 0);
  assert.match(planDetail(shown), /No free trial/);
  assert.equal(ctaLabel(shown), 'Subscribe for $2.99/week');
});

test('ineligible subscribers do not see a trial even if the product has one', () => {
  assert.equal(
    resolveTrialDays({
      kind: 'monthly',
      fallbackTrialDays: 7,
      hasLiveProduct: true,
      liveTrialDays: 7,
      eligibility: 'ineligible',
    }),
    0,
  );
});

test('intro price parser only counts a free trial', () => {
  assert.equal(introTrialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 }), 7);
  assert.equal(introTrialDays({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 }), 7);
  assert.equal(introTrialDays({ price: 1.99, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 }), null);
  assert.equal(introTrialDays(null), null);
});

test('Google Play free phase counts when introPrice is missing', () => {
  const weeklyFree = {
    billingPeriod: { unit: 'WEEK', value: 1 },
    billingCycleCount: 1,
  };
  assert.equal(phaseTrialDays(weeklyFree), 7);
  const product = {
    introPrice: null,
    defaultOption: { freePhase: weeklyFree },
    subscriptionOptions: [{ freePhase: { billingPeriod: { unit: 'DAY', value: 3 }, billingCycleCount: 1 } }],
  };
  assert.equal(storeTrialDays(product), 7);
  assert.equal(
    storeTrialDays({
      introPrice: null,
      defaultOption: { freePhase: null },
      subscriptionOptions: [{ freePhase: weeklyFree }],
    }),
    null,
  );
  assert.equal(
    storeTrialDays({
      introPrice: null,
      defaultOption: null,
      subscriptionOptions: [{ freePhase: { billingPeriod: { unit: 'DAY', value: 7 }, billingCycleCount: null } }],
    }),
    7,
  );
  const shown = toDisplayPlan(PLANS[0], '₹249.00', true, storeTrialDays(product), null);
  assert.equal(shown.trialDays, 7);
  assert.match(planDetail(shown), /7-day free trial, then ₹249.00\/week/);
});

test('onboarding marks the paywall pending before a store refresh for non-Pro users', () => {
  assert.deepEqual(onboardingFlagsBeforeRefresh(false), { onboarding: 'yes', paywallPending: true });
  assert.deepEqual(onboardingFlagsBeforeRefresh(true), { onboarding: 'yes', paywallPending: false });
});

test('packages map by product id, RevenueCat package id, and package type', () => {
  const weekly = PLANS[0];
  const yearly = PLANS[2];
  assert.equal(packageMatchesPlan(weekly, 'custom', 'com.momentum.abs45.weekly', 'UNKNOWN'), true);
  assert.equal(packageMatchesPlan(weekly, '$rc_weekly', 'other.weekly', null), true);
  assert.equal(packageMatchesPlan(yearly, 'annual', 'other.yearly', null), true);
  assert.equal(packageMatchesPlan(yearly, '$rc_annual', 'other', 'MONTHLY'), true);
  assert.equal(packageMatchesPlan(weekly, 'monthly', 'other.monthly', 'MONTHLY'), false);
});

test('paywall follows onboarding for non-Pro users and is skipped for Pro', () => {
  assert.equal(nextPhase({ onboardingDone: false, paywallPending: false, isPro: false }), 'onboarding');
  assert.equal(nextPhase({ onboardingDone: true, paywallPending: true, isPro: false }), 'paywall');
  assert.equal(nextPhase({ onboardingDone: true, paywallPending: true, isPro: true }), 'main');
  assert.equal(nextPhase({ onboardingDone: true, paywallPending: false, isPro: false }), 'main');
});

test('OneSignal App ID no-ops when missing or PENDING and prefers a real env id', () => {
  assert.equal(resolveOneSignalAppId(undefined, undefined), null);
  assert.equal(resolveOneSignalAppId('  ', 'PENDING'), null);
  assert.equal(resolveOneSignalAppId('PENDING', 'real-from-extra'), null);
  assert.equal(resolveOneSignalAppId(' pending ', undefined), null);
  assert.equal(resolveOneSignalAppId(undefined, 'PENDING'), null);
  assert.equal(resolveOneSignalAppId(undefined, '  abc-123  '), 'abc-123');
  assert.equal(resolveOneSignalAppId('  env-id  ', 'PENDING'), 'env-id');
});
