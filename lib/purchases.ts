import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PRODUCT_CATEGORY,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';
import {
  PLANS,
  packageMatchesPlan,
  storeTrialDays,
  toDisplayPlan,
  type DisplayPlan,
  type PlanDef,
  type TrialEligibility,
} from './plans';

// RevenueCat mapping for the four plans. Prices shown in the paywall fall back to the
// USD amounts in lib/plans.ts until the store returns a localized priceString.
// Public SDK keys: EXPO_PUBLIC_RC_IOS_KEY / EXPO_PUBLIC_RC_ANDROID_KEY.
// Any active entitlement counts as Pro (the entitlement id can be "pro" or another name).

export type LivePlan = DisplayPlan & {
  productId: string;
  pkg: PurchasesPackage | null;
  storeProduct: PurchasesStoreProduct | null;
};

export type BuyResult = 'purchased' | 'cancelled' | 'pending' | 'unavailable' | 'error';

const PRO_CACHE_KEY = '@abs_challenge_pro';
let configured = false;
const listeners = new Set<(isPro: boolean) => void>();

const emit = (isPro: boolean) => listeners.forEach((cb) => cb(isPro));

function isPremium(info: CustomerInfo | null | undefined): boolean {
  return !!info && Object.keys(info.entitlements.active).length > 0;
}

function apiKey(): string | undefined {
  const raw = Platform.OS === 'android'
    ? process.env.EXPO_PUBLIC_RC_ANDROID_KEY
    : process.env.EXPO_PUBLIC_RC_IOS_KEY;
  const key = (raw ?? '').trim();
  if (!key || key.toUpperCase() === 'PENDING') return undefined;
  return key;
}

function logErr(action: string, e: unknown) {
  const err = e as { code?: unknown; message?: string };
  console.log('[abs-iap]', `${action} failed`, { code: err?.code, message: err?.message });
}

async function readCachedPro(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PRO_CACHE_KEY)) === 'yes';
  } catch {
    return false;
  }
}

async function writeCachedPro(isPro: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(PRO_CACHE_KEY, isPro ? 'yes' : 'no');
  } catch {
    // Cache is a convenience for the next launch. The store result still stands.
  }
}

export function fallbackPlans(): LivePlan[] {
  return PLANS.map((def) => ({
    ...toDisplayPlan(def, null, false, null, null),
    productId: def.productId,
    pkg: null,
    storeProduct: null,
  }));
}

export async function initIAP(): Promise<boolean> {
  if (configured) return true;
  if (Platform.OS === 'web') return false;
  const key = apiKey();
  if (!key) return false;
  try {
    Purchases.configure({ apiKey: key });
    Purchases.addCustomerInfoUpdateListener((info) => {
      const pro = isPremium(info);
      writeCachedPro(pro);
      emit(pro);
    });
    configured = true;
    return true;
  } catch (e) {
    logErr('configure', e);
    return false;
  }
}

function takePackage(packages: PurchasesPackage[], def: PlanDef): PurchasesPackage | undefined {
  // Product id wins, then the RevenueCat package identifier, then the standard package type.
  const byProduct = packages.findIndex((pkg) => pkg.product?.identifier === def.productId);
  if (byProduct >= 0) return packages.splice(byProduct, 1)[0];
  const byPackageId = packages.findIndex((pkg) =>
    def.packageIds.some((id) => id.toLowerCase() === pkg.identifier.trim().toLowerCase()),
  );
  if (byPackageId >= 0) return packages.splice(byPackageId, 1)[0];
  const byType = packages.findIndex((pkg) => {
    const productId = pkg.product?.identifier ?? '';
    const belongsToOtherPlan = PLANS.some((other) => other.productId === productId && other.kind !== def.kind);
    if (belongsToOtherPlan) return false;
    return packageMatchesPlan(def, '', productId, pkg.packageType);
  });
  if (byType >= 0) return packages.splice(byType, 1)[0];
  return undefined;
}

function eligibilityFromStatus(status: number | undefined): TrialEligibility {
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE) return 'ineligible';
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) return 'none';
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) return 'eligible';
  return 'unknown';
}

async function loadEligibility(productIds: string[]): Promise<Record<string, TrialEligibility>> {
  const result: Record<string, TrialEligibility> = {};
  if (Platform.OS !== 'ios' || productIds.length === 0) return result;
  try {
    const map = await Purchases.checkTrialOrIntroductoryPriceEligibility(productIds);
    for (const id of productIds) {
      result[id] = eligibilityFromStatus(map?.[id]?.status);
    }
  } catch (e) {
    logErr('checkTrialEligibility', e);
  }
  return result;
}

export async function loadPlans(): Promise<LivePlan[]> {
  if (!(await initIAP())) return fallbackPlans();

  const pool: PurchasesPackage[] = [];
  try {
    const offerings = await Purchases.getOfferings();
    const seen = new Set<PurchasesPackage>();
    const add = (list: PurchasesPackage[] | undefined) => {
      for (const pkg of list ?? []) {
        if (seen.has(pkg)) continue;
        seen.add(pkg);
        pool.push(pkg);
      }
    };
    add(offerings.current?.availablePackages);
    for (const offering of Object.values(offerings.all ?? {})) add(offering.availablePackages);
  } catch (e) {
    logErr('getOfferings', e);
  }

  const matched = new Map<PlanDef, PurchasesPackage>();
  const remaining = [...pool];
  for (const def of PLANS) {
    const pkg = takePackage(remaining, def);
    if (pkg) matched.set(def, pkg);
  }

  const products = new Map<string, PurchasesStoreProduct>();
  for (const pkg of matched.values()) {
    if (pkg.product?.identifier) products.set(pkg.product.identifier, pkg.product);
  }

  const missing = PLANS.filter((def) => !matched.has(def));
  if (missing.length) {
    try {
      const subIds = missing.filter((def) => def.kind !== 'lifetime').map((def) => def.productId);
      const lifeIds = missing.filter((def) => def.kind === 'lifetime').map((def) => def.productId);
      const [subs, life] = await Promise.all([
        subIds.length ? Purchases.getProducts(subIds, PRODUCT_CATEGORY.SUBSCRIPTION) : Promise.resolve([]),
        lifeIds.length ? Purchases.getProducts(lifeIds, PRODUCT_CATEGORY.NON_SUBSCRIPTION) : Promise.resolve([]),
      ]);
      for (const product of [...subs, ...life]) products.set(product.identifier, product);
    } catch (e) {
      logErr('getProducts', e);
    }
  }

  const eligibility = await loadEligibility(
    PLANS.filter((def) => def.kind !== 'lifetime').map((def) => def.productId),
  );

  return PLANS.map((def) => {
    const pkg = matched.get(def) ?? null;
    const product = pkg?.product ?? products.get(def.productId) ?? null;
    const hasLive = !!product;
    const liveDays = product ? storeTrialDays(product) : null;
    return {
      ...toDisplayPlan(def, product?.priceString, hasLive, liveDays, eligibility[def.productId] ?? null),
      productId: def.productId,
      pkg,
      storeProduct: product,
    };
  });
}

export async function refreshEntitlements(): Promise<boolean> {
  const cached = await readCachedPro();
  if (!(await initIAP())) return cached;
  try {
    const pro = isPremium(await Purchases.getCustomerInfo());
    await writeCachedPro(pro);
    emit(pro);
    return pro;
  } catch (e) {
    logErr('getCustomerInfo', e);
    return cached;
  }
}

export function onEntitlementChange(cb: (isPro: boolean) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function buy(plan: LivePlan): Promise<BuyResult> {
  if (!(await initIAP())) return 'unavailable';
  if (!plan.pkg && !plan.storeProduct) return 'unavailable';
  try {
    const result = plan.pkg
      ? await Purchases.purchasePackage(plan.pkg)
      : await Purchases.purchaseStoreProduct(plan.storeProduct!);
    const pro = isPremium(result.customerInfo);
    await writeCachedPro(pro);
    emit(pro);
    return pro ? 'purchased' : 'error';
  } catch (e) {
    const err = e as { userCancelled?: boolean; code?: string };
    if (err?.userCancelled || err?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    if (err?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
    if (err?.code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
      return (await refreshEntitlements()) ? 'purchased' : 'error';
    }
    logErr('purchase', e);
    return 'error';
  }
}

export async function restore(): Promise<'restored' | 'none' | 'unavailable'> {
  if (!(await initIAP())) return 'unavailable';
  try {
    const pro = isPremium(await Purchases.restorePurchases());
    await writeCachedPro(pro);
    emit(pro);
    return pro ? 'restored' : 'none';
  } catch (e) {
    logErr('restore', e);
    return 'unavailable';
  }
}

export async function manageSubscription(): Promise<void> {
  const url = Platform.OS === 'android'
    ? 'https://play.google.com/store/account/subscriptions'
    : 'https://apps.apple.com/account/subscriptions';
  try {
    await Linking.openURL(url);
  } catch (e) {
    logErr('manageSubscription', e);
  }
}

// RevenueCat's own paywall (lib/PaywallHost). Offering "default" (new users): weekly, monthly,
// annual with a 7-day free trial. Offering "upgrade" (Settings, paying users only): adds lifetime.
export const UPGRADE_OFFERING = 'upgrade';
export async function showPaywall(upgrade = false): Promise<boolean> {
  const { showPaywallModal } = await import('./PaywallHost');
  let offering: any;
  if (await initIAP()) {
    try {
      const o = await Purchases.getOfferings();
      offering = upgrade ? o.all[UPGRADE_OFFERING] ?? o.current : o.current;
    } catch (e) {
      logErr('getOfferings', e);
    }
  }
  try { await showPaywallModal(offering ?? undefined); } catch { /* ignore */ }
  return refreshEntitlements();
}

/** True when the active unlock is the one-time lifetime purchase (no expiry). */
export async function hasLifetime(): Promise<boolean> {
  if (!(await initIAP())) return false;
  try {
    const active = (await Purchases.getCustomerInfo()).entitlements.active;
    return Object.values(active).some((e) => !e.expirationDate);
  } catch {
    return false;
  }
}
