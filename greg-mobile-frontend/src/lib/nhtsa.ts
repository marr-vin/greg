import type { FuelType, Transmission } from '@/data/components';
export type DecodedVin = { make: string; model: string; year: number | null; engine: string; fuel: FuelType | null; transmission: Transmission | null };
export type VinResult = { ok: true; vehicle: DecodedVin } | { ok: false; reason: 'not_found' | 'unavailable' };

const tidy = (s: string) => (s === s.toUpperCase() && s.length > 3 ? s.toLowerCase().replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase()) : s);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Missing values stay empty so the owner is asked, instead of being guessed. */
export function mapVinResult(row: Record<string, unknown> | undefined): DecodedVin | null {
  const make = tidy(text(row?.Make)), model = text(row?.Model);
  if (!row || !make || !model) return null;
  const electrification = text(row.ElectrificationLevel), primary = text(row.FuelTypePrimary);
  const fuel: FuelType | null = /BEV/i.test(electrification) || /^electric/i.test(primary) ? 'Electric'
    : /HEV/i.test(electrification) ? 'Hybrid' : /diesel/i.test(primary) ? 'Diesel' : /gasoline|petrol/i.test(primary) ? 'Petrol' : null;
  const style = text(row.TransmissionStyle);
  const litres = Number(text(row.DisplacementL));
  const year = Number(text(row.ModelYear));
  return {
    make, model, year: year > 1900 ? year : null, fuel,
    transmission: /automatic|cvt|continuously|dual-clutch/i.test(style) ? 'Automatic' : /manual/i.test(style) ? 'Manual' : null,
    engine: litres > 0 ? `${litres.toFixed(1)}L ${text(row.EngineConfiguration)}`.trim() : '',
  };
}
export async function decodeVin(vin: string, fetcher: typeof fetch = fetch, timeoutMs = 15000): Promise<VinResult> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetcher(`https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${encodeURIComponent(vin.trim().toUpperCase())}?format=json`, { signal: abort.signal });
    if (!res.ok) return { ok: false, reason: 'unavailable' };
    const vehicle = mapVinResult((await res.json())?.Results?.[0]);
    return vehicle ? { ok: true, vehicle } : { ok: false, reason: 'not_found' };
  } catch { return { ok: false, reason: 'unavailable' }; } finally { clearTimeout(timer); }
}
