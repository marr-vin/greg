import AsyncStorage from '@react-native-async-storage/async-storage';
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
/**
 * Free OpenStreetMap search servers. Both ask apps to say who they are; the main public server (overpass-api.de)
 * turns apps away, so GREG does not use it. The first covers Africa only and would answer "nothing" elsewhere.
 */
const SERVERS = [
  { url: 'https://ovp.dresel.systems/api-af/interpreter', covers: (c: Coords) => c.lat > -36 && c.lat < 38 && c.lng > -26 && c.lng < 52 },
  { url: 'https://overpass.private.coffee/api/interpreter', covers: () => true },
];
const USER_AGENT = 'GREG/1.0 (car-care app; +https://github.com/marr-vin/greg)';
const PAUSE_MS = 30000;
const pausedUntil: Record<string, number> = {};

async function ask(url: string, query: string, fetcher: typeof fetch, timeoutMs: number): Promise<Element[] | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetcher(`${url}?data=${encodeURIComponent(query)}`, { signal: abort.signal, headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } });
    // Busy or refused: leave that server alone for a while, or it blocks the phone for longer.
    if ([403, 406, 429].includes(res.status)) pausedUntil[url] = Date.now() + PAUSE_MS;
    if (!res.ok) return null;
    const body = await res.json();
    if (!Array.isArray(body?.elements)) return null;
    // Overpass reports its own timeouts inside a 200 response.
    if (typeof body.remark === 'string' && /error/i.test(body.remark) && body.elements.length === 0) return null;
    return body.elements;
  } catch { return null; } finally { clearTimeout(timer); }
}
/** Tries each server once. A failed service returns ok: false, so it never looks like "nothing nearby". */
export async function findNearby(from: Coords, fetcher: typeof fetch = fetch, timeoutMs = 15000): Promise<PlacesResult> {
  // About 100 m is close enough for a 10 km search, and keeps the exact position on the phone.
  const around = `(around:${RADIUS_KM * 1000},${from.lat.toFixed(3)},${from.lng.toFixed(3)})`;
  // nwr also finds places drawn as buildings, which the web build missed.
  const query = `[out:json][timeout:12];(nwr["amenity"="fuel"]${around};nwr["shop"="car_repair"]${around};);out center;`;
  for (const s of SERVERS) {
    if (!s.covers(from) || (pausedUntil[s.url] ?? 0) > Date.now()) continue;
    const found = await ask(s.url, query, fetcher, timeoutMs);
    if (found) return { ok: true, places: mapPlaces(found, from) };
  }
  return { ok: false };
}
export const googleMapsSearch = (kind: PlaceKind | 'all', from: Coords | null) =>
  `https://www.google.com/maps/search/${kind === 'fuel' ? 'fuel+station' : 'car+repair'}${from ? `/@${from.lat.toFixed(3)},${from.lng.toFixed(3)},14z` : ''}`;

const SAVED = 'greg.places.v1';
/** Keeps the last list, so there is something to show with no signal. */
export const savePlaces = (at: Coords, places: Place[]) => AsyncStorage.setItem(SAVED, JSON.stringify({ at, places })).catch(() => {});
export const forgetPlaces = () => AsyncStorage.removeItem(SAVED).catch(() => {});
/** The saved list with distances from here, if it was made close enough to still be useful. */
export async function savedPlaces(from: Coords): Promise<Place[] | null> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(SAVED)) ?? 'null') as { at: Coords; places: Place[] } | null;
    if (!s?.places.length || distanceKm(s.at, from) > RADIUS_KM) return null;
    return s.places.map((p) => ({ ...p, distanceKm: distanceKm(from, p) })).sort((a, b) => a.distanceKm - b.distanceKm);
  } catch { return null; }
}
