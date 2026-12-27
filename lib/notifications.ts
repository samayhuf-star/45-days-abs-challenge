import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { planDailyNotifications, type NotificationPlan } from './notificationPlan';

// Local notifications: 3 helpful nudges per day (training time, hydration/core tip, evening streak
// check). Opt-out lives in Settings. OneSignal handles remote push separately (lib/onesignal.ts).

const KEY = '@abs_challenge_local_notifications';
const TIME_KEY = '@abs_challenge_train_hour';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function notificationsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY).catch(() => null)) !== 'off';
}

export function trainHourFromAnswer(answer?: string): number {
  if (!answer) return 18;
  if (answer.startsWith('Morning')) return 7;
  if (answer.startsWith('Midday')) return 12;
  if (answer.startsWith('Night')) return 21;
  return 18;
}

export async function saveTrainHour(hour: number): Promise<void> {
  await AsyncStorage.setItem(TIME_KEY, String(hour)).catch(() => {});
}

async function trainHour(): Promise<number> {
  const raw = await AsyncStorage.getItem(TIME_KEY).catch(() => null);
  const n = Number(raw);
  return raw && Number.isFinite(n) ? n : 18;
}

export async function cancelAll(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/** Reschedule the daily local notifications. Safe to call on every app start. */
export async function rescheduleDaily(): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelAll();
  if (!(await notificationsEnabled())) return;
  const perm = await Notifications.getPermissionsAsync().catch(() => null);
  if (!perm?.granted) return;
  const plans: NotificationPlan[] = planDailyNotifications(await trainHour());
  for (const p of plans) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: p.hour, minute: p.minute },
    }).catch(() => {});
  }
}

export async function requestLocalPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function setNotificationsEnabled(on: boolean): Promise<boolean> {
  await AsyncStorage.setItem(KEY, on ? 'on' : 'off').catch(() => {});
  if (on && !(await requestLocalPermission())) return false;
  await rescheduleDaily();
  return true;
}
