import { Platform } from 'react-native';
import { parts } from './dates';
import type { Reminder } from './reminders';
export type ReminderAccess = 'granted' | 'refused' | 'unsupported';
type Module = typeof import('expo-notifications');
/** Loaded only when needed: Expo Go on Android prints warnings on import. */
function load(): Module | null {
  if (Platform.OS === 'web') return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  try { return require('expo-notifications') as Module; } catch { return null; }
}
const CHANNEL = 'reminders';
export async function requestReminders(): Promise<ReminderAccess> {
  const n = load();
  if (!n) return 'unsupported';
  try {
    // Android 13+ only shows the permission prompt once a channel exists.
    if (Platform.OS === 'android') await n.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: n.AndroidImportance.DEFAULT });
    return (await n.requestPermissionsAsync()).granted ? 'granted' : 'refused';
  } catch { return 'unsupported'; }
}
export async function hasReminderAccess(): Promise<boolean> {
  const n = load();
  try { return !!n && (await n.getPermissionsAsync()).granted; } catch { return false; }
}
let queue: Promise<void> = Promise.resolve();
/** Replaces everything scheduled with the given list. They arrive at 9:00 unless one says otherwise. */
export function syncReminders(list: Reminder[]): Promise<void> {
  queue = queue.then(async () => {
    const n = load();
    if (!n) return;
    await n.cancelAllScheduledNotificationsAsync();
    for (const r of list) {
      const { y, m, d } = parts(r.date);
      await n.scheduleNotificationAsync({
        content: { title: r.title, body: r.body },
        trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, r.hour ?? 9), channelId: CHANNEL },
      });
    }
  }).catch(() => {});
  return queue;
}
