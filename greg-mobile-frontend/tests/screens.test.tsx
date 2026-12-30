import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import type { AppData } from '@/lib/data';
import { todayISO } from '@/lib/dates';
import { car, garage, service } from './helpers';
const KEY = 'greg.data.v1';
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.setTimeout(20000);
const saved = async (): Promise<AppData> => JSON.parse((await AsyncStorage.getItem(KEY))!);
// renderRouter turns fake timers on, so time only moves when a test says so.
const settle = (ms = 50) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
async function open(url: string, data?: AppData | string) {
  await AsyncStorage.clear();
  if (data) await AsyncStorage.setItem(KEY, typeof data === 'string' ? data : JSON.stringify(data));
  await renderRouter('./src/app', { initialUrl: url });
  await settle();
}
const press = async (label: string | RegExp) => { await fireEvent.press(screen.getAllByLabelText(label).at(-1)!); };
const type = async (label: string | RegExp, text: string) => { await fireEvent.changeText(screen.getAllByLabelText(label).at(-1)!, text); };
beforeEach(() => { global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ elements: [] }) })) as unknown as typeof fetch; });
afterEach(async () => { await cleanup(); });

test('first run: welcome, then an empty garage', async () => {
  await open('/');
  expect(screen.getByLabelText('Car care, made simple')).toBeTruthy();
  await press('Get started');
  await settle(); expect(screen.getByText('Add your vehicle')).toBeTruthy();
});
test('adding a vehicle and skipping history leaves No record, not Good', async () => {
  await open('/vehicle/new', garage({ vehicles: [], activeId: null }));
  await type('Search make or model', 'corolla'); await press(/^Toyota Corolla,/);
  await press('Continue'); expect(screen.getByText(/Enter the odometer reading as a number/)).toBeTruthy();
  await type('Odometer, km', '84,210'); await type('Year', '2020'); await press('Continue');
  await type('Distance on a normal day, km', '40'); await press('Continue'); await press('Skip for now');
  await settle(); expect((await saved()).vehicles[0]).toMatchObject({ make: 'Toyota', year: 2020, odometer: 84210, habits: { dailyKm: 40 } });
  expect((await saved()).services).toEqual([]);
  await settle(); expect(screen.getByText('Add your last service dates')).toBeTruthy();
});
test('garage: odometer only goes up, tasks are per vehicle', async () => {
  await open('/', garage({ vehicles: [car(), car({ id: 'v2', make: 'Kia', model: 'Rio' })], tasks: [{ id: 't2', vehicleId: 'v2', title: 'Kia task', due: null, done: false }] }));
  expect(screen.queryByText('Kia task')).toBeNull();
  await press('Update odometer'); await type('New reading, km', '100'); await press('Save reading');
  expect(screen.getByText('Must be higher than 84,210 km')).toBeTruthy();
  await type('New reading, km', '84500'); await press('Save reading');
  await settle(); expect((await saved()).vehicles[0].odometer).toBe(84500);
  await press('Add a task'); await type('Task', 'Renew insurance'); await press('Save task');
  expect(screen.getByText('Renew insurance')).toBeTruthy();
});
test('vitals: overdue shows, logging a service makes it Good', async () => {
  await open('/vitals', garage({ services: [service('engine_oil', '2020-01-01', 1000)] }));
  expect(screen.getByLabelText('Overdue, 1')).toBeTruthy(); expect(screen.getByLabelText('No record, 17')).toBeTruthy(); expect(screen.getByText('0 of 1 tracked part is good')).toBeTruthy();
  await press(/^Engine oil, Overdue/); expect(screen.getByText('Which one looks like your dipstick?')).toBeTruthy();
  await press('2. Brown'); await press('Log service'); await press('Save service'); await press('Go back');
  await settle(); expect(screen.getByLabelText('Good, 1')).toBeTruthy(); expect(screen.getByText('1 of 1 tracked part is good')).toBeTruthy();
  const d = await saved(); expect(d.services.at(-1)).toMatchObject({ part: 'engine_oil', date: todayISO(), odometer: 84210 }); expect(d.conditions.v1.engine_oil.value).toBe('2');
});
test('vitals: the first few unrecorded parts show, then all of them', async () => {
  await open('/vitals', garage());
  expect(screen.getAllByLabelText(/No record\. Add date$/)).toHaveLength(3);
  await fireEvent.press(screen.getByText('Show all 18')); expect(screen.getAllByLabelText(/No record\. Add date$/)).toHaveLength(18);
});
test('part page: the gauge says what is left in words', async () => {
  await open('/vitals?part=engine_oil', garage({ services: [service('engine_oil', todayISO(), 84000)] }));
  expect(screen.getByLabelText(/^[\d,]+ km left$/)).toBeTruthy(); await press('Go back'); await settle(); expect(screen.queryByLabelText(/^[\d,]+ km left$/)).toBeNull();
});
test('garage lists the parts that need attention and opens one', async () => {
  await open('/', garage({ services: [service('engine_oil', '2020-01-01', 1000), service('tires', '2020-01-01', 1000)] }));
  expect(screen.getByText('2 parts need attention')).toBeTruthy(); expect(screen.getByText('Tires')).toBeTruthy();
  await fireEvent.press(screen.getByText('Engine oil')); await settle(); expect(screen).toHavePathname('/vitals'); expect(screen.getByText('Log service')).toBeTruthy();
});
test('garage greets by name and shortcuts go to the right place', async () => {
  const base = garage(); await open('/', garage({ prefs: { ...base.prefs, name: 'Ama Mensah' } }));
  expect(screen.getByText('Hello, Ama')).toBeTruthy(); await press('Service dates'); await settle(); expect(screen).toHavePathname('/vitals');
});
test('vitals: electric cars hide engine parts, and they can be put back', async () => {
  await open('/vitals', garage({ vehicles: [car({ fuel: 'Electric' })] }));
  expect(screen.queryByText('Engine oil')).toBeNull();
  await fireEvent.press(screen.getByText(/hidden for electric vehicles/)); await press('Show Engine oil');
  await settle(); expect((await saved()).vehicles[0].restored).toEqual(['engine_oil']);
});
test('vitals: an owner can set a missing interval', async () => {
  await open('/vitals?part=ac_system', garage({ services: [service('ac_system', '2020-01-01', null)] }));
  await press(/^No service interval yet/); await press('Save interval'); expect(screen.getByText(/Enter a distance/)).toBeTruthy();
  await type('Time between services, months', '12'); await press('Save interval');
  expect(screen.getByText('Every 12 months')).toBeTruthy(); expect(screen.getByText('Set by you')).toBeTruthy();
});
test('fuel: none, one, ready, result; bad entries are refused', async () => {
  await open('/fuel', garage());
  expect(screen.getByText('Add 2 fill-ups to get a prediction')).toBeTruthy();
  await press('Log a fill-up'); await type('Distance since last fill-up, km', '0'); await type('Fuel added, L', '-2'); await press('Save fill-up');
  expect(screen.getByText('The distance must be more than 0')).toBeTruthy(); expect(screen.getByText('The litres must be more than 0')).toBeTruthy();
  await type('Distance since last fill-up, km', '100'); await type('Fuel added, L', '8.2'); await press('Save fill-up');
  expect(screen.getByText('Add 1 more fill-up to get a prediction')).toBeTruthy();
  await press('Log a fill-up'); await type('Distance since last fill-up, km', '100'); await type('Fuel added, L', '8.2'); await press('Save fill-up');
  expect(screen.getByLabelText('Estimated fuel, 4.10 L')).toBeTruthy(); expect(screen.getByText('Medium confidence, from 2 fill-ups')).toBeTruthy(); expect(screen.getByText(/: 8.2 L\/100 km$/)).toBeTruthy();
  await press('200 km'); expect(screen.getByLabelText('Estimated fuel, 16.40 L')).toBeTruthy();
  await type('Trip distance, km', '0'); expect(screen.getByText('The distance must be more than 0')).toBeTruthy(); expect(screen.queryByLabelText(/^Estimated fuel/)).toBeNull();
});
test('emergency: calls, search and ticks that survive', async () => {
  const dial = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  await open('/emergency', garage()); await press('Call Police, 1 9 1'); expect(dial).toHaveBeenCalledWith('tel:191'); dial.mockRestore();
  await type('Search the guides', 'robbery'); expect(screen.getByLabelText('Call Police 191')).toBeTruthy();
  await press('Clear search'); await press(/^After an accident/); await press('Turn on hazard lights');
  await settle(); expect((await saved()).ticks.hazards).toBe(true);
});
test('map: refused location says so, an outage is not "nothing found"', async () => {
  await open('/map', garage());
  await settle(); expect(screen.getByText('Nothing found within 10 km')).toBeTruthy();
  expect(screen.getByText(/centred on Accra/)).toBeTruthy();
  (global.fetch as jest.Mock).mockRejectedValue(new Error('down')); await press('Search again from my location');
  await settle(); expect(screen.getByText("The places service isn't responding")).toBeTruthy(); expect(screen.getByText('Search Google Maps instead')).toBeTruthy();
});
test('map: when it stops answering, the last list is shown and labelled as old', async () => {
  (global.fetch as jest.Mock).mockResolvedValue({ ok: true, status: 200, json: async () => ({ elements: [{ type: 'node', id: 1, lat: 5.61, lon: -0.187, tags: { shop: 'car_repair', name: 'Kofi Motors' } }] }) });
  await open('/map', garage()); await settle(); expect(screen.getByText('Kofi Motors')).toBeTruthy(); expect(screen.queryByText(/places from your last search/)).toBeNull();
  (global.fetch as jest.Mock).mockRejectedValue(new Error('down')); await press('Search again from my location');
  await settle(); expect(screen.getByText('Kofi Motors')).toBeTruthy(); expect(screen.getByText(/places from your last search/)).toBeTruthy();
});
test('VIN: a failed lookup offers manual entry and never "Use this vehicle"', async () => {
  (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ Results: [{ Make: '', Model: '' }] }) });
  await open('/vehicle/new', garage({ vehicles: [], activeId: null })); await press('Use a VIN'); await type('VIN', '1HGCM82633A004352'); await press('Look up VIN');
  await settle(); expect(screen.getByText("We couldn't match that VIN")).toBeTruthy();
  expect(screen.queryByText('Use this vehicle')).toBeNull(); expect(screen.getByText('Enter details myself')).toBeTruthy();
});
test('reminders: turning them on schedules, off clears', async () => {
  await open('/profile', garage({ services: [service('engine_oil', todayISO(), 84000)] }));
  await fireEvent(screen.getByLabelText('Service and task reminders'), 'valueChange', true);
  await settle(1500); expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
  await fireEvent(screen.getByLabelText('Service and task reminders'), 'valueChange', false);
  await settle(); expect((await saved()).prefs.reminders).toBe(false);
});
test('damaged data starts fresh and keeps a copy', async () => {
  await open('/', '{broken'); expect(await AsyncStorage.getItem('greg.data.damaged')).toBe('{broken');
});
test.each(['/signup', '/login', '/forgot-password', '/verify', '/paywall', '/checklist/essentials', '/guide/flat-tire', '/guide/nope', '/vehicle/v1', '/vehicle/nope'])('%s opens', async (url) => {
  await open(url, garage()); expect(screen.getAllByRole('header').length).toBeGreaterThan(0);
});
