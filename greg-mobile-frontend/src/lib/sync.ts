import { safeText } from './clean';
import type { AppData, Condition, Habits, Vehicle } from './data';
import type { Noticed } from './alerts';
import type { FuelType, Interval, Transmission } from '@/data/components';
import { readRemind, readTime, TASK_REMIND, TASK_TIME } from './tasks';
import type { Trip } from './trips';
import { readUsage } from './usage';

/**
 * Keeps the phone and Supabase in step. The phone always works from its own copy, so GREG opens and saves without internet.
 *
 * `base` is what the server held the last time we looked. Comparing it with both sides shows who changed a row:
 * unchanged here means take the server's, changed here means send ours.
 */
export type Row = Record<string, unknown>;
export type Tables = Record<TableName, Record<string, Row>>;
export type TableName = 'vehicles' | 'maintenance_history' | 'fuel_records' | 'tasks' | 'trips' | 'part_reports';
/** Vehicles first: the rest belong to one. */
export const TABLES: TableName[] = ['vehicles', 'maintenance_history', 'fuel_records', 'tasks', 'trips', 'part_reports'];
export type ProfileRow = { display_name: string; checklist: Record<string, boolean> };
export type Snapshot = { tables: Tables; profile: ProfileRow };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const emptyTables = (): Tables => ({ vehicles: {}, maintenance_history: {}, fuel_records: {}, tasks: {}, trips: {}, part_reports: {} });
const plain = (v: unknown): unknown => Array.isArray(v) ? v.map(plain) : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, plain(x)])) : v;
export const same = (a: unknown, b: unknown) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));
/** Within what the database accepts. One refused row would hold up all the others. */
const inRange = (n: number) => Math.min(99999999, Math.max(0.01, Math.round(n * 100) / 100));
export const rowKey = (table: TableName, r: Row) => (table === 'part_reports' ? `${String(r.vehicle_id)}/${String(r.component)}` : String(r.id));

/**
 * Ids made before accounts existed aren't in the form the database needs. Gives those rows new ones, everywhere they are used.
 * With `all`, every row gets a new one: used when a garage moves to another account, where the old rows belong to someone else.
 */
export function withServerIds(d: AppData, makeId: () => string, all = false): AppData {
  const bad = (x: { id: string }) => all || !UUID.test(x.id);
  if (![d.vehicles, d.services, d.fuelLogs, d.tasks, d.trips].some((list) => (list as { id: string }[]).some(bad))) return d;
  const ids = new Map(d.vehicles.filter(bad).map((v) => [v.id, makeId()])), now = (id: string) => ids.get(id) ?? id;
  const fix = <X extends { id: string; vehicleId: string }>(list: X[]) => list.map((x) => ({ ...x, id: bad(x) ? makeId() : x.id, vehicleId: now(x.vehicleId) }));
  const keys = <V,>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [now(k), v]));
  return { ...d, vehicles: d.vehicles.map((v) => ({ ...v, id: now(v.id) })), activeId: d.activeId && now(d.activeId), services: fix(d.services), fuelLogs: fix(d.fuelLogs), tasks: fix(d.tasks), trips: fix(d.trips), conditions: keys(d.conditions), signs: keys(d.signs) };
}

export function toSnapshot(d: AppData): Snapshot {
  const t = emptyTables(), owned = new Set(d.vehicles.map((v) => v.id));
  const put = (table: TableName, r: Row) => { if (table === 'vehicles' || owned.has(String(r.vehicle_id))) t[table][rowKey(table, r)] = r; };
  for (const v of d.vehicles) put('vehicles', { id: v.id, year: v.year, make: safeText(v.make, 80).trim() || 'Unknown', model: safeText(v.model, 80).trim() || 'Unknown', engine: safeText(v.engine, 80) || null, fuel_type: v.fuel, transmission: v.transmission, nickname: safeText(v.nickname, 80) || null, odometer: Math.round(v.usage ? v.usage.from.km : v.odometer),
    // With `usage`, the point it is counted from is kept online. Today's figure would be a change to send every day, and could overwrite a correction made on another phone.
    app_settings: { habits: v.habits, restored: v.restored, intervals: v.intervals, paint: v.paint, shape: v.shape, usage: v.usage } });
  for (const s of d.services) put('maintenance_history', { id: s.id, vehicle_id: s.vehicleId, component: s.part, service_date: s.date, odometer_at_service: s.odometer === null ? null : Math.round(s.odometer), notes: safeText(s.notes, 1000) || null });
  for (const f of d.fuelLogs) put('fuel_records', { id: f.id, vehicle_id: f.vehicleId, filled_on: f.date, distance_km: inRange(f.distance), fuel_litres: inRange(f.litres), notes: safeText(f.notes, 1000) });
  for (const k of d.tasks) put('tasks', { id: k.id, vehicle_id: k.vehicleId, title: safeText(k.title, 200).trim() || 'Task', due_date: k.due, completed: k.done, remind: readRemind(k.remind), remind_at: readTime(k.remindAt) });
  for (const p of d.trips) put('trips', { id: p.id, vehicle_id: p.vehicleId, trip_date: p.date, place: safeText(p.place, 100), distance_km: p.distance === null ? null : inRange(p.distance), remind: p.remind });
  for (const v of d.vehicles) for (const part of new Set([...Object.keys(d.conditions[v.id] ?? {}), ...Object.keys(d.signs[v.id] ?? {})])) {
    const c = d.conditions[v.id]?.[part], s = d.signs[v.id]?.[part];
    put('part_reports', { vehicle_id: v.id, component: part, picture: c?.value ?? null, picture_date: c?.date ?? null, signs: s?.ids ?? [], signs_date: s?.date ?? null });
  }
  return { tables: t, profile: { display_name: safeText(d.prefs.name, 40), checklist: Object.fromEntries(Object.entries(d.ticks).filter(([, on]) => on)) } };
}

/** Puts rows back into the app's shape. Anything that only lives on this phone (theme, reminders, chosen car) is kept. */
export function fromSnapshot(s: Snapshot, local: AppData): AppData {
  const rows = (t: TableName) => Object.values(s.tables[t]), str = (x: unknown) => (x === null || x === undefined ? '' : String(x)), num = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  const before = new Map(local.vehicles.map((v, i) => [v.id, { created: v.createdAt, i }]));
  const vehicles: Vehicle[] = rows('vehicles').map((r) => {
    const a = (r.app_settings ?? {}) as { habits?: Habits | null; restored?: string[]; intervals?: Record<string, Interval>; paint?: Vehicle['paint']; shape?: Vehicle['shape']; usage?: unknown }, usage = readUsage(a.usage);
    return { id: str(r.id), make: str(r.make), model: str(r.model), year: Number(r.year), nickname: str(r.nickname), odometer: Number(r.odometer), fuel: r.fuel_type as FuelType, engine: str(r.engine), transmission: r.transmission as Transmission,
      habits: a.habits ?? null, restored: a.restored ?? [], intervals: a.intervals ?? {}, createdAt: before.get(str(r.id))?.created ?? new Date().toISOString(), ...(a.paint ? { paint: a.paint } : null), ...(a.shape ? { shape: a.shape } : null), ...(usage ? { usage } : null) };
  }).sort((a, b) => (before.get(a.id)?.i ?? 1e9) - (before.get(b.id)?.i ?? 1e9));
  const conditions: Record<string, Record<string, Condition>> = {}, signs: Record<string, Record<string, Noticed>> = {};
  for (const r of rows('part_reports')) {
    const v = str(r.vehicle_id), part = str(r.component);
    if (r.picture && r.picture_date) (conditions[v] ??= {})[part] = { value: str(r.picture), date: str(r.picture_date) };
    if ((r.signs as string[] | null)?.length && r.signs_date) (signs[v] ??= {})[part] = { ids: r.signs as string[], date: str(r.signs_date) };
  }
  return { ...local, vehicles, conditions, signs, activeId: vehicles.some((v) => v.id === local.activeId) ? local.activeId : (vehicles[0]?.id ?? null),
    services: rows('maintenance_history').map((r) => ({ id: str(r.id), vehicleId: str(r.vehicle_id), part: str(r.component), date: str(r.service_date), odometer: num(r.odometer_at_service), notes: str(r.notes) })),
    fuelLogs: rows('fuel_records').map((r) => ({ id: str(r.id), vehicleId: str(r.vehicle_id), date: str(r.filled_on), distance: Number(r.distance_km), litres: Number(r.fuel_litres), notes: str(r.notes) })),
    tasks: rows('tasks').map((r) => ({ id: str(r.id), vehicleId: str(r.vehicle_id), title: str(r.title), due: (r.due_date as string | null) ?? null, done: !!r.completed, remind: readRemind(r.remind), remindAt: readTime(r.remind_at) })),
    trips: rows('trips').map((r) => ({ id: str(r.id), vehicleId: str(r.vehicle_id), date: str(r.trip_date), place: str(r.place), distance: num(r.distance_km), remind: r.remind as Trip['remind'] })),
    ticks: s.profile.checklist, prefs: { ...local.prefs, name: s.profile.display_name } };
}

function mergeTable(base: Record<string, Row> | null, local: Record<string, Row>, remote: Record<string, Row>): Record<string, Row> {
  const out: Record<string, Row> = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const b = base?.[k], l = local[k], r = remote[k];
    if (l && r) out[k] = b && same(b, l) ? r : !b ? r : l;
    else if (l) { if (!b || !same(b, l)) out[k] = l; } // gone from the server: keep only if it is new or edited here
    else if (!b || !same(b, r)) out[k] = r; // gone from here: bring it back only if it is new or edited elsewhere
  }
  return out;
}
export function merge(base: Snapshot | null, local: Snapshot, remote: Snapshot): Snapshot {
  const tables = emptyTables();
  // Rows remembered from before tasks had reminders get the same defaults as the database, so they don't look edited.
  const was = (t: TableName) => { const b = base?.tables[t] ?? null; return b && t === 'tasks' ? Object.fromEntries(Object.entries(b).map(([k, r]) => [k, { remind: TASK_REMIND, remind_at: TASK_TIME, ...r }])) : b; };
  for (const t of TABLES) tables[t] = mergeTable(was(t), local.tables[t], remote.tables[t]);
  for (const t of TABLES) if (t !== 'vehicles') for (const [k, r] of Object.entries(tables[t])) if (!tables.vehicles[String(r.vehicle_id)]) delete tables[t][k];
  const l = local.profile, r = remote.profile, b = base?.profile;
  return { tables, profile: {
    display_name: b ? (b.display_name === l.display_name ? r.display_name : l.display_name) : r.display_name || l.display_name,
    checklist: b ? (same(b.checklist, l.checklist) ? r.checklist : l.checklist) : { ...l.checklist, ...r.checklist },
  } };
}
export type Change = { table: TableName; upsert: Row[]; remove: Row[] };
/** What to send so that the server matches `want`. Removing a vehicle removes its rows on the server too. */
export function changes(want: Snapshot, have: Snapshot): Change[] {
  return TABLES.map((table) => ({ table,
    upsert: Object.entries(want.tables[table]).filter(([k, r]) => !same(r, have.tables[table][k])).map(([, r]) => r),
    remove: Object.entries(have.tables[table]).filter(([k, r]) => !want.tables[table][k] && (table === 'vehicles' || !!want.tables.vehicles[String(r.vehicle_id)])).map(([, r]) => r) }));
}
