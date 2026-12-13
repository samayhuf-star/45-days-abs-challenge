import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PLANS, introTrialDays, toDisplayPlan, type DisplayPlan } from './plans';
import { LIFETIME_ID, SUBSCRIPTION_IDS, hasProEntitlement, ownsLifetime } from './entitlement';
import { trackPurchaseCompleted, trackPurchaseRestored, trackPurchaseStarted } from './analytics';

// Native StoreKit 2 through expo-iap. No third-party purchase backend.
// Prices shown in the paywall fall back to the USD amounts in lib/plans.ts until StoreKit
// returns a localized displayPrice. Pro = owning any of the four product ids (subscription active
// or the non-consumable lifetime).

export type LivePlan = DisplayPlan & { productId: string };
export type BuyResult = 'purchased' | 'cancelled' | 'pending' | 'unavailable' | 'error';

const PRO_CACHE_KEY = '@abs_challenge_pro';
const listeners = new Set<(isPro: boolean) => void>();
const emit = (isPro: boolean) => listeners.forEach((cb) => cb(isPro));

type Iap = typeof import('expo-iap');
let connecting: Promise<Iap | null> | null = null;
let connected: Iap | null = null;
let pendingBuy: { productId: string; resolve: (r: BuyResult) => void } | null = null;

function logErr(action: string, e: unknown) {
  console.log('[abs-iap]', `${action} failed`, (e as { message?: string })?.message);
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
    // The cache only helps the next cold start. The store result still stands.
  }
}

export function fallbackPlans(): LivePlan[] {
  return PLANS.map((def) => ({ ...toDisplayPlan(def, null, false, null, null), productId: def.productId }));
}

async function ownedProductIds(iap: Iap): Promise<string[]> {
  const purchases = await iap.getAvailablePurchases();
  return (purchases ?? []).map((p) => p.productId);
}

async function computePro(iap: Iap): Promise<boolean> {
  try {
    if (await iap.hasActiveSubscriptions(SUBSCRIPTION_IDS)) return true;
  } catch (e) {
    logErr('hasActiveSubscriptions', e);
  }
  return hasProEntitlement(await ownedProductIds(iap));
}

async function setPro(pro: boolean): Promise<boolean> {
  await writeCachedPro(pro);
  emit(pro);
  return pro;
}

/** Connect to StoreKit once and attach purchase listeners. Returns null on web / failure. */
export function initIAP(): Promise<Iap | null> {
  if (Platform.OS === 'web') return Promise.resolve(null);
  if (connected) return Promise.resolve(connected);
  if (connecting) return connecting;
  connecting = (async () => {
    try {
      const iap = await import('expo-iap');
      if (!(await iap.initConnection())) return null;
      iap.purchaseUpdatedListener((purchase) => {
        void (async () => {
          try {
            await iap.finishTransaction({ purchase, isConsumable: false });
          } catch (e) {
            logErr('finishTransaction', e);
          }
          const owns = hasProEntitlement([purchase.productId]);
          const pro = owns || (await computePro(iap).catch(() => false));
          await setPro(pro);
          if (pendingBuy && pendingBuy.productId === purchase.productId) {
            pendingBuy.resolve(pro ? 'purchased' : 'error');
            pendingBuy = null;
          }
        })();
      });
      iap.purchaseErrorListener((err) => {
        if (!pendingBuy) return;
        const code = String((err as { code?: unknown })?.code ?? '');
        pendingBuy.resolve(/cancel/i.test(code) ? 'cancelled' : /defer|pending/i.test(code) ? 'pending' : 'error');
        pendingBuy = null;
      });
      connected = iap;
      return iap;
    } catch (e) {
      logErr('initConnection', e);
      return null;
    } finally {
      connecting = null;
    }
  })();
  return connecting;
}

export async function loadPlans(): Promise<LivePlan[]> {
  const iap = await initIAP();
  if (!iap) return fallbackPlans();
  try {
    const [subs, life] = await Promise.all([
      iap.fetchProducts({ skus: SUBSCRIPTION_IDS, type: 'subs' }),
      iap.fetchProducts({ skus: [LIFETIME_ID], type: 'in-app' }),
    ]);
    const byId = new Map<string, any>();
    for (const p of [...(subs ?? []), ...(life ?? [])]) byId.set(p.id, p);
    return PLANS.map((def) => {
      const product = byId.get(def.productId);
      let liveDays: number | null = null;
      if (product && def.kind !== 'lifetime' && product.introductoryPricePaymentModeIOS === 'free-trial') {
        liveDays = introTrialDays({
          price: 0,
          periodUnit: product.introductoryPriceSubscriptionPeriodIOS,
          periodNumberOfUnits: Number(product.introductoryPriceNumberOfPeriodsIOS) || 1,
          cycles: 1,
        });
      }
      return {
        ...toDisplayPlan(def, product?.displayPrice, !!product, liveDays, null),
        productId: def.productId,
      };
    });
  } catch (e) {
    logErr('fetchProducts', e);
    return fallbackPlans();
  }
}

export async function refreshEntitlements(): Promise<boolean> {
  const cached = await readCachedPro();
  const iap = await initIAP();
  if (!iap) return cached;
  try {
    return await setPro(await computePro(iap));
  } catch (e) {
    logErr('refreshEntitlements', e);
    return cached;
  }
}

export function onEntitlementChange(cb: (isPro: boolean) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export async function buy(plan: LivePlan): Promise<BuyResult> {
  const iap = await initIAP();
  if (!iap) return 'unavailable';
  trackPurchaseStarted(plan.productId);
  const type = plan.kind === 'lifetime' ? 'in-app' : 'subs';
  const result = await new Promise<BuyResult>((resolve) => {
    const timer = setTimeout(() => {
      if (pendingBuy) {
        pendingBuy = null;
        resolve('error');
      }
    }, 180_000);
    pendingBuy = {
      productId: plan.productId,
      resolve: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
    };
    iap
      .requestPurchase({ type, request: { apple: { sku: plan.productId }, google: { skus: [plan.productId] } } })
      .catch((e) => {
        logErr('requestPurchase', e);
        pendingBuy?.resolve('error');
        pendingBuy = null;
      });
  });
  if (result === 'purchased') trackPurchaseCompleted(plan.productId);
  return result;
}

export async function restore(): Promise<'restored' | 'none' | 'unavailable'> {
  const iap = await initIAP();
  if (!iap) return 'unavailable';
  try {
    await iap.restorePurchases();
    const pro = await setPro(await computePro(iap));
    if (pro) trackPurchaseRestored();
    return pro ? 'restored' : 'none';
  } catch (e) {
    logErr('restore', e);
    return 'unavailable';
  }
}

export async function manageSubscription(): Promise<void> {
  try {
    const iap = await initIAP();
    if (iap && Platform.OS === 'ios') {
      await iap.showManageSubscriptionsIOS();
      return;
    }
  } catch (e) {
    logErr('manageSubscription', e);
  }
  Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
}

/** True when the active unlock is the one-time lifetime purchase (no expiry). */
export async function hasLifetime(): Promise<boolean> {
  const iap = await initIAP();
  if (!iap) return false;
  try {
    return ownsLifetime(await ownedProductIds(iap));
  } catch {
    return false;
  }
}

/** Open the paywall. `placement` is logged to analytics. Resolves with the Pro status once it closes. */
export async function showPaywall(placement: import('./analytics').PaywallPlacement = 'unknown'): Promise<boolean> {
  const { showPaywallModal } = await import('./PaywallHost');
  try {
    await showPaywallModal(placement);
  } catch {
    /* ignore */
  }
  return refreshEntitlements();
}
