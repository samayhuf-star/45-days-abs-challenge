// Pure schedule for the three daily local notifications (testable, no native imports).
export type NotificationPlan = { hour: number; minute: number; title: string; body: string };

export function planDailyNotifications(trainHour: number): NotificationPlan[] {
  const h = Math.min(23, Math.max(0, Math.round(trainHour)));
  const morning = h > 9 ? 9 : Math.max(h - 1, 6); // a tip before the session
  const plans: NotificationPlan[] = [
    { hour: morning, minute: 0, title: 'Fuel your core', body: 'Drink water and eat protein today. Your abs are built in the kitchen as much as on the mat.' },
    { hour: h, minute: 0, title: 'Time for today\'s workout', body: 'About 15 minutes. Open Day plan, start the first move, and keep your streak alive.' },
    { hour: Math.min(22, Math.max(h + 3, 20)), minute: 0, title: 'Keep your streak going', body: 'Have not trained yet? A short session still counts. Log it before bed.' },
  ];
  // Never two notifications in the same hour.
  const seen = new Set<number>();
  return plans.map((p) => {
    while (seen.has(p.hour)) p.hour = (p.hour + 1) % 24;
    seen.add(p.hour);
    return p;
  });
}
