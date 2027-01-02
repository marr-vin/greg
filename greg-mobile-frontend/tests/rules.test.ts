import catalogue from '@/data/catalogue.json';
import { indexCatalogue, searchCatalogue, type CatalogueCar } from '@/lib/catalogue';
import { PARTS, TIERS_COMPLETE } from '@/data/components';
import { addService, countsText, nextByDistance, parseData, partState, partStates, removeVehicle, visibleParts } from '@/lib/data';
import { categoryHeadline, categoryStates, tally } from '@/lib/categories';
import { CATEGORIES } from '@/data/groups';
import { ADVICE } from '@/data/advice';
import { CONDITIONS } from '@/data/components';
import { toggleSign } from '@/lib/alerts';
import { addMonths, daysBetween } from '@/lib/dates';
import { formatNumber, parseNumber } from '@/lib/format';
import { averageUse, fillUpsNeeded, predictFuel } from '@/lib/fuel';
import { formatTime } from '@/lib/tasks';
import type { Task } from '@/lib/data';
import { allReminders, planReminders } from '@/lib/reminders';
import { countdown, planTripReminders, saveTrip, upcomingTrips, weekday, type Trip } from '@/lib/trips';
import { evaluate, gaugeText, statusFromDays, statusFromKm, usedShare } from '@/lib/status';
import * as check from '@/lib/validate';
import { cleanLine, cleanNotes, safeText } from '@/lib/clean';
import { toSnapshot } from '@/lib/sync';
import { car, garage, service } from './helpers';
const TODAY = '2026-12-25', OIL = { km: 10000, months: 6 };

describe('status', () => {
  test('distance thresholds match the live database', () => {
    expect([-1, 0, 499, 500, 1499, 1500].map(statusFromKm)).toEqual(['overdue', 'due', 'due', 'due_soon', 'due_soon', 'good']);
  });
  test('day thresholds match the live database', () => { expect([-1, 0, 6, 7].map(statusFromDays)).toEqual(['overdue', 'due_soon', 'due_soon', 'good']); });
  test('the gauge follows whichever limit decides the status', () => {
    const byKm = evaluate(OIL, { date: '2026-12-01', odometer: 9000 }, 16500, TODAY), late = evaluate(OIL, { date: '2026-01-01', odometer: 9000 }, 9100, TODAY);
    expect(gaugeText(byKm)).toEqual({ value: '2,500', unit: 'km left' }); expect(usedShare(byKm, OIL)).toBeCloseTo(0.75);
    expect(gaugeText(late)).toEqual({ value: '177', unit: 'days overdue' }); expect(usedShare(late, OIL)).toBe(1);
    const none = evaluate(OIL, null, 9000, TODAY); expect(gaugeText(none)).toBeNull(); expect(usedShare(none, OIL)).toBeNull();
  });
  test('a part past its date is overdue even when its distance is only due soon', () => {
    expect(evaluate(OIL, { date: '2026-01-01', odometer: 9000 }, 18000, TODAY)).toMatchObject({ status: 'overdue', limitedBy: 'days', kmLeft: 1000 });
  });
  test('distance wins when it is worse', () => { expect(evaluate(OIL, { date: '2026-12-01', odometer: 1000 }, 200000, TODAY)).toMatchObject({ status: 'overdue', limitedBy: 'km', kmLeft: -189000 }); });
  test('no record is never Good', () => { expect(evaluate(OIL, null, 5, TODAY).status).toBe('no_record'); });
  test('a part with no agreed interval says so', () => { expect(evaluate(null, { date: TODAY, odometer: 1 }, 1, TODAY).status).toBe('no_interval'); });
  test('a date without a reading still works', () => { expect(evaluate(OIL, { date: '2026-06-28', odometer: null }, 9, TODAY)).toMatchObject({ status: 'due_soon', daysLeft: 3, kmLeft: null }); });
  test("the web build's bug is gone: 2015 oil at 200,000 km is overdue", () => {
    const d = garage({ vehicles: [car({ odometer: 200000 })], services: [service('engine_oil', '2015-01-01', 1000)] });
    expect(partState(d, d.vehicles[0], 'engine_oil', TODAY).status).toBe('overdue');
  });
});
describe('dates and numbers', () => {
  test('month ends', () => { expect(addMonths('2026-08-31', 6)).toBe('2027-02-28'); expect(addMonths('2027-08-31', 6)).toBe('2028-02-29'); expect(addMonths('2026-01-31', -1)).toBe('2025-12-31'); });
  test('days across a year', () => { expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7); });
  test('numbers', () => {
    expect(formatNumber(84210)).toBe('84,210'); expect(formatNumber(1234567.891, 2)).toBe('1,234,567.89');
    expect(['84,210', '84 210', '12.5', '', 'abc', '1.2.3', '-4'].map(parseNumber)).toEqual([84210, 84210, 12.5, null, null, null, -4]);
  });
});
describe('fuel', () => {
  const log = { distance: 100, litres: 8.2 };
  test('no prediction below two logs', () => { expect(predictFuel([], 50)).toBeNull(); expect(predictFuel([log], 50)).toBeNull(); });
  test('the design example', () => { expect(predictFuel([log, log], 50)).toEqual({ litres: 4.1, confidence: 'medium', logs: 2 }); });
  test('confidence steps', () => { expect(predictFuel(Array(4).fill(log), 50)!.confidence).toBe('medium'); expect(predictFuel(Array(5).fill(log), 50)!.confidence).toBe('high'); });
  test('average weights by distance', () => { expect(averageUse([{ distance: 100, litres: 10 }, { distance: 300, litres: 18 }])).toBeCloseTo(7); });
  test('prompts', () => { expect([0, 1, 2].map(fillUpsNeeded)).toEqual(['Add 2 fill-ups to get a prediction', 'Add 1 more fill-up to get a prediction', null]); });
  test('zero trip', () => { expect(predictFuel([log, log], 0)).toBeNull(); });
});
describe('vehicles', () => {
  test('20 parts; electric and diesel hide the right ones', () => {
    expect(PARTS).toHaveLength(20); expect(new Set(PARTS.map((p) => p.key)).size).toBe(20);
    const keys = (fuel: 'Petrol' | 'Electric' | 'Diesel', restored: string[] = []) => visibleParts({ fuel, restored }).map((p) => p.key);
    expect(keys('Petrol')).toHaveLength(20);
    for (const k of ['engine_oil', 'spark_plugs', 'exhaust_emissions', 'fuel_system']) expect(keys('Electric')).not.toContain(k);
    expect(keys('Diesel')).not.toContain('spark_plugs'); expect(keys('Electric', ['engine_oil'])).toContain('engine_oil');
  });
  test('tier filters stay off until every part has a tier', () => { expect(TIERS_COMPLETE).toBe(false); });
  test('deleting a vehicle removes everything it owns', () => {
    const d = garage({ vehicles: [car(), car({ id: 'v2' })], services: [service('battery', TODAY, 1), service('battery', TODAY, 1, { vehicleId: 'v2' })], conditions: { v1: { x: { value: '1', date: TODAY } } }, tasks: [{ id: 't', vehicleId: 'v1', title: 'x', due: null, done: false }] });
    const r = removeVehicle(d, 'v1');
    expect(r).toMatchObject({ activeId: 'v2', tasks: [], conditions: {} }); expect(r.services).toHaveLength(1);
  });
  test('the newest service counts, whatever order it was typed in', () => {
    const d = garage({ services: [service('engine_oil', '2026-12-01', 84000), service('engine_oil', '2025-01-01', 60000)] });
    expect(partState(d, d.vehicles[0], 'engine_oil', TODAY).status).toBe('good');
  });
  test('a higher service reading moves the odometer; a lower one does not', () => {
    expect(addService(garage(), service('tires', TODAY, 85000)).vehicles[0].odometer).toBe(85000); expect(addService(garage(), service('tires', TODAY, 100)).vehicles[0].odometer).toBe(84210);
  });
  test('summary and sort', () => {
    const d = garage({ services: [service('engine_oil', '2026-12-01', 70000), service('brake_fluid', '2026-12-01', 45000), service('air_filter', '2026-12-01', 66000)] });
    const s = partStates(d, d.vehicles[0], TODAY);
    expect(s[0].part.key).toBe('engine_oil'); expect(countsText(s)).toBe('1 overdue, 2 due soon'); expect(nextByDistance(s)!.part.key).toBe('brake_fluid');
  });
  test('an owner interval replaces the default', () => {
    const d = garage({ vehicles: [car({ intervals: { ac_system: { km: null, months: 12 } } })], services: [service('ac_system', '2025-01-01', null)] });
    expect(partState(d, d.vehicles[0], 'ac_system', TODAY).status).toBe('overdue');
  });
  test('damaged data throws and a missing active vehicle is repaired', () => {
    for (const bad of ['', '{}', 'null', '{"version":1}', '{"version":1,"vehicles":[],"tasks":3}']) expect(() => parseData(bad)).toThrow();
    expect(parseData(JSON.stringify({ ...garage(), activeId: 'gone' })).activeId).toBe('v1');
  });
  test('catalogue is complete', () => {
    const cars: CatalogueCar[] = catalogue, names = cars.map((c) => `${c.make} ${c.model}`);
    expect(cars.length).toBeGreaterThan(2500); expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(cars.length);
    expect(cars.every((c) => c.make && c.model && c.make.length <= 40 && c.model.length <= 40 && [1, 2, 3].includes(c.tier))).toBe(true);
    // A value is either real or left for the owner, never a placeholder.
    expect(cars.every((c) => [undefined, 'Petrol', 'Diesel', 'Hybrid', 'Electric'].includes(c.fuel) && [undefined, 'Automatic', 'Manual'].includes(c.transmission) && c.engine !== '')).toBe(true);
    for (const n of ['Nissan Versa', 'Ferrari Roma', 'Bugatti Chiron', 'Ford Focus', 'Mazda CX-5', 'Toyota Vitz', 'Kia Morning', 'Daewoo Matiz', 'Opel Astra', 'Kantanka Onantefo', 'Lexus RX 350', 'Mercedes-Benz C300']) expect(names).toContain(n);
  });
  test('search finds cars however they are typed', () => {
    const index = indexCatalogue(catalogue), first = (q: string) => { const c = searchCatalogue(index, q)[0]; return c && `${c.make} ${c.model}`; };
    expect(first('versa')).toBe('Nissan Versa'); expect(first('crv')).toBe('Honda CR-V'); expect(first('f150')).toBe('Ford F-150'); expect(first('mazda 3')).toBe('Mazda Mazda3'); expect(first('benz c300')).toBe('Mercedes-Benz C300'); expect(first('Toyota Corolla')).toBe('Toyota Corolla');
    expect(searchCatalogue(index, 'citroen')[0].make).toBe('Citroën'); expect(searchCatalogue(index, 'bugatti').length).toBeGreaterThan(5);
    expect(searchCatalogue(index, 'MG').slice(0, 20).every((c) => c.make === 'MG')).toBe(true);
    expect(searchCatalogue(index, 'zzzz')).toEqual([]); expect(searchCatalogue(index, ' - ')).toEqual([]);
  });
});
describe('validation', () => {
  test('fuel rejects zero, negative and text', () => { for (const x of ['0', '-3', 'x', '']) expect(check.positive(x, 'the litres')).toBeTruthy(); expect(check.positive('0.5', 'the litres')).toBeNull(); });
  test('odometer must go up', () => { expect(check.newOdometer('84210', 84210)).toBeTruthy(); expect(check.newOdometer('84,211', 84210)).toBeNull(); });
  test('numbers have a sensible top', () => {
    expect(check.positive('50250', 'the distance', check.MAX.tripKm)).toBe('Check the distance. It looks too high'); expect(check.positive('20000', 'the distance', check.MAX.tripKm)).toBeNull(); expect(check.positive('9'.repeat(400), 'the litres', check.MAX.litres)).toBeTruthy();
    for (const x of ['1e5', '0x10', '12,5', '--1', 'NaN', 'Infinity', '٣', '0.001', '1;drop table vehicles']) expect(check.positive(x, 'the distance', check.MAX.tripKm)).toBeTruthy();
    expect(check.zeroOrMore('0', 'the distance', check.MAX.dailyKm)).toBeNull(); expect(check.zeroOrMore('2001', 'the distance', check.MAX.dailyKm)).toBeTruthy(); expect(check.odometer('2000001')).toBeTruthy();
  });
  test('names and words need something readable', () => {
    for (const x of ['', '   ', '...', '\u200b\u200b', '\u0000']) expect(check.words(x, 'no')).toBe('no');
    for (const x of ['208', 'CR-V', 'Škoda', 'ë-C4', 'Ɛkua']) expect(check.words(x, 'no')).toBeNull();
    expect(check.displayName('12')).toBeTruthy(); expect(check.displayName('\u200bA\u200b')).toBeTruthy(); expect(check.displayName('Nana Yaa')).toBeNull(); expect(check.displayName("N'Dour-Ɔsei")).toBeNull();
  });
  test('email', () => {
    for (const x of ['ama@example.com', 'a.b+c@mail.co.uk', "o'brien@x-y.org", ' ama@example.com ']) expect(check.email(x)).toBeNull();
    for (const x of ['', 'ama', 'ama@', '@x.com', 'a@b', 'a@b.c', 'a..b@x.com', '.a@x.com', 'a@x..com', 'a@-x.com', 'a b@x.com', 'a@x.com,b@x.com', '<a@x.com>', `${'a'.repeat(250)}@x.com`]) expect(check.email(x)).toBeTruthy();
  });
  test('new passwords', () => {
    for (const x of ['correct horse battery', 'Tr0ub4dor&3', 'kɛnkey ne mako', 'é'.repeat(4) + 'abcd1234']) expect(check.password(x)).toBeNull();
    for (const x of ['short', 'password', 'Password1!', 'qwerty123', '12345678', '87654321', 'aaaaaaaaaa', 'abababab', 'x1y2z3w4'.repeat(10), 'é'.repeat(30) + 'abcdefghijklm']) expect(check.password(x)).toBeTruthy();
    expect(check.password('amamensah@x.com', 'AmaMensah@x.com')).toBeTruthy(); expect(check.password('amamensah', 'amamensah@x.com')).toBeTruthy();
  });
  test('hidden characters and broken emoji never reach the database', () => {
    expect(cleanLine('  To\u0000yo\u202Eta \n\t Corolla\u200B ')).toBe('Toyota Corolla'); expect(cleanNotes(' a\r\nb\u0007 ')).toBe('a\nb'); expect(cleanLine('My car 🚗')).toBe('My car 🚗'); expect(cleanLine('Ama \u200b  Mensah')).toBe('Ama Mensah'); expect(cleanLine('My car \uD83D')).toBe('My car');
    expect(safeText(`${'x'.repeat(9)}🚗`, 10)).toBe('x'.repeat(9));
    const d = garage({ tasks: [{ id: 't', vehicleId: 'v1', title: '\u0000', due: null, done: false }], services: [service('battery', '2026-01-01', 1, { notes: 'ok\u0000\uD83D' })], vehicles: [car({ make: '\u200b', nickname: 'x'.repeat(500), engine: '\uDE97' })] });
    const sent = JSON.stringify(toSnapshot(d)); expect(sent).not.toMatch(/\\u0000|\\ud83d|\\ude97/i); expect(Object.values(toSnapshot(d).tables.tasks)[0].title).toBe('Task'); expect(String(Object.values(toSnapshot(d).tables.vehicles)[0].nickname)).toHaveLength(80);
  });
  test('a service cannot be older than the car', () => { expect(check.pastDate('2018-12-31', TODAY, 2020)).toMatch(/before your 2020 vehicle/); expect(check.pastDate('2019-06-01', TODAY, 2020)).toBeNull(); });
  test('vin', () => { expect(check.vin('1HGCM82633A004352')).toBeNull(); for (const x of ['', 'ABC', '1HGCM82633A00435O', '1HGCM82633A0043521']) expect(check.vin(x)).toBeTruthy(); });
  test('future service dates', () => { expect(check.pastDate('2026-12-26', TODAY)).toBeTruthy(); expect(check.pastDate(TODAY, TODAY)).toBeNull(); });
});
describe('reminders', () => {
  test('plans the warning and the due day, and nags once for overdue parts', () => {
    const d = garage({ services: [service('engine_oil', '2026-12-20', 84000), service('tires', '2020-01-01', 1000)], tasks: [{ id: 't', vehicleId: 'v1', title: 'Renew insurance', due: '2027-01-10', done: false }, { id: 'u', vehicleId: 'v1', title: 'Done', due: '2027-01-11', done: true }] });
    expect(planReminders(d, TODAY)).toEqual([
      { date: '2026-12-26', title: 'Toyota Corolla 2020 needs attention', body: 'Tyres' }, 
      { date: '2027-06-14', title: 'Engine oil is due soon', body: 'Toyota Corolla 2020: due in 6 days.' }, { date: '2027-06-20', title: 'Engine oil is due today', body: 'Toyota Corolla 2020' },
    ]);
  });
  const task = (over: Partial<Task> = {}): Task => ({ id: 't', vehicleId: 'v1', title: 'Renew insurance', due: '2027-01-10', done: false, ...over });
  test('tasks go out on their own, at the time chosen, even with service reminders off', () => {
    const plan = (t: Task, today = '2027-01-01', h = 8, m = 0) => allReminders(garage({ tasks: [t] }), today, h, m);
    expect(plan(task())).toEqual([{ date: '2027-01-10', hour: 9, minute: 0, title: 'Renew insurance', body: 'Toyota Corolla 2020: due today.', go: '/' }]);
    expect(plan(task({ remind: 'before', remindAt: 1095 }))).toEqual([{ date: '2027-01-09', hour: 18, minute: 15, title: 'Renew insurance', body: 'Toyota Corolla 2020: due tomorrow.', go: '/' }]);
    for (const t of [task({ done: true }), task({ due: null }), task({ remind: 'none' }), task({ vehicleId: 'gone' })]) expect(plan(t)).toEqual([]);
    // Due today still counts until its minute, and never after.
    expect([[8, 59], [9, 0]].map(([h, m]) => plan(task(), '2027-01-10', h, m).length)).toEqual([1, 0]);
    expect(plan(task({ remind: 'before' }), '2027-01-10')).toEqual([]); expect(plan(task({ remindAt: 5000, remind: 'x' as never }))).toMatchObject([{ hour: 9, minute: 0 }]);
  });
  test('times read the way people say them', () => { expect([0, 540, 720, 1095, 1439].map(formatTime)).toEqual(['12:00 am', '9:00 am', '12:00 pm', '6:15 pm', '11:59 pm']); });
  test('stays under the iOS limit', () => { expect(allReminders(garage({ tasks: Array.from({ length: 90 }, (_, i) => task({ id: `${i}` })) }), TODAY, 1)).toHaveLength(50); });
});
describe('trips', () => {
  const trip = (over: Partial<Trip> = {}): Trip => ({ id: 't', vehicleId: 'v1', date: '2027-01-10', place: 'Kumasi', distance: 250, remind: 'day', ...over });
  const fuelLogs = [1, 2].map((n) => ({ id: `${n}`, vehicleId: 'v1', date: '2026-12-01', distance: 100, litres: 8, notes: '' }));
  test('older saved data without trips still opens', () => { const { trips: _t, ...old } = garage(); expect(parseData(JSON.stringify(old)).trips).toEqual([]); });
  test('goes out at 6:00 on the day, or 18:00 the evening before', () => {
    expect(planTripReminders(garage({ trips: [trip()], fuelLogs }), '2027-01-01', 12)).toEqual([{ date: '2027-01-10', hour: 6, title: 'Trip to Kumasi is today', body: '250 km, about 20.0 L. Check your fuel and tyres before you go.' }]);
    expect(planTripReminders(garage({ trips: [trip({ remind: 'before', place: '', distance: null })] }), '2027-01-01', 12)).toEqual([{ date: '2027-01-09', hour: 18, title: 'Trip is tomorrow', body: 'Check your fuel and tyres before you go.' }]);
  });
  test('kept until its hour, never after, never when switched off', () => {
    const n = (t: Trip, today: string, hour: number) => planTripReminders(garage({ trips: [t] }), today, hour).length;
    expect([n(trip(), '2027-01-10', 5), n(trip(), '2027-01-10', 6), n(trip({ remind: 'before' }), '2027-01-09', 17), n(trip({ remind: 'before' }), '2027-01-09', 18), n(trip({ remind: 'none' }), '2027-01-01', 1)]).toEqual([1, 0, 1, 0, 0]);
  });
  test('works with service reminders off, and is not pushed out by them', () => {
    const tasks = Array.from({ length: 90 }, (_, i) => ({ id: `${i}`, vehicleId: 'v1', title: 'x', due: '2027-01-05', done: false })), d = garage({ tasks, trips: [trip()] });
    expect(allReminders({ ...d, tasks: [] }, '2027-01-01', 1)).toHaveLength(1);
    const on = allReminders({ ...d, prefs: { ...d.prefs, reminders: true } }, '2027-01-01', 1);
    expect(on).toHaveLength(50); expect(on.at(-1)!.title).toBe('Trip to Kumasi is today');
  });
  test('soonest first, passed trips cleared, and gone with the vehicle', () => {
    const d = saveTrip(garage({ trips: [trip({ id: 'old', date: '2026-12-01' }), trip({ id: 'far', date: '2027-03-01' })] }), trip(), '2027-01-01');
    expect(upcomingTrips(d, 'v1', '2027-01-01').map((t) => t.id)).toEqual(['t', 'far']); expect(d.trips).toHaveLength(2);
    expect(removeVehicle(d, 'v1').trips).toEqual([]);
    expect([countdown('2027-01-01', '2027-01-01'), countdown('2027-01-02', '2027-01-01'), countdown('2027-01-10', '2027-01-01'), weekday('2027-01-10')]).toEqual(['Today', 'Tomorrow', 'In 9 days', 'Sun']);
  });
});
describe('categories', () => {
  test('every part has a section', () => { expect([...new Set(CATEGORIES.flatMap((c) => Object.keys(c.parts)))].sort()).toEqual(PARTS.map((p) => p.key).sort()); });
  test('totals count brake fluid once, though two sections show it', () => {
    const d = garage({ services: [service('brake_fluid', '2020-01-01', 1000)] }), s = partStates(d, d.vehicles[0], '2027-01-01'), all = categoryStates(s);
    expect(tally(s)).toEqual({ urgent: 0, overdue: 1, dueSoon: 0, upToDate: 0, tracked: 1 }); expect(all.filter((c) => c.overdue).map((c) => c.id)).toEqual(['fluids', 'brakes']);
    expect(all[0].states[0].part.key).toBe('brake_fluid'); expect(all.map((c) => categoryHeadline(c.states)).slice(0, 2)).toEqual(['1 part is overdue', 'No service dates yet']);
  });
  test('an electric car is not told about oil', () => {
    const d = garage({ vehicles: [car({ fuel: 'Electric' })] }), fluids = categoryStates(partStates(d, d.vehicles[0], '2027-01-01')).find((c) => c.id === 'fluids')!;
    expect(fluids.summary).toBe('Coolant, gearbox');
  });
});
describe('warning signs and pictures', () => {
  const state = (d: ReturnType<typeof garage>, part: string) => partState(d, d.vehicles[0], part, TODAY);
  const pick = (part: string, value: string, date = TODAY) => ({ v1: { [part]: { value, date } } });
  const fresh = [service('engine_oil', '2026-12-01', 84000)];
  test('every entry belongs to a real part, and ids are unique', () => {
    const keys = PARTS.map((p) => p.key);
    for (const [k, a] of Object.entries(ADVICE)) { expect(keys).toContain(k); expect(new Set(a.signs.map((x) => x.id)).size).toBe(a.signs.length); }
    for (const [k, c] of Object.entries(CONDITIONS)) { expect(keys).toContain(k); for (const o of c.options) expect(!!o.picture !== !!o.image).toBe(true); for (const o of c.options) expect(!!o.reason).toBe(o.level !== 'ok'); }
    expect(keys.filter((k) => !ADVICE[k]).sort()).toEqual(['brake_fluid', 'safety_airbags']);
  });
  test('amber, brown and black oil lead to good, check soon and act now', () => {
    expect(['1', '2', '3'].map((v) => state(garage({ services: fresh, conditions: pick('engine_oil', v) }), 'engine_oil').status)).toEqual(['good', 'check_soon', 'act_now']);
  });
  test('black oil alone is only a check on a diesel', () => {
    expect(state(garage({ vehicles: [car({ fuel: 'Diesel' })], services: fresh, conditions: pick('engine_oil', '3') }), 'engine_oil').status).toBe('check_soon');
  });
  test('a mild sign never hides that something is overdue; a serious one outranks it', () => {
    const late = [service('battery', '2020-01-01', 1000)], base = garage({ services: late });
    const mild = toggleSign(base, 'v1', 'battery', 'crank', TODAY), bad = toggleSign(mild, 'v1', 'battery', 'damage', TODAY);
    expect(state(mild, 'battery')).toMatchObject({ status: 'overdue', alert: { level: 'soon' } });
    expect(state(bad, 'battery')).toMatchObject({ status: 'act_now', schedule: 'overdue', note: 'Swelling, leaks or a rotten-egg smell and 1 more' });
    expect(toggleSign(toggleSign(bad, 'v1', 'battery', 'damage', TODAY), 'v1', 'battery', 'crank', TODAY).signs).toEqual({ v1: {} });
  });
  test('a part with no dates still raises an alert', () => { expect(state(toggleSign(garage(), 'v1', 'brake_pads', 'grind', TODAY), 'brake_pads').status).toBe('act_now'); });
  test('a service clears older reports, but adding an old one does not', () => {
    const d = toggleSign(garage({ conditions: pick('engine_oil', '3') }), 'v1', 'engine_oil', 'noise', TODAY);
    const done = addService(d, service('engine_oil', TODAY, 84210)), old = addService(d, service('engine_oil', '2026-01-01', 70000));
    expect([done.conditions, done.signs]).toEqual([{ v1: {} }, { v1: {} }]); expect(state(done, 'engine_oil').status).toBe('good');
    expect(state(old, 'engine_oil').status).toBe('act_now');
  });
  test('pictures saved before pictures counted are ignored once a later service exists', () => {
    expect(state(garage({ services: fresh, conditions: pick('engine_oil', '3', '2026-11-01') }), 'engine_oil').status).toBe('good');
  });
  test('reports reach reminders without losing the due date, and go with the vehicle', () => {
    const d = toggleSign(garage({ services: fresh }), 'v1', 'engine_oil', 'noise', TODAY), out = planReminders(d, TODAY);
    expect(out[0]).toMatchObject({ title: 'Toyota Corolla 2020 needs attention', body: 'Engine oil' }); expect(out.map((x) => x.title)).toContain('Engine oil is due today');
    expect(removeVehicle(d, 'v1').signs).toEqual({});
  });
  test('older saved data without signs still opens', () => { const { signs: _s, ...old } = garage(); expect(parseData(JSON.stringify(old)).signs).toEqual({}); });
});
