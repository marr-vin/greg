/** Calendar dates are "YYYY-MM-DD" strings, so time zones can never shift a service date. */
export type ISODate = string;
const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (y: number, m: number, d: number): ISODate => `${y}-${pad(m)}-${pad(d)}`;
export const todayISO = (now = new Date()): ISODate => toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const parts = (iso: ISODate) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const utc = (iso: ISODate) => { const { y, m, d } = parts(iso); return Date.UTC(y, m - 1, d); };
export const daysBetween = (from: ISODate, to: ISODate) => Math.round((utc(to) - utc(from)) / DAY);
export const addDays = (iso: ISODate, n: number): ISODate => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10);
/** 31 Aug + 6 months = 28 Feb, not 3 March. */
export function addMonths(iso: ISODate, n: number): ISODate {
  const { y, m, d } = parts(iso);
  const index = y * 12 + (m - 1) + n;
  const ny = Math.floor(index / 12), nm = (index % 12) + 1;
  return toISO(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const formatDate = (iso: ISODate) => { const { y, m, d } = parts(iso); return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`; };
