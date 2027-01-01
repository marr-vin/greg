export type FuelLog = { id: string; vehicleId: string; date: string; distance: number; litres: number; notes: string };
export type Confidence = 'medium' | 'high';
export type Prediction = { litres: number; confidence: Confidence; logs: number };
export const LOGS_NEEDED = 2;

const totals = (logs: Pick<FuelLog, 'distance' | 'litres'>[]) =>
  logs.reduce((t, l) => ({ distance: t.distance + l.distance, litres: t.litres + l.litres }), { distance: 0, litres: 0 });

export function averageUse(logs: Pick<FuelLog, 'distance' | 'litres'>[]): number | null {
  const t = totals(logs);
  return t.distance > 0 ? (t.litres / t.distance) * 100 : null;
}
export function predictFuel(logs: Pick<FuelLog, 'distance' | 'litres'>[], tripKm: number): Prediction | null {
  if (logs.length < LOGS_NEEDED || !(tripKm > 0)) return null;
  const t = totals(logs);
  if (t.distance <= 0) return null;
  return { litres: Math.round(tripKm * (t.litres / t.distance) * 100) / 100, confidence: logs.length >= 5 ? 'high' : 'medium', logs: logs.length };
}
export function fillUpsNeeded(count: number): string | null {
  const n = LOGS_NEEDED - count;
  return n <= 0 ? null : count === 0 ? `Add ${n} fill-ups to get a prediction` : `Add ${n} more fill-up to get a prediction`;
}
