import { addService, partState, setOdometer } from '@/lib/data';
import { planReminders } from '@/lib/reminders';
import { fromSnapshot, same, toSnapshot } from '@/lib/sync';
import { drivenIn, keepCount, kmPerDay, kmPerLitre, odometerOn, PRICES, readUsage, type Usage } from '@/lib/usage';
import { car, garage, service } from './helpers';
const U: Usage = { spend: 50, per: 'day', daily: 40, guess: true, from: { date: '2027-01-02', km: 43800 } };
const counted = (over = {}) => garage({ vehicles: [car({ odometer: 43800, usage: U, ...over })] });

test('cedis become kilometres', () => {
  expect(kmPerDay(50, 'day', 'Petrol', 'sedan', { Petrol: 15, Diesel: 17 })).toBe(40); expect(kmPerDay(350, 'week', 'Petrol', 'sedan', { Petrol: 15, Diesel: 17 })).toBe(40);
  expect(drivenIn(36, 40)).toBe(43830); expect(drivenIn(1200, 2000)).toBe(999999);
  expect(kmPerLitre('Diesel', 'pickup')).toBeGreaterThan(kmPerLitre('Petrol', 'pickup')); expect(kmPerLitre('Hybrid', 'sedan')).toBe(18); expect(kmPerDay(17, 'day', 'Diesel', 'suv', PRICES)).toBe(11.3);
  const logs = [{ distance: 100, litres: 10 }, { distance: 100, litres: 10 }]; expect(kmPerLitre('Petrol', 'sedan', logs)).toBe(10); expect(kmPerLitre('Petrol', 'sedan', logs.slice(1))).toBe(12); expect(kmPerLitre('Petrol', 'sedan', [{ distance: 1, litres: 900 }, { distance: 1, litres: 900 }])).toBe(3);
});
test('the count moves on each day, never twice, and never back', () => {
  const d = counted(), a = keepCount(d, '2027-01-12'); expect(a.vehicles[0].odometer).toBe(44200); expect(keepCount(a, '2027-01-12')).toBe(a); expect(keepCount(keepCount(d, '2027-01-07'), '2027-01-12')).toEqual(a);
  expect(keepCount(d, '2020-01-01').vehicles[0].odometer).toBe(43800); const plain = garage(); expect(keepCount(plain, '2030-01-01')).toBe(plain);
  expect(odometerOn(d.vehicles[0], '2026-12-03')).toBe(42600); expect(odometerOn(d.vehicles[0], '2010-01-01')).toBe(0);
});
test('a dashboard reading moves worked-out service readings with it, so nothing looks overdue', () => {
  const d = { ...counted(), services: [service('engine_oil', '2026-12-03', 42600), service('battery', '2026-12-03', null), service('engine_oil', '2026-12-03', 500, { id: 'other', vehicleId: 'v2' })] };
  const before = partState(d, d.vehicles[0], 'engine_oil', '2027-01-02').kmLeft, e = setOdometer(d, 'v1', 163800, '2027-01-02');
  expect(partState(e, e.vehicles[0], 'engine_oil', '2027-01-02').kmLeft).toBe(before); expect(e.services.map((s) => s.odometer)).toEqual([162600, null, 500]); expect(e.vehicles[0].usage).toMatchObject({ guess: false, from: { km: 163800 } });
  expect(setOdometer(e, 'v1', 164000, '2027-01-02').services[0].odometer).toBe(162600);
  const manual = { ...garage(), services: [service('tires', '2026-12-01', 80000)] }; expect(setOdometer(manual, 'v1', 90000, '2027-01-02')).toMatchObject({ vehicles: [{ odometer: 90000 }], services: [{ odometer: 80000 }] }); expect(setOdometer(manual, 'v1', 90000, '2027-01-02').vehicles[0].usage).toBeUndefined();
  expect(addService(counted(), service('tires', '2027-01-02', 50000)).vehicles[0]).toMatchObject({ odometer: 50000, usage: { from: { km: 50000 } } });
});
test('a day passing is not a change to send, and both phones show the same number', () => {
  const id = '11111111-1111-4111-8111-111111111111', d = { ...counted({ id }), activeId: id }, later = keepCount(d, '2027-03-01'); expect(same(toSnapshot(d), toSnapshot(later))).toBe(true);
  const other = keepCount(fromSnapshot(toSnapshot(later), garage()), '2027-03-01'); expect(other.vehicles[0].odometer).toBe(later.vehicles[0].odometer); expect(other.vehicles[0].usage).toEqual(U); expect(toSnapshot(garage()).tables.vehicles.v1.app_settings).not.toHaveProperty('usage.daily');
  for (const x of [null, 1, {}, { daily: -1 }, { daily: 5, from: { km: 1, date: 'x' } }, { daily: 1e9, from: { km: 1, date: '2027-01-01' } }]) expect(readUsage(x)).toBeUndefined();
});
test('a distance limit now gets a reminder on the day it will be reached, and the earlier day wins', () => {
  const d = { ...counted({ usage: { ...U, daily: 100 } }), services: [service('engine_oil', '2027-01-02', 43800)] };
  const oil = planReminders(d, '2027-01-02').filter((r) => r.title.startsWith('Engine oil')); expect(oil.map((r) => r.date)).toEqual(['2027-02-15', '2027-02-21']); // 5,000 km at 100 a day, long before 6 months
  const slow = { ...d, vehicles: [{ ...d.vehicles[0], usage: { ...U, daily: 0 } }] }; expect(planReminders(slow, '2027-01-02').filter((r) => r.title.startsWith('Engine oil')).at(-1)!.date).toBe('2027-07-02');
});
