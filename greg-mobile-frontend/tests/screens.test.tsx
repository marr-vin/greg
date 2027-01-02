import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import type { AppData } from '@/lib/data';
import { addDays, addMonths, daysBetween, todayISO } from '@/lib/dates';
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
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, canAskAgain: true } as never);
  await press('Get started'); await settle(); expect(screen.getByText('Let GREG remind you')).toBeTruthy(); expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  await press('Continue'); await settle(); expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1); expect(screen.getByText('Add your vehicle')).toBeTruthy();
  await settle(); expect((await saved()).prefs).toMatchObject({ onboarded: true, askedReminders: true, reminders: true });
});
test('people who already have GREG get the notification step once, and saying no still opens the app', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, canAskAgain: true } as never); jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
  const g = garage(); await open('/', { ...g, prefs: { ...g.prefs, askedReminders: undefined } }); await settle(); await press('Continue'); await settle();
  expect(screen.getByText('Your tasks')).toBeTruthy(); await settle(); expect((await saved()).prefs).toMatchObject({ askedReminders: true, reminders: false });
});
test('a task can carry a reminder at any time, and says so when the phone blocks it', async () => {
  const sent = jest.mocked(Notifications.scheduleNotificationAsync), day = addDays(todayISO(), 7); sent.mockClear();
  await open('/', garage()); await press('Add a task'); expect(screen.getByText('Add a due date to get a reminder.')).toBeTruthy();
  await type('Task', 'Renew insurance'); await press(/^Due date/); await press('In a week'); await press('The day before'); await press(/^What time/); await press('6:00 pm'); await press(/^What time/); await press('Later by 5 minutes');
  expect(screen.getByText(/You'll get a notification on .* at 6:05 pm/)).toBeTruthy(); await press('Save task'); await settle(1500);
  expect((await saved()).tasks).toMatchObject([{ due: day, remind: 'before', remindAt: 1085 }]); expect((await saved()).prefs.reminders).toBe(false);
  const at = (sent.mock.calls.at(-1)![0].trigger as { date: Date }).date; expect([at.getHours(), at.getMinutes(), daysBetween(todayISO(at), day)]).toEqual([18, 5, 1]); expect(screen.getByText(/Reminder the day before at 6:05 pm/)).toBeTruthy();
  sent.mockClear(); await fireEvent.press(screen.getByLabelText(/^Renew insurance/)); await settle(1500); expect(sent).not.toHaveBeenCalled();
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
  await press('Add a task'); await type('Task', 'Roadworthy'); await press(/^Due date/); await press('In a week'); await press('Save task'); await settle(); expect(screen.getByText(/Your task is saved, but notifications are blocked/)).toBeTruthy();
});
test('adding a vehicle and skipping history leaves No record, not Good', async () => {
  await open('/vehicle/new', garage({ vehicles: [], activeId: null }));
  await type('Search make or model', 'corolla'); await press(/^Toyota Corolla,/);
  expect(screen.queryByLabelText('Odometer, km')).toBeNull(); await type('Year', '2020'); await press('Continue');
  await press('Continue'); expect(screen.getByText('Enter the amount as a number')).toBeTruthy(); expect(screen.getByText('Enter the time as a number')).toBeTruthy();
  await type('How much fuel do you buy a day?', '50'); await type('How long have you used this car?', '90'); await press('Continue'); expect(screen.getByText(/longer ago than your 2020 vehicle/)).toBeTruthy();
  await type('How long have you used this car?', '3'); expect(screen.getByText('50,620 km')).toBeTruthy(); expect(screen.getByText(/about 46 km a day/)).toBeTruthy();
  await press('Continue'); await press('Skip for now');
  await settle(); expect((await saved()).vehicles[0]).toMatchObject({ make: 'Toyota', year: 2020, odometer: 50620, habits: null, usage: { spend: 50, per: 'day', daily: 46.2, guess: true, from: { date: todayISO(), km: 50620 } } });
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
test('vitals: overdue shows, logging a service makes it up to date', async () => {
  await open('/vitals', garage({ services: [service('engine_oil', '2020-01-01', 1000)] }));
  expect(screen.getByLabelText('Up to date, 0')).toBeTruthy();
  await fireEvent.press(screen.getByText('Engine oil is overdue')); await settle(); expect(screen.getByText('Which one looks like your dipstick?')).toBeTruthy();
  await press('Black'); expect(screen.getAllByText('Act now')).toHaveLength(2); await press('Log service'); await press('Save service'); await press('Go back');
  await settle(); expect(screen.getByLabelText('Up to date, 1')).toBeTruthy(); expect(screen.queryByText('Engine oil is overdue')).toBeNull(); expect(screen.getByText('Maintenance categories')).toBeTruthy();
  const d = await saved(); expect(d.services.at(-1)).toMatchObject({ part: 'engine_oil', date: todayISO(), odometer: 84210 }); expect(d.conditions.v1).toEqual({});
});
test('vitals: a category opens its own page, and a part opens from there', async () => {
  await open('/vitals', garage());
  expect(screen.queryAllByLabelText(/Add date$/)).toHaveLength(0); expect(screen.getByText(/^No service dates yet/)).toBeTruthy();
  await press(/^Fluids & lubrication/); await settle(); expect(screen).toHavePathname('/category/fluids'); expect(screen.getAllByLabelText(/No record\. Add date$/)).toHaveLength(4);
  await press(/^Coolant, No record/); await settle(); await press('Log service'); await press('Save service'); await press('Go back'); await settle();
  expect(screen.getByLabelText(/^Coolant, Up to date/)).toBeTruthy(); expect(screen).toHavePathname('/category/fluids');
  await press('Go back'); await settle(); expect(screen).toHavePathname('/vitals'); expect(screen.getByLabelText('Up to date, 1')).toBeTruthy();
});
test('vitals: several overdue parts open as one list', async () => {
  await open('/vitals', garage({ services: [service('engine_oil', '2020-01-01', 1000), service('tires', '2020-01-01', 1000)] }));
  await fireEvent.press(screen.getByText('2 parts are overdue')); await settle(); expect(screen).toHavePathname('/category/overdue'); expect(screen.getAllByLabelText(/, Overdue, /)).toHaveLength(2);
});
test('a ticked warning sign alerts on the part, Vitals and Garage, and unticking clears it', async () => {
  await open('/vitals?part=brake_pads', garage()); await press(/^Grinding/); await settle();
  expect(screen.getByText(/^Stop driving and get the brakes repaired now/)).toBeTruthy(); expect((await saved()).signs.v1.brake_pads.ids).toEqual(['grind']);
  await press('Go back'); await settle(); expect(screen.getByText('Brake pads needs attention now')).toBeTruthy(); await fireEvent.press(screen.getAllByText('Garage')[0]); await settle(); expect(screen.getByText('1 part needs attention')).toBeTruthy();
  await fireEvent.press(screen.getByText('Brake pads')); await settle(); await press(/^Grinding/); await settle(); expect((await saved()).signs.v1).toEqual({});
});
test('coolant warns about plain water, and checks are called checks', async () => {
  await open('/vitals?part=coolant', garage()); expect(screen.getByText('Don’t fill it with plain water')).toBeTruthy(); await press('Go back'); await settle();
  await open('/vitals?part=lights_bulbs', garage()); await press('Log a check'); await press('Save check'); expect(screen.getByText('Check saved')).toBeTruthy();
});
test('part page: the gauge says what is left in words', async () => {
  await open('/vitals?part=engine_oil', garage({ services: [service('engine_oil', todayISO(), 84000)] }));
  expect(screen.getByLabelText(/^[\d,]+ km left$/)).toBeTruthy(); await press('Go back'); await settle(); expect(screen.queryByLabelText(/^[\d,]+ km left$/)).toBeNull();
});
test('garage lists the parts that need attention and opens one', async () => {
  await open('/', garage({ services: [service('engine_oil', '2020-01-01', 1000), service('tires', '2020-01-01', 1000)] }));
  expect(screen.getByText('2 parts need attention')).toBeTruthy(); expect(screen.getByText('Tyres')).toBeTruthy();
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
  await open('/vitals?part=safety_airbags', garage({ services: [service('safety_airbags', '2020-01-01', null)] }));
  await press(/^No service interval yet/); await press('Save interval'); expect(screen.getByText(/Enter a distance/)).toBeTruthy();
  await type('Time between services, months', '12'); await press('Save interval');
  expect(screen.getByText('Every 12 months')).toBeTruthy(); expect(screen.getByText('Set by you')).toBeTruthy();
});
test('fuel opens from Garage, not from the bottom bar, and goes back to Garage', async () => {
  await open('/', garage());
  expect(screen.queryAllByRole('tab', { name: /Fuel/ })).toHaveLength(0);
  expect(screen.queryAllByText('Vitals').length).toBeGreaterThan(0);
  await press('Plan or log fuel'); await settle();
  expect(screen.getByText('How far are you going?')).toBeTruthy(); expect(screen).toHavePathname('/fuel');
  await press('Go back'); await settle(); expect(screen).toHavePathname('/');
});
test('a trip date is saved, scheduled, shown in Garage and can be deleted', async () => {
  await open('/fuel', garage());
  await press('Set a trip date'); await press('Save trip'); expect(screen.getByText('Pick a day for your trip')).toBeTruthy();
  await type('Where to? (optional)', 'Kumasi'); expect(screen.getByLabelText('How far? (optional), km').props.value).toBe(''); await type('How far? (optional), km', '250'); await press(/^Trip date/); await press('In a week'); await press('Save trip'); await settle(1000);
  const day = addDays(todayISO(), 7);
  expect((await saved()).trips).toMatchObject([{ date: day, place: 'Kumasi', distance: 250, remind: 'day', vehicleId: 'v1' }]);
  expect((await saved()).prefs.reminders).toBe(false);
  const sent = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)![0]; const at = (sent.trigger as { date: Date }).date;
  expect(sent.content.title).toBe('Trip to Kumasi is today'); expect([todayISO(at), at.getHours()]).toEqual([day, 6]);
  await press('Go back'); await settle(); expect(screen.getByText('Trip to Kumasi')).toBeTruthy(); expect(screen.getByText('In 7 days, 250 km')).toBeTruthy();
  await press('Plan or log fuel'); await settle(); jest.mocked(Notifications.scheduleNotificationAsync).mockClear(); jest.mocked(Notifications.cancelAllScheduledNotificationsAsync).mockClear();
  await press(/^Delete Trip to Kumasi/); expect((await saved()).trips).toHaveLength(1); await press('Delete trip'); await settle(1000);
  expect((await saved()).trips).toEqual([]); expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled(); expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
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
  await type('Search an emergency', 'robbery'); expect(screen.getByLabelText('Call Police 191')).toBeTruthy();
  await type('Search an emergency', 'white smoke'); await press('White smoke'); await settle(); expect(screen).toHavePathname('/guide/smoke'); await press('Go back'); await settle();
  await press('Clear search'); await press('Car accident'); await settle(); expect(screen).toHavePathname('/guide/accident'); await press('Go back'); await settle();
  await press('Tyre problems'); await settle(); expect(screen.getByText('What happened to the tyre?')).toBeTruthy(); await press('Flat Tyre Emergency'); await settle(); expect(screen).toHavePathname('/guide/flat-tire'); await press('Go back'); await settle(); await press('Go back'); await settle();
  await press('All emergencies'); await settle(); expect(screen.getByText('Weather Emergencies')).toBeTruthy(); await press(/^After an accident/); await settle(); await press('Turn on hazard lights');
  await settle(); expect((await saved()).ticks.hazards).toBe(true);
});
test('map: refused location says so, an outage is not "nothing found"', async () => {
  await open('/map', garage());
  await settle(); expect(screen.getByText('No places listed within 10 km')).toBeTruthy();
  expect(screen.getByText(/needs your location/)).toBeTruthy(); expect(screen.getByLabelText('Accra').props.accessibilityState.selected).toBe(true);
  await press('Kumasi'); await settle(); expect(screen.getByLabelText('Kumasi').props.accessibilityState.selected).toBe(true); expect(decodeURIComponent((global.fetch as jest.Mock).mock.lastCall[0])).toContain('6.689,-1.624');
  (global.fetch as jest.Mock).mockRejectedValue(new Error('down')); await press('Search again from my location');
  await settle(); expect(screen.getByText("The list of places isn't loading")).toBeTruthy(); expect(screen.queryByText(/Google/)).toBeNull();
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
  await fireEvent(screen.getByLabelText('Service reminders'), 'valueChange', true);
  await settle(1500); expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
  await fireEvent(screen.getByLabelText('Service reminders'), 'valueChange', false);
  await settle(); expect((await saved()).prefs.reminders).toBe(false);
});
test('damaged data starts fresh and keeps a copy', async () => {
  await open('/', '{broken'); expect(await AsyncStorage.getItem('greg.data.damaged')).toBe('{broken');
});
test.each(['/signup', '/login', '/forgot-password', '/help', '/about', '/legal/privacy', '/legal/terms', '/no/such/page', '/checklist/essentials', '/category/cabin', '/category/nope', '/emergencies/all', '/emergencies/smoke-fire', '/guide/flat-tire', '/guide/nope', '/vehicle/v1', '/vehicle/nope'])('%s opens', async (url) => {
  await open(url, garage()); expect(screen.getAllByRole('header').length).toBeGreaterThan(0);
});

test('someone who knows their odometer can type it, and service dates need no readings', async () => {
  await open('/vehicle/new', garage({ vehicles: [], activeId: null }));
  await type('Search make or model', 'corolla'); await press(/^Toyota Corolla,/); await type('Year', '2020'); await press('Continue');
  await press('Week'); await type('How much fuel do you buy a week?', '350'); await press('I know my odometer'); await press('Continue'); expect(screen.getByText(/Enter the odometer reading as a number/)).toBeTruthy();
  await type('Odometer on your dashboard, km', '163,800'); await press('Continue');
  await fireEvent.press(screen.getByText('Engine oil')); await press(/^Service date/); await press('A month ago'); expect(screen.queryByLabelText(/Odometer then/)).toBeNull(); await press(/^Save vehicle and 1 date/); await settle();
  const d = await saved(); expect(d.vehicles[0]).toMatchObject({ odometer: 163800, usage: { guess: false, daily: 46.2 } });
  const days = daysBetween(addMonths(todayISO(), -1), todayISO()); expect(d.services[0].odometer).toBe(Math.round(163800 - 46.2 * days));
});
test('electric cars are asked for distance, not fuel', async () => {
  await open('/vehicle/new', garage({ vehicles: [], activeId: null })); await type('Search make or model', 'ioniq 5'); await press(/^Hyundai Ioniq 5,/); await type('Year', '2022'); await press('Continue');
  expect(screen.queryByText(/fuel do you buy/)).toBeNull(); await type('How far do you drive on a normal day?, km', '40'); await type('How long have you used this car?', '6'); await press('Months'); await press('Continue'); await press('Skip for now'); await settle();
  expect((await saved()).vehicles[0]).toMatchObject({ odometer: 7310, usage: { spend: null, daily: 40 } });
});
test('garage: the odometer has moved on by itself, and a dashboard reading corrects it', async () => {
  const usage = { spend: 50, per: 'day' as const, daily: 46.2, guess: true, from: { date: addDays(todayISO(), -10), km: 50000 } };
  await open('/', garage({ vehicles: [car({ odometer: 50000, usage })], services: [service('engine_oil', addDays(todayISO(), -40), 48614)] })); await settle();
  expect(screen.getByText('Nothing is due right now')).toBeTruthy();
  await press('Update odometer'); expect(screen.getByText(/from GH₵50 of fuel a day/)).toBeTruthy(); await type('Dashboard reading, km', '163800'); await press('Save reading'); await settle();
  const d = await saved(); expect(d.vehicles[0]).toMatchObject({ odometer: 163800, usage: { guess: false, from: { date: todayISO(), km: 163800 } } }); expect(d.services[0].odometer).toBe(48614 + 163800 - 50462); expect(screen.getByText('Nothing is due right now')).toBeTruthy();
  await press('Update odometer'); await type('Dashboard reading, km', '163000'); await press('Save reading'); await settle(); expect((await saved()).vehicles[0].odometer).toBe(163000); expect((await saved()).services[0].odometer).toBe(48614 + 163800 - 50462);
});
test('garage: a car added before can let GREG keep count, without changing its reading', async () => {
  await open('/', garage()); await press('Update odometer'); await press(/^Let GREG keep count/); await press('Save'); expect(screen.getByText('Enter the amount as a number')).toBeTruthy();
  await type('How much fuel do you buy a day?', '26'); expect(screen.getByText(/about 24 km a day/)).toBeTruthy(); await press('Save'); await settle(); expect((await saved()).vehicles[0]).toMatchObject({ odometer: 84210, usage: { daily: 24, guess: false } });
});

test('a car whose fuel and gearbox are unknown says exactly what is missing, and goes on once it is filled in', async () => {
  await open('/vehicle/new', garage({ vehicles: [], activeId: null })); await type('Search make or model', 'versa'); await press(/^Nissan Versa$/);
  await press('Continue'); expect(screen.getByText('Still to fix: year, fuel type and transmission')).toBeTruthy(); expect(screen.getByText('Choose a fuel type')).toBeTruthy(); expect(screen.getByText('Choose a transmission')).toBeTruthy(); expect(screen.getByText('Fuel type')).toBeTruthy();
  await type('Year', '2019'); expect(screen.getByText('Still to fix: fuel type and transmission')).toBeTruthy(); await press('Continue'); expect(screen.getByText('Specifications')).toBeTruthy();
  await press('Petrol'); expect(screen.queryByText('Choose a fuel type')).toBeNull(); expect(screen.getByText('Still to fix: transmission')).toBeTruthy(); await press('Automatic'); expect(screen.queryByText(/Still to fix/)).toBeNull();
  await press('Continue'); expect(screen.getByText('Step 2 of 3: your fuel')).toBeTruthy(); expect(screen.queryByText('Enter the amount as a number')).toBeNull();
});
test('garage: Edit opens this car, and its name opens the list of cars', async () => {
  await open('/', garage({ vehicles: [car(), car({ id: 'v2', make: 'Kia', model: 'Rio', nickname: 'Blue' })], activeId: 'v2' }));
  await press(/^Blue\. Your vehicles/); expect(screen.getByText('Your vehicles')).toBeTruthy(); await press(/^Toyota Corolla/); await settle(); expect((await saved()).activeId).toBe('v1');
  await press(/^Edit Toyota Corolla/); await settle(); expect(screen).toHavePathname('/vehicle/v1'); await type('Year', '1800'); await press('Save changes'); expect(screen.getByText('Still to fix: year')).toBeTruthy();
  await type('Year', '2018'); await press('Save changes'); await settle(); expect(screen).toHavePathname('/'); expect((await saved()).vehicles[0].year).toBe(2018);
});
test('Profile has its own place in the bottom bar, and the picture in Garage still opens it', async () => {
  await open('/', garage()); await press('Profile and settings'); await settle(); expect(screen).toHavePathname('/profile'); expect(screen.getByText('Appearance')).toBeTruthy();
  expect(screen.queryByLabelText('Go back')).toBeNull(); await fireEvent.press(screen.getAllByText('Garage').at(-1)!); await settle(); expect(screen).toHavePathname('/'); await fireEvent.press(screen.getAllByText('Profile').at(-1)!); await settle(); expect(screen).toHavePathname('/profile');
});
