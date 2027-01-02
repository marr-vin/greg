import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Awake from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { AppState, Linking } from 'react-native';
import { locate, mayLocate } from '@/lib/location';
import { ACCRA, dialable, findNearby, readHours } from '@/lib/places';
import { along, decodeLine, findRoute, formatMetres, formatMinutes, progress, readRoute, spoken } from '@/lib/route';
import { garage } from './helpers';
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: null }));
const lib = jest.requireMock('@/lib/supabase') as { supabase: unknown };
jest.setTimeout(20000);
const L = Location as unknown as Record<string, jest.Mock>, spoke = () => (Speech.speak as jest.Mock).mock.calls.map((c) => c[0] as string);
const settle = (ms = 50) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = async (label: string | RegExp) => { await fireEvent.press(screen.getAllByLabelText(label).at(-1)!); await settle(); };

/** Writes a line the way the route server does. */
function encode(line: [number, number][]) {
  let out = '', a = 0, b = 0;
  const put = (n: number) => { let v = n < 0 ? ~(n << 1) : n << 1, s = ''; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [lat, lng] of line) { const x = Math.round(lat * 1e5), y = Math.round(lng * 1e5); out += put(x - a) + put(y - b); a = x; b = y; }
  return out;
}
// North for 1,112 m, then right for about 1,108 m.
const corner: [number, number] = [5.61, -0.18], line: [number, number][] = [[5.6, -0.18], corner, [5.61, -0.17]];
const step = (distance: number, type: string, modifier: string, at: [number, number], name: string, exit?: number) => ({ name, distance, maneuver: { type, modifier, exit, location: [at[1], at[0]] } });
const answer = (steps = [step(1112, 'depart', 'left', line[0], 'Liberation Road'), step(1108, 'turn', 'right', corner, 'Ring Road'), step(0, 'arrive', 'right', line[2], 'Ring Road')]) => ({ code: 'Ok', routes: [{ distance: 2220, duration: 300, geometry: encode(line), legs: [{ steps }] }] });
const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const here = (lat: number, lng: number, extra = {}) => ({ coords: { latitude: lat, longitude: lng, accuracy: 8, heading: 10, speed: 9, ...extra } });
const allow = (on = true, again = true) => { for (const k of ['getForegroundPermissionsAsync', 'requestForegroundPermissionsAsync']) L[k].mockResolvedValue({ granted: on, canAskAgain: again }); };
const KOFI = { id: 'node/1', kind: 'mechanic', name: 'Kofi Motors', street: 'Ring Road', town: null, phone: '030 222 1234; 024', hours: 'Mo-Sa 08:00-18:00', lat: 5.61, lng: -0.17, km: 1.6 };
let asked: string[] = [];
beforeEach(() => {
  asked = []; jest.clearAllMocks(); lib.supabase = { rpc: mockRpc, auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }), getSession: async () => ({ data: { session: null } }), signInAnonymously: async () => ({ data: {}, error: { message: 'off' } }), startAutoRefresh: () => {}, stopAutoRefresh: () => {} } }; mockRpc.mockResolvedValue({ data: [KOFI], error: null }); allow(); L.hasServicesEnabledAsync.mockResolvedValue(true);
  L.getLastKnownPositionAsync.mockResolvedValue(null); L.getCurrentPositionAsync.mockResolvedValue(here(5.6, -0.18)); L.watchPositionAsync.mockResolvedValue({ remove: jest.fn() });
  global.fetch = jest.fn(async (u: string) => { asked.push(u); return json(answer()); }) as unknown as typeof fetch;
});
afterEach(async () => { await cleanup(); lib.supabase = null; });

describe('the route', () => {
  test('reads the line format from its published example', () => { expect(decodeLine('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]); });
  test('turns the answer into plain steps', () => {
    const r = readRoute(answer())!; expect(r.line).toEqual(line);
    expect(r.steps.map((s) => [s.text, s.metres])).toEqual([['Start on Liberation Road', 0], ['Turn right onto Ring Road', 1112], ['You have arrived', 2220]]);
  });
  test('a roundabout is one step, and a street changing name is none', () => {
    const r = readRoute(answer([step(100, 'depart', 'left', line[0], 'A'), step(50, 'new name', 'straight', line[0], 'B'), step(20, 'rotary', 'right', corner, 'Circle', 3), step(900, 'exit rotary', 'right', corner, 'Kotobabi Road'), step(0, 'arrive', 'left', line[2], '')]))!;
    expect(r.steps.map((s) => s.text)).toEqual(['Start on A', 'At the roundabout, take the 3rd exit onto Kotobabi Road', 'You have arrived']); expect(r.steps[2].metres).toBe(1070);
  });
  test('bad answers are refused', () => { for (const b of [null, {}, { code: 'NoRoute', routes: [] }, { code: 'Ok', routes: [] }, { code: 'Ok', routes: [{ distance: 1, duration: 1, geometry: '', legs: [] }] }]) expect(readRoute(b)).toBeNull(); });
  test('tries the next server, then gives up', async () => {
    const hosts: string[] = []; let n = 0;
    const f = (async (u: string) => { hosts.push(new URL(u).host); n += 1; if (n === 1) throw new Error('down'); return json(answer()); }) as unknown as typeof fetch;
    expect((await findRoute(ACCRA, KOFI, f))?.metres).toBe(2220); expect(hosts).toEqual(['routing.openstreetmap.de', 'router.project-osrm.org']);
    expect(await findRoute(ACCRA, KOFI, (async () => ({ ok: false })) as unknown as typeof fetch)).toBeNull();
  });
  test('knows how far along, what is next and when it is over', () => {
    const r = readRoute(answer())!;
    const p = progress(r, { lat: 5.605, lng: -0.18 }); expect(p.metres).toBeCloseTo(556, -1); expect(p.next.text).toBe('Turn right onto Ring Road'); expect(p.toNext).toBeCloseTo(556, -1); expect(p.arrived).toBe(false); expect(p.seconds).toBeCloseTo(225, -1);
    expect(progress(r, { lat: 5.61, lng: -0.1755 }, 1100).next.text).toBe('You have arrived'); expect(progress(r, { lat: 5.61, lng: -0.1701 }, 2000).arrived).toBe(true);
    expect(along(r, { lat: 5.605, lng: -0.19 }).off).toBeCloseTo(1108, -1);
  });
  test('words', () => {
    expect([4, 349, 1240, 22900].map(formatMetres)).toEqual(['10 m', '350 m', '1.2 km', '23 km']); expect([20, 480, 5400].map(formatMinutes)).toEqual(['1 min', '8 min', '1 h 30 min']);
    expect(spoken(230, 'Turn left')).toBe('In 250 metres, turn left'); expect(spoken(20, 'Turn left')).toBe('Turn left');
    expect(readHours('Mo-Sa 08:00-18:00; Su off')).toBe('Mon-Sat 08:00-18:00, Sun closed'); expect(readHours('24/7')).toBe('Open 24 hours');
    expect([KOFI.phone, '+233 24 000 0000', 'ask inside', undefined].map(dialable)).toEqual(['0302221234', '+233240000000', null, null]);
  });
});
test('the whole permission process: explain, the phone asks, then nearby places', async () => {
  L.getForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true, status: 'undetermined' });
  await map(); expect(screen.getByText("Let GREG use your phone's location")).toBeTruthy(); expect(L.requestForegroundPermissionsAsync).not.toHaveBeenCalled(); expect(mockRpc).not.toHaveBeenCalled();
  await press('Continue'); await settle(); expect(L.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1); expect(screen.getByText('Kofi Motors')).toBeTruthy();
});
test('saying no to the phone offers another go and the towns', async () => {
  L.getForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true, status: 'undetermined' }); L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true, status: 'denied' });
  await map(); await press('Continue'); await settle(); expect(screen.getByText('Allow location')).toBeTruthy(); expect(screen.getByText('Or choose a town')).toBeTruthy(); expect(screen.queryByText("Let GREG use your phone's location")).toBeNull();
});
describe('finding the person', () => {
  test('an approximate area is enough for the list, not for directions', async () => {
    for (const k of ['getForegroundPermissionsAsync', 'requestForegroundPermissionsAsync']) L[k].mockResolvedValue({ granted: true, canAskAgain: true, android: { accuracy: 'coarse' }, ios: { accuracy: 'reduced' } });
    expect(await locate()).toHaveProperty('at'); expect(await locate(undefined, { exact: true })).toEqual({ problem: 'rough' }); expect(await mayLocate()).toBe(true); expect(await mayLocate(true)).toBe(false);
  });
  test('every way it can fail has its own answer', async () => {
    allow(false); expect(await locate()).toEqual({ problem: 'ask' }); allow(false, false); expect(await locate()).toEqual({ problem: 'blocked' });
    L.hasServicesEnabledAsync.mockResolvedValue(false); expect(await locate()).toEqual({ problem: 'off' }); allow(); expect(await locate()).toEqual({ problem: 'off' });
    L.hasServicesEnabledAsync.mockResolvedValue(true); L.getCurrentPositionAsync.mockRejectedValue(new Error('no signal')); expect(await locate()).toEqual({ problem: 'slow' });
  });
  test('a recent position is used at once, and kept if the exact one never comes', async () => {
    L.getLastKnownPositionAsync.mockResolvedValue(here(5.6, -0.18)); L.getCurrentPositionAsync.mockRejectedValue(new Error('no signal')); const early = jest.fn();
    expect(await locate(early)).toEqual({ at: { lat: 5.6, lng: -0.18 } }); expect(early).toHaveBeenCalledTimes(1);
  });
});
test('our own list comes first and the public servers are only the spare', async () => {
  const r = await findNearby({ lat: 5.600123, lng: -0.180456 }); expect(r.ok && r.places[0]).toMatchObject({ name: 'Kofi Motors', detail: 'Ring Road', phone: KOFI.phone }); expect(asked).toEqual([]);
  expect(mockRpc).toHaveBeenCalledWith('places_near', { p_lat: 5.6, p_lng: -0.18, p_km: 100 });
  mockRpc.mockResolvedValue({ data: null, error: { message: 'down' } }); await findNearby(ACCRA); expect(asked[0]).toContain('ovp.dresel.systems');
});

async function map() {
  await AsyncStorage.clear(); await AsyncStorage.setItem('greg.data.v1', JSON.stringify(garage()));
  await renderRouter('./src/app', { initialUrl: '/map' }); await settle(); await settle();
}
/** Starts a trip and returns what moves the phone. */
async function drive() {
  const remove = jest.fn(); let move: (p: unknown) => void = () => {};
  L.watchPositionAsync.mockImplementation(async (_o, cb) => { move = cb; return { remove }; });
  await map(); await press('Directions to Kofi Motors'); expect(screen.getByText('5 min, 2.2 km')).toBeTruthy(); expect(screen.getByText('Turn right onto Ring Road')).toBeTruthy();
  await press('Start directions to Kofi Motors');
  return { remove, to: async (lat: number, lng: number, extra = {}) => { await act(async () => { move(here(lat, lng, extra)); }); await settle(); } };
}
test('a garage shows its hours and can be called', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await map(); expect(screen.getByText('Mon-Sat 08:00-18:00')).toBeTruthy(); await press('Call Kofi Motors'); expect(open).toHaveBeenCalledWith('tel:0302221234'); open.mockRestore();
});
test('a whole trip stays inside GREG', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(), car = await drive();
  expect(spoke()).toEqual(['Start on Liberation Road']); expect(Awake.activateKeepAwakeAsync).toHaveBeenCalled();
  await car.to(5.602, -0.18); expect(screen.getByText('890 m')).toBeTruthy(); expect(spoke().at(-1)).toBe('In 900 metres, turn right onto Ring Road');
  await car.to(5.603, -0.18); expect(spoke()).toHaveLength(2);
  await car.to(5.608, -0.18); expect(spoke().at(-1)).toBe('In 200 metres, turn right onto Ring Road');
  await press('Turn the voice off'); await car.to(5.6098, -0.18); expect(spoke()).toHaveLength(3); await press('Turn the voice on');
  await car.to(5.61, -0.1701); expect(screen.getByText('You have arrived.')).toBeTruthy(); expect(car.remove).toHaveBeenCalled(); expect(Awake.deactivateKeepAwake).toHaveBeenCalled(); expect(spoke().at(-1)).toBe('You have arrived at Kofi Motors');
  await press('Done'); expect(screen.getByText('Find help nearby')).toBeTruthy(); expect(asked).toHaveLength(1); expect(open).not.toHaveBeenCalled(); open.mockRestore();
});
test('leaving the route finds a new one, but a weak signal does not', async () => {
  const car = await drive(); await settle(20000); await car.to(5.602, -0.18);
  for (let i = 0; i < 4; i++) await car.to(5.604, -0.19, { accuracy: 400 }); expect(asked).toHaveLength(1); expect(screen.getByText(/Weak GPS/)).toBeTruthy();
  (global.fetch as jest.Mock).mockRejectedValue(new Error('down')); for (let i = 0; i < 3; i++) await car.to(5.604, -0.19 - i / 1000);
  expect(screen.getByText(/left the route/)).toBeTruthy();
  (global.fetch as jest.Mock).mockImplementation(async (u: string) => { asked.push(u); return json(answer()); });
  await car.to(5.604, -0.193); expect(asked).toHaveLength(1); await settle(16000); await car.to(5.604, -0.194); expect(asked).toHaveLength(2); expect(spoke().at(-1)).toMatch(/^New route/);
  await press('End directions'); expect(car.remove).toHaveBeenCalled(); expect(screen.getByText('Find help nearby')).toBeTruthy();
});
test('no route and no location are said plainly, and coming back from the settings carries on', async () => {
  let wake: (s: string) => void = () => {}; const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => { wake = cb; return { remove: () => {} }; }) as never);
  await map(); (global.fetch as jest.Mock).mockRejectedValue(new Error('down')); await press('Directions to Kofi Motors'); expect(screen.getByText("We couldn't work out the way")).toBeTruthy(); await press('Close directions');
  (global.fetch as jest.Mock).mockImplementation(async () => json(answer())); allow(false, false); const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await press('Directions to Kofi Motors'); expect(screen.getByText(/turned off for GREG/)).toBeTruthy(); await fireEvent.press(screen.getByText('Open settings')); expect(settings).toHaveBeenCalled();
  allow(); await act(async () => { wake('active'); }); await settle(); await settle(); expect(screen.getByText('5 min, 2.2 km')).toBeTruthy(); listen.mockRestore(); settings.mockRestore();
});
