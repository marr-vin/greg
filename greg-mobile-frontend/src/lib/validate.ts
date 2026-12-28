import type { ISODate } from './dates';
import { km, parseNumber } from './format';
/** Each check returns a message to show under the field, or null when the value is fine. */
export const positive = (text: string, what: string) => {
  const n = parseNumber(text);
  return n === null ? `Enter ${what} as a number` : n <= 0 ? `${what[0].toUpperCase()}${what.slice(1)} must be more than 0` : null;
};
export const zeroOrMore = (text: string, what: string) => {
  const n = parseNumber(text);
  return n === null ? `Enter ${what} as a number` : n < 0 ? `${what[0].toUpperCase()}${what.slice(1)} can't be negative` : null;
};
const MAX_ODOMETER = 2_000_000;
export const odometer = (text: string) => zeroOrMore(text, 'the odometer reading') ?? (parseNumber(text)! > MAX_ODOMETER ? 'Check that reading. It looks too high' : null);
export const newOdometer = (text: string, current: number) => odometer(text) ?? (parseNumber(text)! <= current ? `Must be higher than ${km(current)}` : null);
export const year = (text: string, now = new Date().getFullYear()) => {
  const n = parseNumber(text);
  return n === null || !Number.isInteger(n) || n < 1950 || n > now + 1 ? `Enter a year from 1950 to ${now + 1}` : null;
};
export const pastDate = (date: ISODate | null, today: ISODate) => (!date ? 'Choose a date' : date > today ? "The date can't be in the future" : null);
/** 11 to 17 characters. I, O and Q are never used in a VIN. */
export const vin = (text: string) => (/^[A-HJ-NPR-Z0-9]{11,17}$/.test(text.trim().toUpperCase()) ? null : 'Enter 11 to 17 letters and numbers. A VIN never has I, O or Q');
export const displayName = (text: string) => { const n = text.trim().length; return n < 2 || n > 40 ? 'Use 2 to 40 characters' : null; };
export const email = (text: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim()) ? null : 'Enter an email address like ama@example.com');
export const password = (text: string) => (text.length < 8 ? 'Use at least 8 characters' : null);
