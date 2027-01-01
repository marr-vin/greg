export const formatNumber = (n: number, digits = 0) => {
  const [whole, fraction] = Math.abs(n).toFixed(digits).split('.');
  return (n < 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? `.${fraction}` : '');
};
export const km = (n: number) => `${formatNumber(Math.round(n))} km`;
export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
/** Accepts "1,200", "1 200" and "12.5". Returns null for anything that is not a plain number. */
export function parseNumber(input: string): number | null {
  const clean = input.trim().replace(/[,\s](?=\d{3}(\D|$))/g, '');
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}
/** A version 4 UUID, the form Supabase uses for ids. Access is decided by who owns a row, so it doesn't need to be unguessable. */
export const newId = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r % 4) + 8).toString(16); });
