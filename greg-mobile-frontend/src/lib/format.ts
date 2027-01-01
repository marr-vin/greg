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
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
