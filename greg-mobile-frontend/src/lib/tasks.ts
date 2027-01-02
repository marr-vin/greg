import { addDays, type ISODate } from './dates';
import type { AppData, Task } from './data';
import { vehicleName } from './data';
import type { Reminder } from './reminders';
export type TaskReminder = 'day' | 'before' | 'none';
/** 9:00 in the morning, in minutes after midnight. Tasks saved before people could choose use these too. */
export const TASK_TIME = 9 * 60, TASK_REMIND: TaskReminder = 'day';
export const nowMinutes = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
export const formatTime = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`;
export const readRemind = (x: unknown): TaskReminder => (x === 'before' || x === 'none' ? x : TASK_REMIND);
export const readTime = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1440 ? (x as number) : TASK_TIME);
/** When the reminder goes out, or null when there is none or its moment has passed. */
export function taskReminder(t: Pick<Task, 'due' | 'done' | 'remind' | 'remindAt'>, today: ISODate, minutes: number): { date: ISODate; at: number } | null {
  const remind = readRemind(t.remind), at = readTime(t.remindAt);
  if (!t.due || t.done || remind === 'none') return null;
  const date = remind === 'before' ? addDays(t.due, -1) : t.due;
  return date > today || (date === today && minutes < at) ? { date, at } : null;
}
export function planTaskReminders(d: AppData, today: ISODate, minutes: number): Reminder[] {
  const names = new Map(d.vehicles.map((v) => [v.id, vehicleName(v)]));
  return d.tasks.flatMap((t) => {
    const r = taskReminder(t, today, minutes), name = names.get(t.vehicleId);
    return r && name ? [{ date: r.date, hour: Math.floor(r.at / 60), minute: r.at % 60, title: t.title, body: `${name}: due ${r.date === t.due ? 'today' : 'tomorrow'}.` }] : [];
  });
}
