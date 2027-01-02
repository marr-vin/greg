import type { SupabaseClient } from '@supabase/supabase-js';
import { toggleSign } from '@/lib/alerts';
import { addService, patchVehicle, removeVehicle, type AppData } from '@/lib/data';
import { newId } from '@/lib/format';
import { pull, push } from '@/lib/remote';
import { fromSnapshot, merge, same, toSnapshot, withServerIds, type Snapshot } from '@/lib/sync';
import { fakeDb } from './fakeDb';
import { car, garage, service } from './helpers';

/** One phone: its garage, and what it last saw on the server. */
class Phone {
  base: Snapshot | null = null;
  constructor(public data: AppData, private db: SupabaseClient, private user = 'u1') {}
  async sync() {
    const remote = await pull(this.db, this.user);
    this.data = withServerIds(this.data, newId); const mine = toSnapshot(this.data), want = merge(this.base, mine, remote);
    if (!same(want, mine)) this.data = fromSnapshot(want, this.data);
    this.base = remote; await push(this.db, this.user, want, remote, async (now) => { this.base = now; });
  }
}
const full = (): AppData => {
  let d = garage({ vehicles: [car({ intervals: { engine_oil: { months: 3, km: 4000 } }, paint: 'blue', shape: 'suv', restored: ['spark_plugs'] })], ticks: { a: true, b: false },
    tasks: [{ id: 't1', vehicleId: 'v1', title: 'Insurance', due: '2027-02-01', done: false, remind: 'before', remindAt: 1085 }], trips: [{ id: 'p1', vehicleId: 'v1', date: '2027-03-01', place: 'Kumasi', distance: 250.5, remind: 'day' }],
    fuelLogs: [{ id: 'f1', vehicleId: 'v1', date: '2026-12-01', distance: 312.4, litres: 25, notes: 'Shell' }], conditions: { v1: { engine_oil: { value: '2', date: '2026-12-30' } } } });
  d = addService(d, service('battery', '2026-01-01', 1000)); d = toggleSign(d, 'v1', 'brake_pads', 'grind', '2026-12-30');
  return { ...d, prefs: { ...d.prefs, name: 'Ama' } };
};
const setup = () => { const fake = fakeDb(); fake.tables.profiles.push({ id: 'u1', display_name: '', checklist: {}, greg_id: 'AB12-CD34' }); return { fake, db: fake as unknown as SupabaseClient }; };
const facts = (d: AppData) => toSnapshot(d);

test('a garage made before accounts moves online and back without losing anything', async () => {
  const { db, fake } = setup(), a = new Phone(full(), db), before = a.data; await a.sync();
  expect(a.data.vehicles[0].id).toMatch(/^[0-9a-f-]{36}$/); expect(a.data.activeId).toBe(a.data.vehicles[0].id); expect(a.data.services[0].vehicleId).toBe(a.data.vehicles[0].id);
  const b = new Phone(garage({ vehicles: [], activeId: null }), db); await b.sync();
  expect(facts(b.data)).toEqual(facts(a.data)); expect(b.data.activeId).toBe(a.data.vehicles[0].id); expect(b.data.prefs.name).toBe('Ama');
  expect(b.data.vehicles[0]).toMatchObject({ make: before.vehicles[0].make, intervals: before.vehicles[0].intervals, paint: 'blue', shape: 'suv', restored: ['spark_plugs'] }); expect(b.data.trips[0]).toMatchObject({ distance: 250.5, remind: 'day' });
  const writes = fake.state.writes; await a.sync(); await b.sync(); expect(fake.state.writes).toBe(writes);
});
test('two phones changed while apart both keep their changes, and deletions stick', async () => {
  const { db } = setup(), a = new Phone(full(), db); await a.sync(); const b = new Phone(garage({ vehicles: [], activeId: null }), db); await b.sync(); const v = a.data.vehicles[0].id;
  a.data = patchVehicle(a.data, v, { odometer: 99000 }); a.data = { ...a.data, tasks: [] };
  b.data = { ...b.data, trips: b.data.trips.map((t) => ({ ...t, place: 'Tamale' })), fuelLogs: [...b.data.fuelLogs, { id: newId(), vehicleId: v, date: '2027-01-01', distance: 10, litres: 1, notes: '' }] };
  await a.sync(); await b.sync(); await a.sync();
  for (const p of [a, b]) { expect(p.data.vehicles[0].odometer).toBe(99000); expect(p.data.tasks).toEqual([]); expect(p.data.trips[0].place).toBe('Tamale'); expect(p.data.fuelLogs).toHaveLength(2); }
  a.data = removeVehicle(a.data, v); await a.sync(); await b.sync(); expect(b.data).toMatchObject({ vehicles: [], services: [], trips: [], activeId: null });
});
test('a vehicle edited on one phone survives being deleted on another', async () => {
  const { db } = setup(), a = new Phone(full(), db); await a.sync(); const b = new Phone(garage({ vehicles: [], activeId: null }), db); await b.sync(); const v = a.data.vehicles[0].id;
  a.data = removeVehicle(a.data, v); b.data = patchVehicle(b.data, v, { nickname: 'Keep me' }); await a.sync(); await b.sync(); await a.sync(); expect(a.data.vehicles[0].nickname).toBe('Keep me');
});
test('offline keeps everything and sends it later', async () => {
  const { db, fake } = setup(), a = new Phone(full(), db); await a.sync(); fake.state.offline = true; a.data = patchVehicle(a.data, a.data.vehicles[0].id, { odometer: 90000 });
  await expect(a.sync()).rejects.toThrow(/Network/); expect(a.data.vehicles[0].odometer).toBe(90000); fake.state.offline = false; await a.sync(); expect(fake.tables.vehicles[0].odometer).toBe(90000);
});
test('moving to another account gives every row a new id, so nothing clashes', () => {
  const d = withServerIds(full(), newId), moved = withServerIds(d, newId, true), old = JSON.stringify(d);
  for (const list of [moved.vehicles, moved.services, moved.fuelLogs, moved.tasks, moved.trips]) for (const x of list) expect(old).not.toContain(x.id);
  expect(Object.keys(moved.signs)).toEqual([moved.vehicles[0].id]); expect(Object.keys(moved.conditions)).toEqual([moved.vehicles[0].id]); expect(moved.trips[0].vehicleId).toBe(moved.vehicles[0].id);
});
test('a value the database would refuse is trimmed, not sent', () => {
  const d = full(); d.fuelLogs[0].distance = 0.001; d.tasks[0].title = 'x'.repeat(500); d.trips[0].distance = 1e12; const s = toSnapshot(d); expect(Object.values(s.tables.trips)[0].distance_km).toBeLessThan(1e8);
  expect(Object.values(s.tables.fuel_records)[0].distance_km).toBe(0.01); expect(String(Object.values(s.tables.tasks)[0].title)).toHaveLength(200);
});
test('a task remembered from before reminders existed does not look edited', () => {
  const d = garage({ tasks: [{ id: 't1', vehicleId: 'v1', title: 'Insurance', due: '2027-02-01', done: false }] }), now = toSnapshot(d), base = JSON.parse(JSON.stringify(now)) as typeof now, gone = JSON.parse(JSON.stringify(now)) as typeof now;
  delete base.tables.tasks.t1.remind; delete base.tables.tasks.t1.remind_at; gone.tables.tasks = {};
  expect(merge(base, now, gone).tables.tasks).toEqual({});
});
