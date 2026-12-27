// Pure helpers for Pro status. No native imports so this stays testable.
import { PLANS } from './plans.ts';

export const SUBSCRIPTION_IDS: string[] = PLANS.filter((p) => p.kind !== 'lifetime').map((p) => p.productId);
export const LIFETIME_ID: string = PLANS.find((p) => p.kind === 'lifetime')!.productId;
export const PRO_IDS: string[] = [...SUBSCRIPTION_IDS, LIFETIME_ID];

/** Pro when any owned product id is one of the four Pro products. */
export function hasProEntitlement(ownedProductIds: Array<string | null | undefined>): boolean {
  return ownedProductIds.some((id) => !!id && PRO_IDS.includes(id));
}

export function ownsLifetime(ownedProductIds: Array<string | null | undefined>): boolean {
  return ownedProductIds.some((id) => id === LIFETIME_ID);
}
