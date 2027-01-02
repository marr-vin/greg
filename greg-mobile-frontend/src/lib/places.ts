import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
export type Coords = { lat: number; lng: number };
export type PlaceKind = 'mechanic' | 'fuel';
export type Place = Coords & { id: string; name: string; kind: PlaceKind; distanceKm: number; detail: string; phone?: string; hours?: string };
export type PlacesResult = { ok: true; places: Place[]; /** How far was searched. */ km: number } | { ok: false };
export const ACCRA: Coords = { lat: 5.6037, lng: -0.187 };
/** Our own list covers Ghana, so it can look further than the public servers allow. */
export const OURS_KM = 100, RADIUS_KM = 10;

export function distanceKm(a: Coords, b: Coords): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const formatDistance = (n: number) => (n < 1 ? `${Math.max(10, Math.round(n * 100) * 10)} m` : `${n.toFixed(1)} km`);

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
export function mapPlaces(elements: Element[], from: Coords): Place[] {
  const places: Place[] = [];
  for (const e of elements) {
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const kind: PlaceKind = e.tags?.amenity === 'fuel' ? 'fuel' : 'mechanic';
    const d = distanceKm(from, { lat, lng });
    if (d > RADIUS_KM) continue;
    places.push({ id: `${e.type}/${e.id}`, lat, lng, kind, distanceKm: d, name: e.tags?.name || e.tags?.brand || (kind === 'fuel' ? 'Fuel station' : 'Car repair'), detail: e.tags?.['addr:street'] ?? '', phone: e.tags?.phone?.split(';')[0], hours: e.tags?.opening_hours });
  }
  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}
/**
 * Used outside Ghana, or when our own list can't be reached. Free OpenStreetMap search servers. Both ask apps to say who they are; the main public server (overpass-api.de)
 * turns apps away, so GREG does not use it. The first covers Africa only and would answer "nothing" elsewhere.
 */
const SERVERS = [
  { url: 'https://ovp.dresel.systems/api-af/interpreter', covers: (c: Coords) => c.lat > -36 && c.lat < 38 && c.lng > -26 && c.lng < 52 },
  { url: 'https://overpass.private.coffee/api/interpreter', covers: () => true },
];
export const USER_AGENT = 'GREG/1.0 (car-care app; +https://github.com/marr-vin/greg)';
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
type Line = { id: string; kind: PlaceKind; name: string; street: string | null; town: string | null; phone: string | null; hours: string | null; lat: number; lng: number; km: number };
/** The nearest from our own list, which is refreshed every week. Null when it can't be reached. */
async function ours(from: Coords): Promise<Place[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('places_near', { p_lat: Number(from.lat.toFixed(3)), p_lng: Number(from.lng.toFixed(3)), p_km: OURS_KM });
    if (error || !Array.isArray(data)) return null;
    return (data as Line[]).map((p) => ({ id: p.id, name: p.name, kind: p.kind, lat: p.lat, lng: p.lng, distanceKm: distanceKm(from, p), detail: [p.street, p.town].filter(Boolean).join(', '), ...(p.phone ? { phone: p.phone } : null), ...(p.hours ? { hours: p.hours } : null) })).sort((a, b) => a.distanceKm - b.distanceKm);
  } catch { return null; }
}
/** Our own list first. Then each public server once. A failed service returns ok: false, so it never looks like "nothing nearby". */
export async function findNearby(from: Coords, fetcher: typeof fetch = fetch, timeoutMs = 15000): Promise<PlacesResult> {
  const mine = await ours(from);
  if (mine?.length) return { ok: true, places: mine, km: OURS_KM };
  // About 100 m is close enough for a 10 km search, and keeps the exact position on the phone.
  const around = `(around:${RADIUS_KM * 1000},${from.lat.toFixed(3)},${from.lng.toFixed(3)})`;
  // nwr also finds places drawn as buildings, which the web build missed.
  const query = `[out:json][timeout:12];(nwr["amenity"="fuel"]${around};nwr["shop"="car_repair"]${around};);out center;`;
  for (const s of SERVERS) {
    if (!s.covers(from) || (pausedUntil[s.url] ?? 0) > Date.now()) continue;
    const found = await ask(s.url, query, fetcher, timeoutMs);
    if (found) return { ok: true, places: mapPlaces(found, from), km: RADIUS_KM };
  }
  return { ok: false };
}
const DAYS: Record<string, string> = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun', PH: 'holidays' };
/** OpenStreetMap's short form, such as "Mo-Sa 08:00-18:00", in words. */
export const readHours = (h: string) => (h.trim() === '24/7' ? 'Open 24 hours' : h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DAYS[d]).replace(/\boff\b/g, 'closed').replace(/\s*;\s*/g, ', ').slice(0, 80));
/** A number the phone can dial, or nothing. */
export const dialable = (phone: string | undefined) => { const n = (phone ?? '').split(/[;,/]/)[0].replace(/[^\d+]/g, ''); return /^\+?\d{3,15}$/.test(n) ? n : null; };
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
