import type { IconName } from '@/components/ui';
import { distanceKm, USER_AGENT, type Coords } from './places';
/** One thing to do, and where. `metres` is how far along the route it is. */
export type Step = { text: string; icon: IconName; metres: number; at: Coords };
export type Route = { metres: number; seconds: number; line: [number, number][]; steps: Step[] };
/**
 * Route servers run by FOSSGIS with OpenStreetMap's roads. Free for light use: one request a second at most, and no heavy use.
 * GREG asks once per trip, and again only if the driver leaves the route. Set EXPO_PUBLIC_ROUTE_URL to our own or a paid one.
 */
const SERVERS = [process.env.EXPO_PUBLIC_ROUTE_URL, 'https://routing.openstreetmap.de/routed-car', 'https://router.project-osrm.org'].filter((u): u is string => !!u);

/** Google's compact way of writing a line, which the server uses. */
export function decodeLine(text: string): [number, number][] {
  const out: [number, number][] = []; let i = 0, lat = 0, lng = 0;
  const next = () => { let shift = 0, n = 0, b = 0; do { b = text.charCodeAt(i++) - 63; n |= (b & 31) << shift; shift += 5; } while (b >= 32 && i < text.length); return n & 1 ? ~(n >> 1) : n >> 1; };
  while (i < text.length) { lat += next(); lng += next(); out.push([lat / 1e5, lng / 1e5]); }
  return out;
}
type Man = { type: string; modifier?: string; exit?: number; location: [number, number] };
type Raw = { name?: string; ref?: string; distance: number; maneuver: Man };
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const ICON: Record<string, IconName> = { left: 'arrow-left-top', right: 'arrow-right-top', 'sharp left': 'arrow-left-bottom', 'sharp right': 'arrow-right-bottom', 'slight left': 'arrow-top-left', 'slight right': 'arrow-top-right', uturn: 'arrow-u-down-left', straight: 'arrow-up' };
const round = (type: string) => /^(roundabout|rotary)$/.test(type);
function say(s: Raw, after: Raw | undefined): { text: string; icon: IconName } {
  const { type, modifier = 'straight', exit } = s.maneuver, road = round(type) ? after?.name || after?.ref : s.name || s.ref, onto = road ? ` onto ${road}` : '';
  if (type === 'depart') return { text: road ? `Start on ${road}` : 'Start driving', icon: 'navigation-variant' };
  if (type === 'arrive') return { text: 'You have arrived', icon: 'map-marker-check' };
  if (round(type)) return { text: `At the roundabout, take the ${exit ? `${nth(exit)} exit` : 'exit'}${onto}`, icon: 'rotate-left' };
  if (modifier === 'uturn') return { text: `Make a U-turn${onto}`, icon: ICON.uturn };
  const icon = ICON[modifier] ?? 'arrow-up', side = modifier.replace(/slight |sharp /, '');
  if (modifier === 'straight' || type === 'new name') return { text: `Continue${onto || ' straight'}`, icon: 'arrow-up' };
  if (type === 'fork' || type === 'merge' || type === 'on ramp' || type === 'off ramp' || modifier.startsWith('slight')) return { text: `Keep ${side}${onto}`, icon };
  return { text: `Turn ${modifier.startsWith('sharp') ? 'sharp ' : ''}${side}${onto}`, icon };
}
export function readRoute(body: unknown): Route | null {
  const r = (body as { code?: string; routes?: { distance: number; duration: number; geometry: string; legs: { steps: Raw[] }[] }[] } | null);
  const best = r?.code === 'Ok' ? r.routes?.[0] : undefined;
  if (!best || typeof best.geometry !== 'string') return null;
  const line = decodeLine(best.geometry), raw = best.legs.flatMap((l) => l.steps), steps: Step[] = [];
  let metres = 0;
  raw.forEach((s, i) => {
    const { type } = s.maneuver;
    // Leaving a roundabout is part of entering it, and a street changing its name while going straight is nothing to do.
    const quiet = type.startsWith('exit ') || (type === 'new name' && (s.maneuver.modifier ?? 'straight') === 'straight');
    if (!quiet) { const leave = raw.slice(i + 1).find((x) => x.maneuver.type.startsWith('exit ')); steps.push({ ...say(s, leave), metres, at: { lat: s.maneuver.location[1], lng: s.maneuver.location[0] } }); }
    metres += s.distance;
  });
  return line.length > 1 && steps.length ? { metres: best.distance, seconds: best.duration, line, steps } : null;
}
export async function findRoute(from: Coords, to: Coords, fetcher: typeof fetch = fetch, timeoutMs = 12000): Promise<Route | null> {
  const point = (c: Coords) => `${c.lng.toFixed(5)},${c.lat.toFixed(5)}`;
  for (const server of SERVERS) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const res = await fetcher(`${server}/route/v1/driving/${point(from)};${point(to)}?overview=full&geometries=polyline&steps=true`, { signal: abort.signal, headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } });
      const route = res.ok ? readRoute(await res.json()) : null;
      if (route) return route;
    } catch { /* The next server may answer. */ } finally { clearTimeout(timer); }
  }
  return null;
}

/** How far along the route this is, in metres, and how far off it. `before` keeps a road that crosses itself from jumping back. */
export function along(route: Route, at: Coords, before = 0): { metres: number; off: number } {
  const ky = 111_320, kx = ky * Math.cos((at.lat * Math.PI) / 180);
  let sum = 0, best = { metres: 0, off: Infinity, cost: Infinity };
  for (let i = 1; i < route.line.length; i++) {
    const [aLat, aLng] = route.line[i - 1], [bLat, bLng] = route.line[i];
    const ax = (aLng - at.lng) * kx, ay = (aLat - at.lat) * ky, dx = (bLng - aLng) * kx, dy = (bLat - aLat) * ky, len = Math.hypot(dx, dy);
    const t = len ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (len * len))) : 0, off = Math.hypot(ax + t * dx, ay + t * dy), metres = sum + t * len;
    const cost = off + (metres < before - 60 ? 40 : 0);
    if (cost < best.cost) best = { metres, off, cost };
    sum += len;
  }
  // The server's own length differs slightly from the drawn line's.
  return { metres: sum ? (best.metres / sum) * route.metres : 0, off: best.off };
}
export type Progress = { left: number; seconds: number; next: Step; toNext: number; off: number; metres: number; arrived: boolean };
export function progress(route: Route, at: Coords, before = 0): Progress {
  const { metres, off } = along(route, at, before), left = Math.max(0, route.metres - metres), last = route.steps[route.steps.length - 1];
  const next = route.steps.find((s) => s.metres > metres + 8) ?? last;
  return { metres, off, left, seconds: route.metres ? (route.seconds * left) / route.metres : 0, next, toNext: Math.max(0, next.metres - metres), arrived: left < 35 && off < 60 || distanceKm(at, last.at) < 0.025 };
}
export const formatMetres = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`);
export const formatMinutes = (s: number) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
/** For the voice. */
export const spoken = (m: number, text: string) => (m < 40 ? text : `In ${m < 1000 ? `${Math.round(m / 50) * 50 || 50} metres` : `${(m / 1000).toFixed(1)} kilometres`}, ${text[0].toLowerCase()}${text.slice(1)}`);
