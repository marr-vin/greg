import { cleanLine } from './clean';
import type { ISODate } from './dates';
import { km, parseNumber } from './format';
/** Each check returns a message to show under the field, or null when the value is fine. */
const tooHigh = (n: number, what: string, max: number) => (n > max ? `Check ${what}. It looks too high` : null);
export const positive = (text: string, what: string, max = Infinity) => {
  const n = parseNumber(text);
  return n === null ? `Enter ${what} as a number` : n < 0.01 ? `${what[0].toUpperCase()}${what.slice(1)} must be more than 0` : tooHigh(n, what, max);
};
export const zeroOrMore = (text: string, what: string, max = Infinity) => {
  const n = parseNumber(text);
  return n === null ? `Enter ${what} as a number` : n < 0 ? `${what[0].toUpperCase()}${what.slice(1)} can't be negative` : tooHigh(n, what, max);
};
/** Far above anything real, so only slips like 50250 for 50 or 250 are caught. */
export const MAX = { tripKm: 20_000, fillKm: 10_000, litres: 2_000, dailyKm: 2_000, intervalKm: 500_000, intervalMonths: 240, cedis: 2_500 };
const hasText = (text: string) => /[\p{L}\p{N}]/u.test(text);
/** Something a person could read: at least one letter or number. */
export const words = (text: string, missing: string) => (hasText(cleanLine(text)) ? null : missing);
const MAX_ODOMETER = 2_000_000;
export const odometer = (text: string) => zeroOrMore(text, 'the odometer reading') ?? (parseNumber(text)! > MAX_ODOMETER ? 'Check that reading. It looks too high' : null);
export const newOdometer = (text: string, current: number) => odometer(text) ?? (parseNumber(text)! <= current ? `Must be higher than ${km(current)}` : null);
export const year = (text: string, now = new Date().getFullYear()) => {
  const n = parseNumber(text);
  return n === null || !Number.isInteger(n) || n < 1950 || n > now + 1 ? `Enter a year from 1950 to ${now + 1}` : null;
};
/** `made` is the vehicle's year. A new model can be sold the year before. */
export const pastDate = (date: ISODate | null, today: ISODate, made?: number | null) =>
  !date ? 'Choose a date' : date > today ? "The date can't be in the future" : made && Number(date.slice(0, 4)) < made - 1 ? `That is before your ${made} vehicle was made` : null;
/** 11 to 17 characters. I, O and Q are never used in a VIN. */
export const vin = (text: string) => (/^[A-HJ-NPR-Z0-9]{11,17}$/.test(text.trim().toUpperCase()) ? null : 'Enter 11 to 17 letters and numbers. A VIN never has I, O or Q');
export const displayName = (text: string) => { const t = cleanLine(text); return t.length < 2 || t.length > 40 ? 'Use 2 to 40 characters' : /\p{L}/u.test(t) ? null : 'Use letters in your name'; };
export const email = (text: string) => {
  const t = text.trim();
  return t.length <= 254 && /^[^\s@"(),:;<>[\]\\]{1,64}@([\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}$/u.test(t) && !/^\.|\.\.|\.@/.test(t) ? null : 'Enter an email address like ama@example.com';
};
/** The first guesses anyone tries. Checked without numbers and signs at the end, so "Password1!" counts too. */
const COMMON = ['password', 'passw0rd', 'qwerty', 'qwertyuiop', 'iloveyou', 'welcome', 'letmein', 'football', 'admin', 'abcdefgh', 'ghana', 'greg', 'gregcar'];
/** For a new password. The server refuses more than 72 bytes, because its bcrypt hash would ignore the rest. */
export const password = (text: string, address = '') => {
  if (text.length < 8) return 'Use at least 8 characters';
  let bytes = 0;
  for (const c of text) { const n = c.codePointAt(0)!; bytes += n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4; }
  if (bytes > 72) return 'Use a shorter password, up to 72 characters';
  const low = text.toLowerCase(), who = address.trim().toLowerCase();
  const easy = new Set(low).size < 4 || '01234567890'.includes(low) || '09876543210'.includes(low) || COMMON.includes(low.replace(/[^a-z]+$/, '')) || (!!who && (low === who || low === who.split('@')[0]));
  return easy ? 'That password is too easy to guess. Try three or four random words' : null;
};
export const code = (text: string) => (/^\d{6,10}$/.test(text.trim()) ? null : 'Enter the code from the email. It has only numbers.');
