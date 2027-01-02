/**
 * Tidies what people type or paste. Control characters, text-direction tricks and half an emoji look like nothing on
 * screen, but the database refuses some of them, and one refused row holds up everything after it.
 */
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const HALF = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
/** Safe to store, at most `max` long. Keeps the text otherwise as it was. */
export const safeText = (text: string, max: number) => text.replace(HIDDEN, '').slice(0, max).replace(HALF, '');
/** One line, single spaces. For names, models and titles. */
export const cleanLine = (text: string) => text.replace(/\s/g, ' ').replace(HIDDEN, '').replace(HALF, '').replace(/ +/g, ' ').trim();
/** Keeps line breaks. For notes. */
export const cleanNotes = (text: string) => text.replace(/\r\n?/g, '\n').replace(HIDDEN, '').replace(HALF, '').trim();
