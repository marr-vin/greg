import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { Coords } from './places';
/**
 * Why there is no position, so the screen can say what to do about it:
 * first = never asked, so explain before the phone's own question appears, ask = said no but can be asked again, blocked = only the phone's settings can allow it, off = location is switched off on the phone, slow = no signal yet,
 * rough = only an approximate area is allowed, which is enough for a list but not for directions.
 */
export type NoFix = 'first' | 'ask' | 'blocked' | 'off' | 'slow' | 'rough';
export type Fix = { at: Coords } | { problem: NoFix };
const toCoords = (p: Location.LocationObject): Coords => ({ lat: p.coords.latitude, lng: p.coords.longitude });
const within = <T,>(job: Promise<T>, ms: number): Promise<T | null> => new Promise((done) => { const t = setTimeout(() => done(null), ms); job.then((v) => { clearTimeout(t); done(v); }, () => { clearTimeout(t); done(null); }); });
const FRESH = 5 * 60_000;

const isRough = (p: Location.LocationPermissionResponse) => p.ios?.accuracy === 'reduced' || p.android?.accuracy === 'coarse';
type Ask = { /** Explain first if the phone has never asked. */ explain?: boolean; /** Directions need the exact position. */ exact?: boolean };
/** `early` gets a recent position at once, while the exact one is still being worked out. */
export async function locate(early?: (at: Coords) => void, { explain, exact }: Ask = {}): Promise<Fix> {
  try {
    let allowed = await Location.getForegroundPermissionsAsync();
    if (explain && allowed.status === 'undetermined') return { problem: 'first' };
    if (!allowed.granted && allowed.canAskAgain) allowed = await Location.requestForegroundPermissionsAsync();
    // An iPhone answers "not allowed" when location is off for the whole phone.
    if (!allowed.granted) return { problem: !(await Location.hasServicesEnabledAsync()) ? 'off' : allowed.canAskAgain ? 'ask' : 'blocked' };
    if (!(await Location.hasServicesEnabledAsync())) {
      // Android can offer to switch it on from here.
      if (Platform.OS === 'android') await Location.enableNetworkProviderAsync().catch(() => {});
      if (!(await Location.hasServicesEnabledAsync())) return { problem: 'off' };
    }
    if (exact && isRough(allowed)) {
      // Android can ask to change "approximate" to "precise". An iPhone only does that in its settings.
      if (Platform.OS === 'android') allowed = await Location.requestForegroundPermissionsAsync();
      if (isRough(allowed)) return { problem: 'rough' };
    }
    const recent = await within(Location.getLastKnownPositionAsync({ maxAge: FRESH, requiredAccuracy: 2000 }), 2000);
    if (recent) early?.(toCoords(recent));
    const now = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 15000) ?? recent;
    return now ? { at: toCoords(now) } : { problem: 'slow' };
  } catch { return { problem: 'slow' }; }
}
/** True once the phone lets GREG use the location, without asking. For when someone comes back from the settings. */
export async function mayLocate(exact = false): Promise<boolean> {
  try { const p = await Location.getForegroundPermissionsAsync(); return p.granted && !(exact && isRough(p)) && (await Location.hasServicesEnabledAsync()); } catch { return false; }
}
export type Moving = Coords & { heading: number | null; accuracy: number };
/** Calls back as the phone moves. Returns what stops it. */
export async function follow(onMove: (at: Moving) => void): Promise<() => void> {
  const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 1000 }, (p) =>
    onMove({ ...toCoords(p), heading: p.coords.heading !== null && p.coords.heading >= 0 && (p.coords.speed ?? 0) > 1 ? p.coords.heading : null, accuracy: p.coords.accuracy ?? 30 }));
  return () => sub.remove();
}
/** For people who don't share their location. */
export const TOWNS: { name: string; at: Coords }[] = [
  { name: 'Accra', at: { lat: 5.6037, lng: -0.187 } }, { name: 'Kumasi', at: { lat: 6.6885, lng: -1.6244 } }, { name: 'Tema', at: { lat: 5.6698, lng: -0.0166 } }, { name: 'Takoradi', at: { lat: 4.8975, lng: -1.7603 } },
  { name: 'Tamale', at: { lat: 9.4034, lng: -0.8424 } }, { name: 'Cape Coast', at: { lat: 5.1053, lng: -1.2466 } }, { name: 'Koforidua', at: { lat: 6.0941, lng: -0.2591 } }, { name: 'Sunyani', at: { lat: 7.3399, lng: -2.3268 } },
  { name: 'Ho', at: { lat: 6.6008, lng: 0.4713 } }, { name: 'Wa', at: { lat: 10.0601, lng: -2.5099 } }, { name: 'Bolgatanga', at: { lat: 10.7856, lng: -0.8514 } },
];
