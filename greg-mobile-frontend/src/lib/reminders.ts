import { addDays, type ISODate } from './dates';
import { partStates, vehicleName, type AppData } from './data';
import { planTaskReminders } from './tasks';
import { planTripReminders } from './trips';
/** Sent at 9:00 unless `hour` says otherwise. */
export type Reminder = { date: ISODate; title: string; body: string; hour?: number; minute?: number; /** The page to open when it is tapped. */ go?: string };
/** iOS keeps at most 64 scheduled notifications per app. */
export const MAX_REMINDERS = 50;

/**
 * Decides what to schedule. Where GREG keeps count of the distance, the day a distance limit will be reached is worked
 * out too, and the earlier day wins. Otherwise distance limits are only checked when the owner updates the odometer.
 */
export function planReminders(d: AppData, today: ISODate): Reminder[] {
  const out: Reminder[] = [];
  const tomorrow = addDays(today, 1);
  for (const v of d.vehicles) {
    const name = vehicleName(v);
    const now: string[] = [];
    for (const s of partStates(d, v, today)) {
      const late = s.schedule === 'overdue' || s.schedule === 'due';
      if (late || s.alert) now.push(s.part.label);
      if (late) continue;
      const byKm = v.usage && v.usage.daily > 0 && s.kmLeft !== null ? addDays(today, Math.min(3650, Math.floor(s.kmLeft / v.usage.daily))) : null;
      const due = [s.dueDate, byKm].filter((x) => x !== null).sort()[0];
      if (!due) continue;
      const soon = addDays(due, -6);
      if (soon > today) out.push({ date: soon, title: `${s.part.label} is due soon`, body: `${name}: due in 6 days.` });
      if (due > today) out.push({ date: due, title: `${s.part.label} is due today`, body: name });
    }
    if (now.length) out.push({ date: tomorrow, title: `${name} needs attention`, body: now.slice(0, 3).join(', ') + (now.length > 3 ? ` and ${now.length - 3} more` : '') });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_REMINDERS);
}
/** Trips and tasks have their own reminder choice, so they go out even when service reminders are off, and come before them when there are too many. */
export function allReminders(d: AppData, today: ISODate, hour = new Date().getHours(), minute = new Date().getMinutes()): Reminder[] {
  const trips = planTripReminders(d, today, hour).sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_REMINDERS);
  const own = [...trips.map((r) => ({ ...r, go: '/fuel' })), ...planTaskReminders(d, today, hour * 60 + minute).map((r) => ({ ...r, go: '/' })).sort((a, b) => a.date.localeCompare(b.date))].slice(0, MAX_REMINDERS);
  const rest = d.prefs.reminders ? planReminders(d, today).slice(0, MAX_REMINDERS - own.length) : [];
  return [...own, ...rest.map((r) => ({ ...r, go: '/vitals' }))].sort((a, b) => a.date.localeCompare(b.date));
}
