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
const OLD = '10000000-0000-4000-8000-000000000001';
const newVehicle = (service, extra = {}, history) => service.createVehicle({ make: 'Toyota', model: 'Corolla', year: 2020, odometer: 50000, ...extra }, {}, history);
const vital = async (service, id, key) => (await service.getVitals(id)).vitals.find((v) => v.component === key);
const file = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dump = () => psql(db, `select json_build_array((select json_agg(v order by component) from (select id, user_id, vehicle_id, component, last_checked_odometer, last_checked_date, extra_data from public.vehicle_vitals where vehicle_id = '${OLD}' and last_checked_date is not null) v),
  (select json_agg(to_jsonb(t) - 'remind' - 'remind_at') from public.tasks t), (select json_agg(to_jsonb(v) - 'app_settings') from public.vehicles v), (select json_agg(to_jsonb(p) - 'checklist' - 'greg_id' order by id) from public.profiles p))`);
let beforeUpgrade;

before(() => {
  if (!db) return;
  psql(db, file('./support/supabase-stub.sql'));
  psql(db, file('../../supabase/live/schema.sql'));
  psql(db, file('./support/legacy-data.sql'));
  beforeUpgrade = dump();
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  for (const name of readdirSync(dir).sort()) psql(db, readFileSync(new URL(name, dir), 'utf8').replace(/^create extension if not exists pg_(cron|net);$/gm, ''));
});

test('upgrade keeps existing data and converts dates', options, async () => {
  assert.equal(dump(), beforeUpgrade);
  const s = as(ALICE);
  assert.equal((await vital(s, OLD, 'engine_oil')).last_checked_on, '2026-09-25');
  assert.equal((await vital(s, OLD, 'safety_airbags')).last_checked_on, '2026-09-06');
  assert.equal((await vital(s, OLD, 'tires')).last_checked_on, '2026-07-01');
  assert.equal((await vital(s, OLD, 'coolant')).last_checked_on, null);
  assert.equal((await vital(s, OLD, 'coolant')).status, 'Good', 'distance still works without a date');
  assert.ok(await vital(s, OLD, 'brake_pads'), 'components from the web app are added');
  assert.equal((await s.getProfileOverview()).activeVehicleId, OLD);
});

test('upgrade fixes shared content', options, async () => {
  const s = as(ALICE);
  assert.ok(!JSON.stringify(await s.getEmergencyGuides()).includes('123 4567'));
  assert.match(JSON.stringify(await s.getEmergencyGuides()), /"191"/);
  const makes = await s.getCatalogue({ onlyGhana: true });
  assert.ok(makes.every((m) => m.ghana_market) && makes.some((m) => m.name === 'Daewoo'));
  const all = await s.getCatalogue(), models = (make) => all.find((m) => m.name === make)?.models.map((x) => x.model) ?? [];
  assert.ok(all.reduce((n, m) => n + m.models.length, 0) > 1000, 'reads past the 1,000 row limit');
  assert.ok(models('Ferrari').includes('Roma') && models('Bugatti').includes('Chiron'));
  assert.equal(all.find((m) => m.name === 'Ferrari').models[0].default_fuel_type, null, 'unknown values stay empty');
});

// Set by 20270101110211_greg_app_sync.sql, from the owners' research.
const RESEARCHED = { engine_oil: [6, 5000], coolant: [36, 48000], battery: [36, null], timing_system: [60, 80000], air_filter: [12, 19000], tires: [60, null], fuel_system: [null, 30000], spark_plugs: [null, 48000], brake_pads: [null, 40000],
  steering_suspension: [12, 19000], lights_bulbs: [1, null], wheel_alignment: [12, 10000], exhaust_emissions: [12, null], ac_system: [12, null], windshield: [1, null] };
test('intervals match the research, then the recovered web rules; the rest have no schedule', options, async () => {
  const { maintenanceComponents } = JSON.parse(file('../data/greg-rules.json'));
  const rows = JSON.parse(psql(db, 'select json_agg(c) from public.maintenance_components c'));
  assert.equal(rows.filter((r) => r.in_mobile_app).length, 20);
  for (const rule of maintenanceComponents) {
    const row = rows.find((r) => r.web_key === rule.key);
    assert.deepEqual([row.interval_months, row.interval_km], RESEARCHED[row.key] ?? [rule.months, rule.km], rule.key);
  }
  for (const row of rows.filter((r) => !r.web_key)) assert.deepEqual([row.interval_months, row.interval_km], RESEARCHED[row.key] ?? [null, null], row.key);
  assert.equal((await vital(as(ALICE), OLD, 'safety_airbags')).status, 'No Schedule');
});

test('due status uses the original thresholds', options, async () => {
  const s = as(ALICE);
  const at = async (remaining) => (await vital(s, (await newVehicle(s, {}, { engine_oil: { date: daysAgo(1), odometer: 45000 + remaining } })).id, 'engine_oil')).status;
  assert.deepEqual([await at(-1), await at(0), await at(499), await at(500), await at(1499), await at(1500)],
    ['Overdue', 'Due', 'Due', 'Due Soon', 'Due Soon', 'Good']);
  const old = await newVehicle(s, {}, { coolant: { date: daysAgo(1200), odometer: 2000 }, brake_fluid: { date: daysAgo(3), odometer: 50000 } });
  assert.equal((await vital(s, old.id, 'coolant')).status, 'Overdue', 'an overdue date is not hidden by "Due Soon" distance');
  const { dueItems } = await s.getVitals(old.id);
  assert.deepEqual(dueItems.map((v) => v.component), ['coolant']);
});

test('logging a service adds history and resets the countdown', options, async () => {
  const s = as(ALICE);
  const car = await newVehicle(s, {}, { engine_oil: { date: daysAgo(300), odometer: 30000 } });
  assert.equal((await vital(s, car.id, 'engine_oil')).status, 'Overdue');
  await s.saveInspection(car.id, 'engine_oil', { engineOilColorIndex: 3 });
  const entry = await s.logService(car.id, { component: 'engine_oil', date: daysAgo(0), odometer: '50000', cost: 250.5, service_provider: 'Kofi' });
  assert.equal(entry.next_service_odometer, 55000);
  assert.equal((await vital(s, car.id, 'engine_oil')).status, 'Good');
  assert.deepEqual((await vital(s, car.id, 'engine_oil')).extra_data, { engineOilColorIndex: 3 });
  await s.logService(car.id, { component: 'engine_oil', date: daysAgo(500), odometer: 20000 });
  assert.equal((await vital(s, car.id, 'engine_oil')).last_checked_odometer, 50000, 'an older entry does not undo a newer service');
  assert.equal((await s.getServiceHistory(car.id)).length, 2);
});

test('components that do not apply are hidden', options, async () => {
  const s = as(ALICE);
  const keys = async (extra) => (await s.getVitals((await newVehicle(s, extra)).id)).vitals.map((v) => v.component);
  assert.equal((await keys({})).length, 24);
  assert.equal((await keys({ transmission: 'Manual' })).length, 25);
  const electric = await keys({ fuel_type: 'Electric' });
  assert.ok(!electric.includes('engine_oil') && electric.includes('brake_pads'));
  assert.ok(!(await keys({ fuel_type: 'Diesel' })).includes('spark_plugs'));
});

test('bad input is rejected', options, async () => {
  const s = as(ALICE);
  const car = await newVehicle(s);
  assert.equal((await s.updateVehicle((await newVehicle(s)).id, { odometer: 10 })).odometer, 10, 'owners can correct a mistyped odometer');
  await assert.rejects(s.logService(car.id, { component: 'tires', date: '2099-01-01', odometer: 1 }), /future/);
  await assert.rejects(s.logService(car.id, { component: 'tires', date: daysAgo(1), odometer: 99999 }), /above the current odometer/);
  await assert.rejects(s.logService(car.id, { component: 'tires', date: daysAgo(1), odometer: '' }), /Enter the service date/);
  await assert.rejects(s.logService(car.id, { component: 'wings', date: daysAgo(1), odometer: 1 }), /Unknown component/);
  await assert.rejects(s.addFuelRecord(car.id, { distance_km: 0, fuel_litres: 5 }), /above zero/);
  const count = (await s.getVehicles()).length;
  await assert.rejects(newVehicle(s, {}, { tires: { date: '2099-01-01' } }), /future/);
  assert.equal((await s.getVehicles()).length, count, 'a failed set-up leaves no half-made vehicle');
});

test('fuel, tasks, habits, profile and cascade delete', options, async () => {
  const s = as(BOB);
  const car = await newVehicle(s);
  const other = await newVehicle(s);
  assert.equal((await s.getProfile()).active_vehicle_id, other.id);
  await s.updateProfile({ display_name: ' Bob ', active_vehicle_id: car.id });
  assert.equal((await s.getProfile()).display_name, 'Bob');
  await s.addFuelRecord(car.id, { distance_km: '100', fuel_litres: '8' });
  assert.equal((await s.predictFuel(car.id, { distance_km: 50 })).prediction.confidence, 'none');
  const { record, stats } = await s.addFuelRecord(car.id, { distance_km: 300, fuel_litres: 27, notes: "it's fine" });
  assert.equal(stats.avgDistancePerLog, 200);
  assert.equal((await s.predictFuel(car.id, { distance_km: 50 })).prediction.predictedFuel, '4.38');
  assert.match((await s.getProfileOverview()).recentActivity[0].message, /300/);
  assert.equal((await s.deleteFuelRecord(car.id, record.id)).stats.recordCount, 1);
  const task = await s.createTask(car.id, { title: 'Wash' });
  assert.equal((await s.updateTask(task.id, { completed: true })).completed, true);
  assert.equal((await s.getTasks(other.id)).length, 0);
  assert.equal((await s.getDrivingHabits(car.id)).days_driven_per_week, 6);
  assert.equal((await s.saveDrivingHabits(car.id, { driving_type: 'city' })).driving_type, 'city');
  await s.logService(car.id, { component: 'tires', date: daysAgo(1), odometer: 50000 });
  await s.deleteVehicle(car.id);
  assert.equal((await s.getProfile()).active_vehicle_id, null);
  for (const table of ['fuel_records', 'vehicle_vitals', 'tasks', 'driving_habits', 'maintenance_history']) {
    assert.equal(psql(db, `select count(*) from public.${table} where vehicle_id = '${car.id}'`), '0', table);
  }
});

test('users cannot give themselves premium', options, async () => {
  const client = createPsqlClient(db, BOB);
  const upgrade = await client.from('profiles').update({ subscription_status: 'premium' }).eq('id', BOB).select('*');
  assert.match(upgrade.error.message, /permission denied/);
  const insert = await client.from('profiles').insert({ id: BOB, subscription_status: 'premium' }).select('*');
  assert.match(insert.error.message, /permission denied/);
  assert.equal((await as(BOB).updateProfile({ notifications_opt_in: false, subscription_status: 'premium' })).subscription_status, 'free');
});

test("one user cannot see or change another user's data", options, async () => {
  const bob = as(BOB);
  assert.ok(!(await bob.getVehicles()).some((v) => v.id === OLD));
  assert.equal((await bob.getVitals(OLD)).vitals.length, 0);
  await assert.rejects(bob.updateVehicle(OLD, { nickname: 'mine' }), /not found/);
  await assert.rejects(bob.deleteVehicle(OLD), /not found/);
  await assert.rejects(bob.addFuelRecord(OLD, { distance_km: 1, fuel_litres: 1 }), /foreign key/);
  await assert.rejects(bob.createTask(OLD, { title: 'x' }), /foreign key/);
  await assert.rejects(bob.logService(OLD, { component: 'tires', date: daysAgo(1), odometer: 1 }), /foreign key|row-level/);
  await assert.rejects(bob.updateProfile({ active_vehicle_id: OLD }), /foreign key/);
  const forged = await createPsqlClient(db, BOB).from('vehicles').insert({ year: 2020, make: 'X', model: 'Y', user_id: ALICE }).select('*');
  assert.match(forged.error.message, /row-level security/);
  for (const table of ['maintenance_components', 'catalog_makes', 'emergency_guides', 'fuel_prices', 'places']) {
    const denied = await createPsqlClient(db, BOB).from(table).delete().select('*');
    assert.match(denied.error.message, /permission denied/);
  }
  for (const table of ['profiles', 'vehicles', 'fuel_records', 'vehicle_vitals_status']) {
    const anon = await createPsqlClient(db, '', 'anon').from(table).select('*');
    assert.match(anon.error.message, /permission denied/);
  }
});

test('every personal table, view and file is closed to everyone but its owner', options, async () => {
  const PERSONAL = ['vehicles', 'vehicle_vitals', 'maintenance_history', 'driving_habits', 'tasks', 'fuel_records', 'trips', 'part_reports', 'profiles'];
  const SHARED = ['catalog_makes', 'catalog_models', 'emergency_guides', 'fuel_prices', 'maintenance_components', 'places'];
  // A table added later must be put in one of these lists, and so gets checked.
  assert.deepEqual(JSON.parse(psql(db, "select json_agg(tablename order by tablename) from pg_tables where schemaname = 'public'")), [...PERSONAL, ...SHARED].sort());
  assert.equal(psql(db, "select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity"), '0');
  psql(db, `insert into public.trips (user_id, vehicle_id, trip_date) values ('${ALICE}', '${OLD}', '2027-02-01'); insert into public.part_reports (user_id, vehicle_id, component) values ('${ALICE}', '${OLD}', 'tires');
    insert into public.fuel_records (user_id, vehicle_id, distance_km, fuel_litres) values ('${ALICE}', '${OLD}', 10, 1); insert into public.maintenance_history (user_id, vehicle_id, component) values ('${ALICE}', '${OLD}', 'tires');
    insert into public.driving_habits (user_id, vehicle_id) values ('${ALICE}', '${OLD}') on conflict do nothing;
    insert into storage.objects (bucket_id, name) values ('vehicle-images', '${ALICE}/car.jpg'), ('maintenance-receipts', '${ALICE}/bill.pdf');`);
  const bob = (sql) => psql(db, `begin; set local role authenticated; set local request.jwt.claim.sub = '${BOB}'; ${sql}; commit;`);
  for (const table of PERSONAL) {
    const owner = table === 'profiles' ? 'id' : 'user_id';
    assert.notEqual(psql(db, `select count(*) from public.${table} where ${owner} = '${ALICE}'`), '0', `${table} has something to steal`);
    assert.equal(bob(`select count(*) from public.${table} where ${owner} <> '${BOB}'`), '0', `read ${table}`);
    if (table === 'profiles') continue;
    assert.equal(bob(`with x as (update public.${table} set user_id = '${BOB}' where user_id = '${ALICE}' returning 1) select count(*) from x`), '0', `take over ${table}`);
    assert.equal(bob(`with x as (delete from public.${table} where user_id = '${ALICE}' returning 1) select count(*) from x`), '0', `delete ${table}`);
  }
  for (const view of ['vehicle_vitals_status', 'vehicle_fuel_stats']) assert.equal(bob(`select count(*) from public.${view} where vehicle_id = '${OLD}'`), '0', view);
  assert.equal(bob('select count(*) from storage.objects'), '0', 'files');
  assert.equal(psql(db, "begin; set local role anon; select count(*) from storage.objects; commit;"), '0', 'files, signed out');
  assert.equal(psql(db, 'select count(*) from storage.buckets where public'), '0');
  assert.equal(psql(db, `begin; set local role authenticated; set local request.jwt.claim.sub = '${ALICE}'; select count(*) from storage.objects; commit;`), '2', 'the owner still sees their own');
  for (const table of PERSONAL) assert.throws(() => psql(db, `begin; set local role anon; select * from public.${table}; commit;`), /permission denied/, `signed out: ${table}`);
});

test('the database refuses oversized text, and new tables start closed', options, () => {
  const alice = (sql) => psql(db, `begin; set local role authenticated; set local request.jwt.claim.sub = '${ALICE}'; ${sql}; commit;`);
  for (const column of ['make', 'model', 'trim', 'engine', 'nickname', 'plate', 'image_url']) assert.throws(() => alice(`update public.vehicles set "${column}" = repeat('x', 5000)`), /check constraint/, column);
  for (const column of ['notes', 'component', 'service_provider', 'receipt_url']) assert.throws(() => alice(`update public.maintenance_history set ${column} = repeat('x', 5000)`), /check constraint/, column);
  assert.throws(() => alice(`insert into public.tasks (vehicle_id, title) values ('${OLD}', 'x' || repeat(' ', 5000))`), /check constraint/);
  assert.equal(alice(`insert into public.tasks (vehicle_id, title) values ('${OLD}', 'Reminder defaults')`) ?? '', '');
  assert.equal(psql(db, "select remind || ' ' || remind_at from public.tasks where title = 'Reminder defaults'"), 'day 540', 'an older app that sends no reminder');
  for (const bad of ["remind = 'hourly'", 'remind_at = -1', 'remind_at = 1440']) assert.throws(() => alice(`update public.tasks set ${bad}`), /check constraint/, bad);
  assert.throws(() => alice(`update public.part_reports set signs = array[(select string_agg(md5(i::text), '') from generate_series(1, 500) i)]`), /check constraint/);
  psql(db, 'create table public.later (id int); create function public.later_fn() returns int language sql as $$ select 1 $$');
  assert.throws(() => alice('select * from public.later'), /permission denied/);
  assert.throws(() => alice('select public.later_fn()'), /permission denied/);
  psql(db, 'drop table public.later; drop function public.later_fn()');
});

test('places: a weekly refresh that never throws away a good list, and a search that keeps garages in view', options, () => {
  const el = (id, lat, lon, tags) => ({ type: 'node', id, lat, lon, tags });
  const fuel = Array.from({ length: 700 }, (_, i) => el(i + 1, 5.6 + (i % 30) * 0.001, -0.18 - i * 0.00001, { amenity: 'fuel', ...(i ? { name: `Station ${i}` } : {}) }));
  const garages = [{ type: 'way', id: 9, center: { lat: 5.9, lon: -0.2 }, tags: { shop: 'car_repair', name: "Kofi's <b>Motors</b>", phone: '+233 20 111; +233 30', opening_hours: 'Mo-Sa 08:00-18:00', 'addr:street': 'Ring Road' } }, el(90008, 5.95, -0.2, { shop: 'tyres' }), { type: 'node', id: 90007, tags: { shop: 'car_repair' } }];
  const answer = (content, status = 200) => { const id = psql(db, 'select greg_private.ask_for_places()'); psql(db, `insert into net._http_response values (${id}, ${status}, $x$${typeof content === 'string' ? content : JSON.stringify(content)}$x$, null)`); return psql(db, 'select greg_private.save_places()'); };
  assert.equal(psql(db, 'select greg_private.save_places()'), 'no answer yet');
  assert.match(answer('<html>busy</html>', 429), /^refused: 429/);
  assert.match(answer({ elements: fuel.slice(0, 20) }), /^refused: only 20/);
  assert.equal(answer({ elements: [...fuel, ...garages] }), 'saved 702 places');
  assert.match(answer('not json'), /^refused/); assert.match(answer({ elements: fuel.slice(0, 200) }), /^refused: only 200/);
  assert.equal(psql(db, 'select count(*) from public.places'), '702');
  const near = (args) => JSON.parse(psql(db, `begin; set local role anon; select json_agg(x) from public.places_near(${args}) x; commit;`));
  const all = near('5.6, -0.18'); assert.equal(all.filter((p) => p.kind === 'fuel').length, 60); assert.deepEqual(all.filter((p) => p.kind === 'mechanic').map((p) => p.name), ["Kofi's <b>Motors</b>", 'Tyre shop']);
  const kofi = all.find((p) => p.id === 'way/9'); assert.equal(kofi.phone, '+233 20 111'); assert.ok(Math.abs(kofi.km - 33.4) < 0.5); assert.ok(all.every((p, i) => !i || p.km >= all[i - 1].km)); assert.equal(all[0].name, 'Fuel station');
  assert.ok(near('5.6, -0.18, 1e9, 1000000').length <= 200);
  // A place we hide stays hidden, one we add stays, and one that is gone from the map goes.
  psql(db, "update public.places set hidden = true where id = 'way/9'; insert into public.places (id, kind, name, lat, lng) values ('greg/1', 'mechanic', 'Ours', 5.61, -0.18)");
  assert.equal(answer({ elements: [...fuel.slice(1), ...garages.slice(1)] }), 'saved 700 places');
  const after = near('5.6, -0.18'); assert.deepEqual(after.filter((p) => p.kind === 'mechanic').map((p) => p.name), ['Ours', 'Tyre shop']); assert.equal(psql(db, "select count(*) from public.places where id = 'node/1'"), '0');
  assert.throws(() => psql(db, 'begin; set local role authenticated; select greg_private.save_places(); commit;'), /permission denied/);
  assert.equal(psql(db, 'select count(*) from cron.job'), '2');
});

test('deleting an account removes its data', options, () => {
  psql(db, `delete from auth.users where id = '${ALICE}'`);
  assert.equal(psql(db, `select count(*) from public.vehicles where user_id = '${ALICE}'`), '0');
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
