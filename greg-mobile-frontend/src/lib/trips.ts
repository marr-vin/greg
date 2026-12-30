import { addDays, daysBetween, parts, type ISODate } from './dates';
import type { AppData } from './data';
import { formatNumber, km } from './format';
import { predictFuel } from './fuel';
import type { Reminder } from './reminders';

export type TripReminder = 'day' | 'before' | 'none';
export type Trip = { id: string; vehicleId: string; date: ISODate; place: string; distance: number | null; remind: TripReminder };
/** Early enough to be useful before setting off, and in the evening for the day before. */
export const TRIP_HOURS = { day: 6, before: 18 } as const;

export const tripName = (t: Pick<Trip, 'place'>) => (t.place ? `Trip to ${t.place}` : 'Trip');
/** Soonest first. Trips whose day has passed are left out. */
export const upcomingTrips = (d: AppData, vehicleId: string, today: ISODate) =>
  d.trips.filter((t) => t.vehicleId === vehicleId && t.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
/** Also clears out trips that have passed, for every vehicle. */
export const saveTrip = (d: AppData, trip: Trip, today: ISODate): AppData => ({ ...d, trips: [...d.trips.filter((t) => t.id !== trip.id && t.date >= today), trip] });

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekday = (iso: ISODate) => { const { y, m, d } = parts(iso); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
export function countdown(date: ISODate, today: ISODate) {
  const n = daysBetween(today, date);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
}
export function tripNeeds(d: AppData, t: Trip): string {
  if (t.distance === null) return '';
  const fuel = predictFuel(d.fuelLogs.filter((l) => l.vehicleId === t.vehicleId), t.distance);
  return `${km(t.distance)}${fuel ? `, about ${formatNumber(fuel.litres, 1)} L` : ''}`;
}
/** When the reminder goes out, or null when there is none or its moment has passed. */
export function tripReminderDate(t: Pick<Trip, 'date' | 'remind'>, today: ISODate, hour: number): ISODate | null {
  if (t.remind === 'none') return null;
  const date = t.remind === 'before' ? addDays(t.date, -1) : t.date;
  return date > today || (date === today && hour < TRIP_HOURS[t.remind]) ? date : null;
}
export function planTripReminders(d: AppData, today: ISODate, hour: number): Reminder[] {
  return d.trips.flatMap((t) => {
    const date = tripReminderDate(t, today, hour);
    if (!date || t.remind === 'none') return [];
    const needs = tripNeeds(d, t);
    return [{ date, hour: TRIP_HOURS[t.remind], title: `${tripName(t)} is ${t.remind === 'day' ? 'today' : 'tomorrow'}`, body: needs ? `${needs}. Check your fuel and tyres before you go.` : 'Check your fuel and tyres before you go.' }];
  });
}
