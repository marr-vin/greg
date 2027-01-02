import type { FuelType } from '@/data/components';
import { averageUse, LOGS_NEEDED, type FuelLog } from './fuel';
import { daysBetween, type ISODate } from './dates';
import type { Shape } from './looks';
/**
 * Most owners don't follow their odometer, but they know what they spend on fuel. GREG turns that into a distance per
 * day, and that moves the odometer on by itself. It is an estimate until the owner types in a dashboard reading.
 */
export type Per = 'day' | 'week';
export type Usage = {
  /** Cedis, as the owner gave it. Null for electric cars, which are asked for the distance itself. */
  spend: number | null; per: Per;
  /** Kilometres a day. */
  daily: number;
  /** A point the odometer is counted from. */
  from: { date: ISODate; km: number };
  /** True while the total itself is worked out, and not read from a dashboard. */
  guess: boolean;
};
export type FuelPrices = { Petrol: number; Diesel: number };
/** Cedis a litre in Ghana at the start of January 2027. Replaced by the `fuel_prices` table when there is a connection. */
export const PRICES: FuelPrices = { Petrol: 13, Diesel: 17 };
const TOP = 999_999;
/** Typical city figures. Two or more logged fill-ups replace them with the car's own. */
const KM_PER_LITRE: Record<Shape, number> = { sedan: 12, suv: 9, pickup: 9, van: 9 };
export function kmPerLitre(fuel: FuelType, shape: Shape, logs: Pick<FuelLog, 'distance' | 'litres'>[] = []): number {
  const own = logs.length >= LOGS_NEEDED ? averageUse(logs) : null;
  if (own) return Math.min(40, Math.max(3, 100 / own));
  return KM_PER_LITRE[shape] * (fuel === 'Diesel' ? 1.25 : fuel === 'Hybrid' ? 1.5 : 1);
}
const tenth = (n: number) => Math.round(n * 10) / 10;
export const kmPerDay = (spend: number, per: Per, fuel: FuelType, shape: Shape, prices: FuelPrices, logs?: Pick<FuelLog, 'distance' | 'litres'>[]) =>
  tenth((spend / (per === 'week' ? 7 : 1) / prices[fuel === 'Diesel' ? 'Diesel' : 'Petrol']) * kmPerLitre(fuel, shape, logs));
/** What the car has covered after this many months, to the nearest 10 km. */
export const drivenIn = (months: number, daily: number) => Math.min(TOP, Math.round((months * 30.4375 * daily) / 10) * 10);

type Car = { odometer: number; usage?: Usage };
/** The reading on a day, before or after today. Plain `odometer` for cars GREG doesn't count for. */
export const odometerOn = (v: Car, date: ISODate): number =>
  v.usage ? Math.min(TOP, Math.max(0, Math.round(v.usage.from.km + v.usage.daily * daysBetween(v.usage.from.date, date)))) : v.odometer;
/** Brings every odometer up to today. Always from the same point, so two phones agree and nothing adds up twice. */
export function keepCount<D extends { vehicles: Car[] }>(d: D, today: ISODate): D {
  const now = (v: Car) => (v.usage ? Math.max(v.usage.from.km, odometerOn(v, today)) : v.odometer);
  return d.vehicles.some((v) => now(v) !== v.odometer) ? { ...d, vehicles: d.vehicles.map((v) => (now(v) === v.odometer ? v : { ...v, odometer: now(v) })) } : d;
}
/** Reads what was saved online. Anything odd is dropped, and the car keeps a plain odometer. */
export function readUsage(x: unknown): Usage | undefined {
  const u = x as Usage | null | undefined;
  return u && typeof u === 'object' && typeof u.daily === 'number' && u.daily >= 0 && u.daily < 10_000 && typeof u.from?.km === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(String(u.from.date))
    ? { spend: typeof u.spend === 'number' ? u.spend : null, per: u.per === 'week' ? 'week' : 'day', daily: u.daily, from: { date: u.from.date, km: u.from.km }, guess: !!u.guess } : undefined;
}
