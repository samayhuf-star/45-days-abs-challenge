// Turns onboarding answers into small, safe changes to the daily plan.
export type Answers = {
  name?: string;
  goal?: string;
  level?: string;
  minutes?: string;
  focus?: string;
  backPain?: string;
  trainTime?: string;
  reminders?: string;
};

/** Volume factor by experience: beginners do fewer reps and shorter holds. */
export function levelFactor(level?: string): number {
  if (level === 'New to core training') return 0.75;
  if (level === 'Train regularly') return 1.2;
  return 1;
}

/** Scales the rep or hold count in strings like "Plank 3×30s" or "Dead Bug 3×10/side". */
export function scaleExercise(ex: string, factor: number): string {
  if (factor === 1) return ex;
  return ex.replace(/×(\d+)(s?)/, (_m, n: string, s: string) => {
    const v = Math.max(s ? 10 : 4, Math.round((parseInt(n, 10) * factor) / (s ? 5 : 1)) * (s ? 5 : 1));
    return `×${v}${s}`;
  });
}

/** With lower-back discomfort, swap straight-leg raises for the back-friendly dead bug. */
export function adjustForBack(ex: string, backPain?: string): string {
  if (backPain !== 'Yes') return ex;
  return ex.replace(/^Leg Raise( \(bent\))?/, 'Dead Bug');
}

export function personalize(exercises: string[], a: Answers): string[] {
  const f = levelFactor(a.level);
  return exercises.map((ex) => scaleExercise(adjustForBack(ex, a.backPain), f));
}

/** Returns an error message for a first name, or null when it is fine. */
export function nameError(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Please enter your first name.';
  if (!/^[\p{L}][\p{L} '\-]{1,}$/u.test(n)) return 'Use at least 2 letters, no numbers or symbols.';
  return null;
}
