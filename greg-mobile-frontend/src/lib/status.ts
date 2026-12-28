import type { Interval } from '@/data/components';
import { addMonths, daysBetween, type ISODate } from './dates';
import { formatNumber, km, plural } from './format';

export type Status = 'overdue' | 'due' | 'due_soon' | 'no_record' | 'no_interval' | 'good';
/** Order of the groups on the Vitals tab. */
export const STATUS_ORDER: Status[] = ['overdue', 'due', 'due_soon', 'no_record', 'no_interval', 'good'];
export const STATUS_LABEL: Record<Status, string> = {
  overdue: 'Overdue', due: 'Due', due_soon: 'Inspect soon', no_record: 'No record', no_interval: 'No interval', good: 'Good',
};
export const NEEDS_ATTENTION: Status[] = ['overdue', 'due', 'due_soon'];

export type LastService = { date: ISODate; odometer: number | null };
export type Evaluation = {
  status: Status;
  kmLeft: number | null;
  daysLeft: number | null;
  dueDate: ISODate | null;
  dueOdometer: number | null;
  /** The limit that decided the status. */
  limitedBy: 'km' | 'days' | null;
};
type Dated = 'overdue' | 'due' | 'due_soon' | 'good';
const RANK: Record<Dated, number> = { overdue: 0, due: 1, due_soon: 2, good: 3 };

/** Thresholds recovered from calculate_vital_status in the live database. */
export const statusFromKm = (left: number): Dated => (left < 0 ? 'overdue' : left < 500 ? 'due' : left < 1500 ? 'due_soon' : 'good');
export const statusFromDays = (left: number): Dated => (left < 0 ? 'overdue' : left < 7 ? 'due_soon' : 'good');

/** Works out distance and time separately and returns the worse of the two. */
export function evaluate(interval: Interval | null, last: LastService | null, odometer: number, today: ISODate): Evaluation {
  const empty = { kmLeft: null, daysLeft: null, dueDate: null, dueOdometer: null, limitedBy: null };
  if (!last) return { status: 'no_record', ...empty };
  const dueOdometer = interval?.km && last.odometer !== null ? last.odometer + interval.km : null;
  const dueDate = interval?.months ? addMonths(last.date, interval.months) : null;
  if (dueOdometer === null && dueDate === null) return { status: 'no_interval', ...empty };
  const kmLeft = dueOdometer === null ? null : dueOdometer - odometer;
  const daysLeft = dueDate === null ? null : daysBetween(today, dueDate);
  const byKm = kmLeft === null ? null : statusFromKm(kmLeft);
  const byDays = daysLeft === null ? null : statusFromDays(daysLeft);
  const useDays = byDays !== null && (byKm === null || RANK[byDays] < RANK[byKm]);
  return { status: (useDays ? byDays : byKm) as Dated, kmLeft, daysLeft, dueDate, dueOdometer, limitedBy: useDays ? 'days' : 'km' };
}

const kmText = (n: number) => (n < 0 ? `${km(-n)} overdue` : `${km(n)} left`);
const daysText = (n: number) => (n < 0 ? `${plural(-n, 'day')} overdue` : n === 0 ? 'Due today' : `${plural(n, 'day')} left`);
export function remainingText(e: Evaluation): string {
  if (e.status === 'no_record') return 'No service recorded';
  if (e.status === 'no_interval') return 'Service recorded';
  if (e.limitedBy === 'days' && e.daysLeft !== null) return daysText(e.daysLeft);
  return e.kmLeft !== null ? kmText(e.kmLeft) : '';
}
/** How much of the limit that decides the status is gone, from 0 to 1. Null when there is nothing to measure. */
export function usedShare(e: Evaluation, interval: Interval | null): number | null {
  const left = e.limitedBy === 'days' ? e.daysLeft : e.kmLeft, whole = e.limitedBy === 'days' ? (interval?.months ?? 0) * 30.44 : interval?.km;
  return !e.limitedBy || left === null || !whole ? null : Math.min(1, Math.max(0.02, 1 - left / whole));
}
/** The same limit, split for the gauge: a number and its words. */
export function gaugeText(e: Evaluation): { value: string; unit: string } | null {
  const days = e.limitedBy === 'days', left = days ? e.daysLeft : e.kmLeft;
  if (!e.limitedBy || left === null) return null;
  const n = Math.abs(left), unit = days ? (n === 1 ? 'day' : 'days') : 'km';
  return { value: formatNumber(n), unit: `${unit} ${left < 0 ? 'overdue' : 'left'}` };
}
export const remainingBoth = (e: Evaluation) =>
  [e.kmLeft === null ? null : kmText(e.kmLeft), e.daysLeft === null ? null : daysText(e.daysLeft)].filter((x): x is string => x !== null);
export function intervalText(i: Interval | null): string {
  const bits = [i?.km ? `${formatNumber(i.km)} km` : null, i?.months ? plural(i.months, 'month') : null].filter(Boolean);
  return bits.length ? `Every ${bits.join(' or ')}` : 'No interval set';
}
