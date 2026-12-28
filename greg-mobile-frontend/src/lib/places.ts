export type Coords = { lat: number; lng: number };
export type PlaceKind = 'mechanic' | 'fuel';
export type Place = Coords & { id: string; name: string; kind: PlaceKind; distanceKm: number; detail: string };
export type PlacesResult = { ok: true; places: Place[] } | { ok: false };
export const ACCRA: Coords = { lat: 5.6037, lng: -0.187 };
export const RADIUS_KM = 10;

export function distanceKm(a: Coords, b: Coords): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const formatDistance = (n: number) => (n < 1 ? `${Math.max(10, Math.round(n * 100) * 10)} m` : `${n.toFixed(1)} km`);
export const directionsUrl = (p: Coords) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
export function mapPlaces(elements: Element[], from: Coords): Place[] {
  const places: Place[] = [];
  for (const e of elements) {
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const kind: PlaceKind = e.tags?.amenity === 'fuel' ? 'fuel' : 'mechanic';
    const d = distanceKm(from, { lat, lng });
    if (d > RADIUS_KM) continue;
    places.push({ id: `${e.type}/${e.id}`, lat, lng, kind, distanceKm: d, name: e.tags?.name || e.tags?.brand || (kind === 'fuel' ? 'Fuel station' : 'Car repair'), detail: e.tags?.['addr:street'] ?? '' });
  }
  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}
/** A failed service returns ok: false, so it never looks like "nothing nearby". */
export async function findNearby(from: Coords, fetcher: typeof fetch = fetch, timeoutMs = 20000): Promise<PlacesResult> {
  const around = `(around:${RADIUS_KM * 1000},${from.lat},${from.lng})`;
  // nwr also finds places drawn as buildings, which the web build missed.
  const query = `[out:json][timeout:15];(nwr["amenity"="fuel"]${around};nwr["shop"="car_repair"]${around};);out center;`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetcher(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`, { signal: abort.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false };
    const body = await res.json();
    if (!Array.isArray(body?.elements)) return { ok: false };
    // Overpass reports its own timeouts inside a 200 response.
    if (typeof body.remark === 'string' && /error/i.test(body.remark) && body.elements.length === 0) return { ok: false };
    return { ok: true, places: mapPlaces(body.elements, from) };
  } catch { return { ok: false }; } finally { clearTimeout(timer); }
}
