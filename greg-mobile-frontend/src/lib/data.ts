import { PARTS, PART_BY_KEY, type FuelType, type Interval, type PartDefinition, type Transmission } from '@/data/components';
import { type Paint, type Shape } from './looks';
import type { TaskReminder } from './tasks';
import type { ISODate } from './dates';
import type { FuelLog } from './fuel';
import type { Trip } from './trips';
import type { Usage } from './usage';
import { clearReports, partAlert, type Noticed, type PartAlert } from './alerts';
import { evaluate, NEEDS_ATTENTION, STATUS_ORDER, type Evaluation, type Status } from './status';

export type Habits = { dailyKm: number; environment: 'city' | 'highway' | 'mixed'; daysPerWeek: number; heavyTraffic: boolean; heavyLoads: boolean; roughRoads: boolean };
export type Vehicle = {
  id: string; make: string; model: string; year: number; nickname: string; odometer: number;
  fuel: FuelType; engine: string; transmission: Transmission; habits: Habits | null;
  /** Hidden parts the owner has put back. */
  restored: string[];
  /** Intervals the owner has changed, for example from the owner's manual. */
  intervals: Record<string, Interval>;
  createdAt: string;
  /** How the drawn car looks. Missing on vehicles saved before this existed. */
  paint?: Paint; shape?: Shape;
  /** How GREG moves the odometer on by itself. Missing when the owner keeps it up to date. */
  usage?: Usage;
};
export type ServiceRecord = { id: string; vehicleId: string; part: string; date: ISODate; odometer: number | null; notes: string };
export type Condition = { value: string; date: ISODate };
export type Task = { id: string; vehicleId: string; title: string; due: ISODate | null; done: boolean;
  /** Missing on tasks saved by older versions, which means on the day at 9:00. `remindAt` is minutes after midnight. */ remind?: TaskReminder; remindAt?: number };
export type Prefs = { theme: 'system' | 'light' | 'dark'; reminders: boolean; name: string; onboarded: boolean; /** They chose "Not now" when asked to add an email. */ emailLater?: boolean; /** The notification step at the end of onboarding is done. */ askedReminders?: boolean };
export type AppData = {
  version: 1; vehicles: Vehicle[]; activeId: string | null; services: ServiceRecord[];
  conditions: Record<string, Record<string, Condition>>; signs: Record<string, Record<string, Noticed>>; fuelLogs: FuelLog[]; tasks: Task[]; trips: Trip[];
  ticks: Record<string, boolean>; prefs: Prefs;
};
export const emptyData = (): AppData => ({
  version: 1, vehicles: [], activeId: null, services: [], conditions: {}, signs: {}, fuelLogs: [], tasks: [], trips: [], ticks: {},
  prefs: { theme: 'system', reminders: false, name: '', onboarded: false },
});

/** Throws on anything that is not GREG data, so the caller can keep a copy of the bad text. */
export function parseData(text: string): AppData {
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || raw.version !== 1 || !Array.isArray(raw.vehicles)) throw new Error('Not GREG data');
  const base = emptyData();
  const data: AppData = { ...base, ...raw, prefs: { ...base.prefs, ...raw.prefs } };
  for (const key of ['services', 'fuelLogs', 'tasks', 'trips'] as const) if (!Array.isArray(data[key])) throw new Error('Not GREG data');
  if (!data.vehicles.some((v) => v.id === data.activeId)) data.activeId = data.vehicles[0]?.id ?? null;
  return data;
}

export const addVehicle = (d: AppData, v: Vehicle, services: ServiceRecord[] = []): AppData =>
  ({ ...d, vehicles: [...d.vehicles, v], activeId: v.id, services: [...d.services, ...services] });
export const patchVehicle = (d: AppData, id: string, patch: Partial<Vehicle>): AppData =>
  ({ ...d, vehicles: d.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
/** Removes everything that belongs to the vehicle, not just the vehicle. */
export function removeVehicle(d: AppData, id: string): AppData {
  const vehicles = d.vehicles.filter((v) => v.id !== id);
  const { [id]: _gone, ...conditions } = d.conditions, { [id]: _seen, ...signs } = d.signs;
  const keep = <T extends { vehicleId: string }>(list: T[]) => list.filter((x) => x.vehicleId !== id);
  return { ...d, vehicles, conditions, signs, services: keep(d.services), fuelLogs: keep(d.fuelLogs), tasks: keep(d.tasks), trips: keep(d.trips), activeId: d.activeId === id ? (vehicles[0]?.id ?? null) : d.activeId };
}
/** Saving a service at a higher reading also moves the vehicle's odometer forward, and clears what was reported before it. */
export function addService(d: AppData, s: ServiceRecord): AppData {
  const v = d.vehicles.find((x) => x.id === s.vehicleId);
  const next = clearReports({ ...d, services: [...d.services, s] }, s.vehicleId, s.part, s.date);
  return v && s.odometer !== null && s.odometer > v.odometer ? patchVehicle(next, v.id, { odometer: s.odometer, ...(v.usage ? { usage: { ...v.usage, from: { date: s.date, km: s.odometer } } } : null) }) : next;
}
/**
 * A reading from the dashboard. If the total was only worked out until now, the service readings were worked out on the
 * same scale, so they move with it. Otherwise every part would suddenly look 100,000 km overdue.
 */
export function setOdometer(d: AppData, id: string, reading: number, today: ISODate): AppData {
  const v = d.vehicles.find((x) => x.id === id);
  if (!v) return d;
  const shift = v.usage?.guess ? reading - v.odometer : 0;
  const moved = shift ? { ...d, services: d.services.map((s) => (s.vehicleId === id && s.odometer !== null ? { ...s, odometer: Math.max(0, s.odometer + shift) } : s)) } : d;
  return patchVehicle(moved, id, { odometer: reading, ...(v.usage ? { usage: { ...v.usage, from: { date: today, km: reading }, guess: false } } : null) });
}

export const isHiddenFor = (p: PartDefinition, v: Pick<Vehicle, 'fuel' | 'restored'>) => !!p.hiddenFor?.includes(v.fuel) && !v.restored.includes(p.key);
export const visibleParts = (v: Pick<Vehicle, 'fuel' | 'restored'>) => PARTS.filter((p) => !isHiddenFor(p, v));
export const hiddenParts = (v: Pick<Vehicle, 'fuel' | 'restored'>) => PARTS.filter((p) => isHiddenFor(p, v));

/** Newest first, whatever order the records were entered in. */
export const serviceHistory = (d: AppData, vehicleId: string, part: string) =>
  d.services.filter((s) => s.vehicleId === vehicleId && s.part === part)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.odometer ?? -1) - (a.odometer ?? -1));

/** `status` is what to show. `schedule` is what the dates and distance say on their own. */
export type PartState = Evaluation & { schedule: Status; alert: PartAlert | null; part: PartDefinition; interval: Interval | null; customInterval: boolean; last: ServiceRecord | null };
export function partState(d: AppData, v: Vehicle, key: string, today: ISODate): PartState {
  const part = PART_BY_KEY[key];
  const custom = v.intervals[key];
  const interval = custom ?? part.interval;
  const last = serviceHistory(d, v.id, key)[0] ?? null;
  const plan = evaluate(interval, last, v.odometer, today), alert = partAlert(d, v, key, last?.date ?? null);
  // A report outranks the schedule, except that something already overdue or due stays that way for a mild sign.
  const raised = alert?.level === 'now' ? 'act_now' : alert && plan.status !== 'overdue' && plan.status !== 'due' ? 'check_soon' : null;
  const note = alert && raised ? alert.reasons[0] + (alert.reasons.length > 1 ? ` and ${alert.reasons.length - 1} more` : '') : undefined;
  return { part, interval, customInterval: !!custom, last, ...plan, schedule: plan.status, alert, ...(raised ? { status: raised, note } : null) };
}
export const partStates = (d: AppData, v: Vehicle, today: ISODate): PartState[] =>
  visibleParts(v).map((p) => partState(d, v, p.key, today))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.part.priority - b.part.priority);

export function statusCounts(states: PartState[]): Record<Status, number> {
  const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<Status, number>;
  states.forEach((s) => { counts[s.status] += 1; });
  return counts;
}
export function countsText(states: PartState[]): string {
  const c = statusCounts(states);
  const bits = [c.act_now && `${c.act_now} to act on now`, c.overdue && `${c.overdue} overdue`, (c.due + c.due_soon) && `${c.due + c.due_soon} due soon`, c.check_soon && `${c.check_soon} to check soon`].filter(Boolean);
  if (bits.length) return bits.join(', ');
  return c.no_record === states.length ? 'No service dates yet' : c.no_record ? `Nothing due, ${c.no_record} with no record` : 'Nothing due';
}
export const needsAttention = (states: PartState[]) => states.filter((s) => NEEDS_ATTENTION.includes(s.status));
/** The part that runs out of distance first. Shown when nothing needs attention. */
export const nextByDistance = (states: PartState[]) =>
  states.filter((s) => s.kmLeft !== null && s.kmLeft >= 0 && s.interval?.km).sort((a, b) => a.kmLeft! - b.kmLeft!)[0] ?? null;
export const vehicleName = (v: Pick<Vehicle, 'nickname' | 'make' | 'model' | 'year'>) => v.nickname || `${v.make} ${v.model} ${v.year}`;
