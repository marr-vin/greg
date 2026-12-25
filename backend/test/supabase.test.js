// Runs against a real, EMPTY scratch Postgres database (15 or later).
// Set GREG_TEST_DB to its connection string. Skipped otherwise. Never use a live database.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createSupabaseGregService } from '../src/supabase-service.js';
import { createPsqlClient, psql } from './support/psql-client.js';

const db = process.env.GREG_TEST_DB;
const options = { skip: db ? false : 'GREG_TEST_DB is not set' };
const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';
const as = (user, fetchFn) => createSupabaseGregService({ supabase: createPsqlClient(db, user), fetchFn });
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const newCar = async (service, extra = {}, history) => (await service.createCar({ make: 'Toyota', model: 'Corolla', year: 2020, odometer: 50000, ...extra }, history)).car;
const vital = async (service, id, key) => (await service.getCarVitals(id)).vitals.find((v) => v.key === key);

before(() => {
  if (!db) return;
  psql(db, readFileSync(new URL('./support/supabase-stub.sql', import.meta.url), 'utf8'));
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) psql(db, readFileSync(new URL(file, dir), 'utf8'));
  psql(db, `insert into auth.users (id, raw_user_meta_data) values ('${ALICE}', '{"display_name":"Alice"}'), ('${BOB}', null)`);
});

test('database rules match the recovered JSON', options, () => {
  const { maintenanceComponents } = JSON.parse(readFileSync(new URL('../data/greg-rules.json', import.meta.url), 'utf8'));
  const rows = JSON.parse(psql(db, 'select json_agg(c order by priority) from public.maintenance_components c'));
  assert.deepEqual(
    rows.map((r) => [r.key, r.label, r.interval_months, r.interval_km, r.priority, r.tier, r.why]),
    maintenanceComponents.map((c) => [c.key, c.label, c.months, c.km, c.priority, c.tier, c.why]));
});

test('sign-up creates a profile', options, async () => {
  assert.equal((await as(ALICE).getProfileOverview()).user.name, 'Alice');
  assert.equal((await as(BOB).getProfileOverview()).user.name, 'Driver');
  assert.equal((await as(BOB).setDisplayName(' Bob ')).display_name, 'Bob');
  await as(BOB).setNotificationPreference(true);
  assert.equal((await as(BOB).getNotificationPreference()).notificationsOptIn, true);
  assert.equal((await as(ALICE).getNotificationPreference()).notificationsOptIn, false);
});

test('due status uses whichever limit comes first', options, async () => {
  const s = as(ALICE);
  const car = await newCar(s, {}, {
    engine_oil: { lastCheckedDate: daysAgo(10), lastOdometerKm: 40000 },
    air_filter: { lastCheckedDate: daysAgo(10), lastOdometerKm: 31000 },
    coolant: { lastCheckedDate: daysAgo(800), lastOdometerKm: 49000 },
  });
  assert.equal((await vital(s, car.id, 'engine_oil')).status, 'overdue');
  assert.equal((await vital(s, car.id, 'engine_oil')).remaining_km, 0);
  assert.equal((await vital(s, car.id, 'air_filter')).status, 'due_soon');
  assert.equal((await vital(s, car.id, 'coolant')).status, 'overdue');
  assert.equal((await vital(s, car.id, 'battery')).status, 'ok');
  assert.deepEqual((await s.getCarVitals(car.id)).dueItems.map((v) => v.key), ['engine_oil', 'coolant', 'air_filter']);

  await s.saveCarVitals(car.id, [{ vitalKey: 'engine_oil', lastCheckedDate: daysAgo(0), lastOdometerKm: 50000 }]);
  assert.equal((await vital(s, car.id, 'engine_oil')).status, 'ok');
  await s.updateCar(car.id, { odometer: 59500 });
  assert.equal((await vital(s, car.id, 'engine_oil')).status, 'due_soon');
});

test('components that do not apply are hidden', options, async () => {
  const s = as(ALICE);
  const keys = async (extra) => (await s.getCarVitals((await newCar(s, extra)).id)).vitals.map((v) => v.key);
  assert.equal((await keys({})).length, 16);
  assert.equal((await keys({ transmission_type: 'manual' })).length, 17);
  const electric = await keys({ fuel_type: 'electric' });
  assert.ok(!electric.includes('engine_oil') && electric.includes('brake_pads'));
  assert.ok(!(await keys({ fuel_type: 'diesel' })).includes('spark_plugs'));
});

test('bad input is rejected', options, async () => {
  const s = as(ALICE);
  const car = await newCar(s);
  await assert.rejects(s.updateCar(car.id, { odometer: 10 }), /cannot go below/);
  await assert.rejects(s.saveCarVitals(car.id, [{ key: 'tires', lastCheckedDate: '2099-01-01', lastOdometerKm: 1 }]), /future/);
  await assert.rejects(s.saveCarVitals(car.id, [{ key: 'tires', lastCheckedDate: daysAgo(1), lastOdometerKm: 99999 }]), /above the current odometer/);
  await assert.rejects(s.saveCarVitals(car.id, [{ key: 'tires', lastCheckedDate: daysAgo(1), lastOdometerKm: '' }]), /odometer reading/);
  await assert.rejects(s.addFuelRecord(car.id, { distance: 0, fuel_used: 5 }), /above zero/);
  const before = (await s.getCars()).cars.length;
  await assert.rejects(newCar(s, {}, { tires: { lastCheckedDate: '2099-01-01' } }), /future/);
  assert.equal((await s.getCars()).cars.length, before, 'a failed set-up leaves no half-made car');
});

test('fuel logs, prediction, tasks and cascade delete', options, async () => {
  const s = as(BOB);
  const car = await newCar(s);
  const other = await newCar(s);
  await s.addFuelRecord(car.id, { distance: '100', fuel_used: '8' });
  assert.equal((await s.predictFuel(car.id, { distance: 50 })).prediction.confidence, 'none');
  const { record, stats } = await s.addFuelRecord(car.id, { distance: 300, fuel_used: 27, notes: "it's fine" });
  assert.equal(stats.avgDistancePerLog, 200);
  assert.equal((await s.predictFuel(car.id, { distance: 50 })).prediction.predictedFuel, '4.38');
  assert.match((await s.getProfileOverview()).recentActivity[0].message, /300 km/);
  assert.equal((await s.deleteFuelRecord(car.id, record.id)).stats.recordCount, 1);

  const { task } = await s.createMaintenanceTask({ title: 'Wash', car_id: car.id });
  assert.equal((await s.updateMaintenanceTask(task.id, { completed: true })).task.completed, true);
  assert.equal((await s.getMaintenanceTasks(car.id)).tasks.length, 1);
  assert.equal((await s.getMaintenanceTasks(other.id)).tasks.length, 0);
  await s.deleteCar(car.id);
  assert.equal(psql(db, `select (select count(*) from fuel_records where car_id='${car.id}') + (select count(*) from vehicle_vitals where car_id='${car.id}') + (select count(*) from maintenance_tasks where car_id='${car.id}')`), '0');
});

test('one user cannot see or change another user\'s data', options, async () => {
  const alice = as(ALICE);
  const bob = as(BOB);
  const car = await newCar(alice);
  assert.ok(!(await bob.getCars()).cars.some((c) => c.id === car.id));
  assert.equal((await bob.getCarVitals(car.id)).vitals.length, 0);
  await assert.rejects(bob.updateCar(car.id, { nickname: 'mine' }), /not found/);
  await assert.rejects(bob.deleteCar(car.id), /not found/);
  await assert.rejects(bob.addFuelRecord(car.id, { distance: 1, fuel_used: 1 }), /foreign key/);
  await assert.rejects(bob.createMaintenanceTask({ title: 'x', car_id: car.id }), /foreign key/);
  await assert.rejects(bob.saveCarVitals(car.id, [{ key: 'tires', lastCheckedDate: daysAgo(1), lastOdometerKm: 1 }]), /foreign key|row-level/);
  const forged = await createPsqlClient(db, BOB).from('cars').insert({ make: 'X', model: 'Y', user_id: ALICE }).select('*');
  assert.match(forged.error.message, /row-level security/);
  const rules = await createPsqlClient(db, BOB).from('maintenance_components').update({ interval_km: 1 }).eq('key', 'tires').select('*');
  assert.match(rules.error.message, /permission denied/);
  const anon = await createPsqlClient(db, '', 'anon').from('cars').select('*');
  assert.match(anon.error.message, /permission denied/);
});

test('VIN and nearby places report failures', async () => {
  const service = (fetchFn) => createSupabaseGregService({ supabase: null, fetchFn });
  const json = (body) => async () => ({ ok: true, json: async () => body });
  await assert.rejects(service(json({})).decodeVin('123'), /11 to 17/);
  await assert.rejects(service(json({ Results: [{}] })).decodeVin('1HGCM82633A004352'), /Could not decode/);
  await assert.rejects(service(async () => ({ ok: false, status: 504 })).getNearbyPlaces(5, 0), /unavailable/);
  const found = await service(json({ elements: [{ id: 1, lat: 5.1, lon: 0 }, { id: 2, lat: 5.01, lon: 0, tags: { amenity: 'fuel' } }] })).getNearbyPlaces(5, 0);
  assert.deepEqual(found.counts, { mechanics: 1, fuelStations: 1, total: 2 });
  assert.deepEqual(found.places.map((p) => p.distanceKm), [1.1, 11.1]);
  assert.equal((await service(json({ elements: [] })).getNearbyPlaces(5, 0)).counts.total, 0);
});
