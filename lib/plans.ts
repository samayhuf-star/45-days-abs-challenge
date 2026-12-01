// Pricing and paywall copy. No native imports so this stays testable.
// Live store prices replace the USD fallbacks when RevenueCat returns them.

export type PlanKind = 'weekly' | 'monthly' | 'yearly' | 'lifetime';
export type PlanPeriod = 'week' | 'month' | 'year';

export type PlanDef = {
  kind: PlanKind;
  productId: string;
  label: string;
  period: PlanPeriod | null;
  /** Length shown next to the price, for example "1 week". */
  lengthLabel: string;
  fallbackPrice: string;
  fallbackTrialDays: number;
  /** RevenueCat package identifiers this plan maps to. */
  packageIds: string[];
};

export const BUNDLE_ID = 'com.momentum.abs45';

export const PRIVACY_URL = 'https://samayhuf-star.github.io/45-days-abs-challenge/privacy/';
/** Apple's standard EULA. Required on the paywall for auto-renewing subscriptions. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export const ONBOARDING_DONE_KEY = '@abs_challenge_onboarding_done';
export const PAYWALL_PENDING_KEY = '@abs_challenge_paywall_pending';
export const ONBOARDING_ANSWERS_KEY = '@abs_challenge_onboarding_answers';

export const PLANS: PlanDef[] = [
  {
    kind: 'weekly',
    productId: `${BUNDLE_ID}.weekly`,
    label: 'Weekly',
    period: 'week',
    lengthLabel: '1 week',
    fallbackPrice: '$2.99',
    fallbackTrialDays: 7,
    packageIds: ['$rc_weekly', 'weekly'],
  },
  {
    kind: 'monthly',
    productId: `${BUNDLE_ID}.monthly`,
    label: 'Monthly',
    period: 'month',
    lengthLabel: '1 month',
    fallbackPrice: '$5.99',
    fallbackTrialDays: 7,
    packageIds: ['$rc_monthly', 'monthly'],
  },
  {
    kind: 'yearly',
    productId: `${BUNDLE_ID}.yearly`,
    label: 'Yearly',
    period: 'year',
    lengthLabel: '1 year',
    fallbackPrice: '$29.99',
    fallbackTrialDays: 7,
    packageIds: ['$rc_annual', '$rc_yearly', 'yearly', 'annual'],
  },
  {
    kind: 'lifetime',
    productId: `${BUNDLE_ID}.lifetime`,
    label: 'Lifetime',
    period: null,
    lengthLabel: 'one-time',
    fallbackPrice: '$39.99',
    fallbackTrialDays: 0,
    packageIds: ['$rc_lifetime', 'lifetime'],
  },
];

const PACKAGE_KIND: Record<string, PlanKind> = {
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  ANNUAL: 'yearly',
  LIFETIME: 'lifetime',
};

export type TrialEligibility = 'unknown' | 'eligible' | 'ineligible' | 'none';

export type IntroPriceLike = {
  price: number;
  periodUnit?: string | null;
  periodNumberOfUnits?: number | null;
  cycles?: number | null;
} | null | undefined;

const UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

/** Free-trial length reported by the store, or null when the intro is missing or not free. */
export function introTrialDays(intro: IntroPriceLike): number | null {
  if (!intro || intro.price !== 0) return null;
  return periodToDays(intro.periodUnit, intro.periodNumberOfUnits, intro.cycles);
}

export type PhaseLike = {
  billingPeriod?: { unit?: string | null; value?: number | null } | null;
  billingCycleCount?: number | null;
} | null | undefined;

export type StoreTrialSource = {
  introPrice?: IntroPriceLike;
  /** Google Play default offer. Purchases use this option. */
  defaultOption?: { freePhase?: PhaseLike } | null;
  /** Other Play offers. Used only when the product has no default option yet. */
  subscriptionOptions?: Array<{ freePhase?: PhaseLike } | null> | null;
};

function periodToDays(
  unit: string | null | undefined,
  units: number | null | undefined,
  cycles: number | null | undefined,
): number | null {
  const per = UNIT_DAYS[(unit ?? '').toUpperCase()] ?? 0;
  if (!per) return null;
  const unitCount = units && units > 0 ? units : 1;
  const cycleCount = cycles && cycles > 0 ? cycles : 1;
  const days = per * unitCount * cycleCount;
  return days > 0 ? days : null;
}

/** Length of a Google Play free phase. freePhase is already the zero-price phase. */
export function phaseTrialDays(phase: PhaseLike): number | null {
  if (!phase?.billingPeriod) return null;
  return periodToDays(phase.billingPeriod.unit, phase.billingPeriod.value, phase.billingCycleCount);
}

/**
 * Trial length from a live store product.
 * iOS reports it on introPrice. Google Play usually reports it on defaultOption.freePhase.
 */
export function storeTrialDays(product: StoreTrialSource | null | undefined): number | null {
  if (!product) return null;
  const fromIntro = introTrialDays(product.introPrice);
  if (fromIntro) return fromIntro;
  if (product.defaultOption) return phaseTrialDays(product.defaultOption.freePhase);
  for (const option of product.subscriptionOptions ?? []) {
    const days = phaseTrialDays(option?.freePhase);
    if (days) return days;
  }
  return null;
}

/** Flags that must be saved before any store call, so a kill cannot skip the paywall. */
export function onboardingFlagsBeforeRefresh(alreadyPro: boolean): { onboarding: 'yes'; paywallPending: boolean } {
  return { onboarding: 'yes', paywallPending: !alreadyPro };
}

export function resolveTrialDays(input: {
  kind: PlanKind;
  fallbackTrialDays: number;
  hasLiveProduct: boolean;
  liveTrialDays: number | null;
  eligibility: TrialEligibility | null;
}): number {
  if (input.kind === 'lifetime') return 0;
  if (input.eligibility === 'ineligible' || input.eligibility === 'none') return 0;
  if (input.hasLiveProduct) {
    return input.liveTrialDays && input.liveTrialDays > 0 ? input.liveTrialDays : 0;
  }
  return input.fallbackTrialDays;
}

export type DisplayPlan = {
  kind: PlanKind;
  label: string;
  period: PlanPeriod | null;
  lengthLabel: string;
  price: string;
  trialDays: number;
};

export function toDisplayPlan(
  def: PlanDef,
  livePrice: string | null | undefined,
  hasLiveProduct: boolean,
  liveTrialDays: number | null,
  eligibility: TrialEligibility | null,
): DisplayPlan {
  const price = (livePrice ?? '').trim() || def.fallbackPrice;
  return {
    kind: def.kind,
    label: def.label,
    period: def.period,
    lengthLabel: def.lengthLabel,
    price,
    trialDays: resolveTrialDays({
      kind: def.kind,
      fallbackTrialDays: def.fallbackTrialDays,
      hasLiveProduct,
      liveTrialDays,
      eligibility,
    }),
  };
}

export function packageMatchesPlan(
  def: PlanDef,
  packageId: string,
  productId: string,
  packageType?: string | null,
): boolean {
  if (productId === def.productId) return true;
  const pkg = packageId.trim().toLowerCase();
  if (def.packageIds.some((id) => id.toLowerCase() === pkg)) return true;
  if (packageType && PACKAGE_KIND[packageType] === def.kind) return true;
  return false;
}

export function trialPhrase(days: number): string | null {
  if (days <= 0) return null;
  return days === 1 ? '1-day free trial' : `${days}-day free trial`;
}

/** Line under a plan title. Subscriptions name the trial, price, and that they auto-renew. */
export function planDetail(plan: DisplayPlan): string {
  if (plan.kind === 'lifetime') {
    return `${plan.price} one-time. No subscription and no free trial.`;
  }
  const period = plan.period ?? 'period';
  const trial = trialPhrase(plan.trialDays);
  if (trial) {
    return `${trial}, then ${plan.price}/${period}. Auto-renews until cancelled.`;
  }
  return `${plan.price}/${period}. Auto-renews until cancelled. No free trial.`;
}

export function ctaLabel(plan: DisplayPlan): string {
  if (plan.kind === 'lifetime') return `Continue for ${plan.price}`;
  if (plan.trialDays > 0) return `Start ${plan.trialDays}-day free trial`;
  return `Subscribe for ${plan.price}/${plan.period}`;
}

/**
 * Disclosure shown with the purchase button. Covers trial length, price, period,
 * Apple ID billing, and auto-renewal cancellation (App Review 3.1.2).
 */
/** Short line kept next to the purchase button. The full paragraph is purchaseDisclosure. */
export function purchaseSummary(plan: DisplayPlan, store: 'Apple ID' | 'Google Play' = 'Apple ID'): string {
  if (plan.kind === 'lifetime') {
    return `${plan.price} one-time purchase. It does not auto-renew. Payment is charged to your ${store}.`;
  }
  const trial = plan.trialDays > 0
    ? `${plan.trialDays}-day free trial, then ${plan.price} per ${plan.lengthLabel}.`
    : `${plan.price} per ${plan.lengthLabel}. No free trial.`;
  return `${trial} Auto-renews unless you cancel at least 24 hours before the period ends. Payment is charged to your ${store}.`;
}

export function purchaseDisclosure(plan: DisplayPlan, store: 'Apple ID' | 'Google Play' = 'Apple ID'): string {
  if (plan.kind === 'lifetime') {
    return [
      `${plan.label} is a one-time purchase of ${plan.price}.`,
      'It does not renew and does not include a free trial.',
      `Payment is charged to your ${store}.`,
      'Weekly, Monthly, and Yearly are auto-renewing subscriptions. Those renew unless you cancel at least 24 hours before the current period ends.',
    ].join(' ');
  }
  const trial = plan.trialDays > 0
    ? `${plan.label} includes a ${plan.trialDays}-day free trial for eligible new subscribers. After the trial, the subscription continues at ${plan.price} per ${plan.period} unless you cancel at least 24 hours before the trial ends. Any unused portion of a free trial is forfeited when you buy a different plan.`
    : `${plan.label} does not include a free trial for this ${store}.`;
  return [
    trial,
    `45 Days Abs Challenge Pro (${plan.label}) is ${plan.price} per ${plan.lengthLabel}.`,
    `Payment is charged to your ${store} account at confirmation of purchase.`,
    'The subscription renews automatically unless you cancel at least 24 hours before the end of the current period. Your account is charged for renewal within 24 hours before the period ends.',
    'Lifetime, if you choose it, is a one-time purchase and does not renew.',
    `Manage or cancel anytime in your ${store} subscription settings.`,
  ].join(' ');
}

export type AppPhase = 'onboarding' | 'paywall' | 'main';

/** Where to land after launch. Paywall shows only once onboarding is finished and Pro is not active. */
export function nextPhase(input: {
  onboardingDone: boolean;
  paywallPending: boolean;
  isPro: boolean;
}): AppPhase {
  if (!input.onboardingDone) return 'onboarding';
  if (!input.isPro && input.paywallPending) return 'paywall';
  return 'main';
}
