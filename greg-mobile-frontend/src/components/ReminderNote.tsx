import { Linking } from 'react-native';
import type { ReminderAccess } from '@/lib/notifications';
import { Banner } from './ui';
/** Said after saving something with a reminder, when the phone won't show it. */
export function ReminderNote({ access, what }: { access: ReminderAccess | null; what: 'trip' | 'task' }) {
  if (access === 'refused') return <Banner kind="warn" text={`Your ${what} is saved, but notifications are blocked for GREG. Allow them in your phone's settings to get the reminder.`} action="Open settings" onAction={() => { Linking.openSettings().catch(() => {}); }} />;
  return access === 'unsupported' ? <Banner text={`Your ${what} is saved. This device can't show reminders, but the phone app can.`} /> : null;
}
