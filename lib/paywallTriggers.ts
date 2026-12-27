// When to show the paywall besides right after onboarding. Pure, so it is unit tested.

/** Show the paywall after this many key actions (completed workouts) for free users. */
export const KEY_ACTIONS_BEFORE_PAYWALL = 3;
/** Never show an automatic paywall more than once per calendar day. */
export function dayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function shouldShowDailyPaywall(input: { isPro: boolean; lastShownDay: string | null; now: Date; onboardingJustFinished: boolean }): boolean {
  if (input.isPro || input.onboardingJustFinished) return false;
  return input.lastShownDay !== dayKey(input.now);
}

export function shouldShowKeyActionPaywall(input: { isPro: boolean; keyActions: number; lastShownAtAction: number }): boolean {
  if (input.isPro) return false;
  if (input.keyActions < KEY_ACTIONS_BEFORE_PAYWALL) return false;
  return input.keyActions - input.lastShownAtAction >= KEY_ACTIONS_BEFORE_PAYWALL;
}
