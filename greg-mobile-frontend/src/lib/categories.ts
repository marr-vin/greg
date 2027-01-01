import { CATEGORIES, type Category } from '@/data/groups';
import type { PartState } from './data';
import { statusCounts } from './data';
export type CategoryState = Category & { states: PartState[]; summary: string; urgent: number; overdue: number; dueSoon: number; upToDate: number; tracked: number };
/** Parts without a record come last, because the ones with dates say more. */
const recordFirst = (states: PartState[]) => [...states.filter((s) => s.status !== 'no_record'), ...states.filter((s) => s.status === 'no_record')];
export function tally(states: PartState[]) {
  const c = statusCounts(states);
  // Reported problems join the group they are as urgent as.
  return { urgent: c.act_now, overdue: c.overdue, dueSoon: c.due + c.due_soon + c.check_soon, upToDate: c.good, tracked: states.length - c.no_record };
}
/** Leaves out parts this vehicle doesn't have, and sections left with nothing in them. */
export function categoryStates(states: PartState[]): CategoryState[] {
  return CATEGORIES.map((c) => {
    const mine = recordFirst(states.filter((s) => s.part.key in c.parts));
    const words = Object.keys(c.parts).filter((k) => c.parts[k] && mine.some((s) => s.part.key === k)).map((k) => c.parts[k]).join(', ');
    return { ...c, states: mine, summary: words.charAt(0).toUpperCase() + words.slice(1), ...tally(mine) };
  }).filter((c) => c.states.length);
}
export function categoryHeadline(states: PartState[]): string {
  const { urgent, overdue, dueSoon, upToDate, tracked } = tally(states);
  if (urgent) return `${urgent} ${urgent === 1 ? 'part needs' : 'parts need'} attention now`;
  if (overdue) return `${overdue} ${overdue === 1 ? 'part is' : 'parts are'} overdue`;
  if (dueSoon) return `${dueSoon} ${dueSoon === 1 ? 'part is' : 'parts are'} due soon`;
  return !tracked ? 'No service dates yet' : upToDate === tracked ? 'Everything with a date is up to date' : 'Nothing is due';
}
