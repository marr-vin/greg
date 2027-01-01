import type { SupabaseClient } from '@supabase/supabase-js';
import { emptyData } from './data';
import { emptyTables, fromSnapshot, rowKey, same, TABLES, toSnapshot, changes, type Row, type Snapshot, type TableName } from './sync';

const COLUMNS: Record<TableName, string> = {
  vehicles: 'id,year,make,model,engine,fuel_type,transmission,nickname,odometer,app_settings',
  maintenance_history: 'id,vehicle_id,component,service_date,odometer_at_service,notes',
  fuel_records: 'id,vehicle_id,filled_on,distance_km,fuel_litres,notes',
  tasks: 'id,vehicle_id,title,due_date,completed',
  trips: 'id,vehicle_id,trip_date,place,distance_km,remind',
  part_reports: 'vehicle_id,component,picture,picture_date,signs,signs_date',
};
const PAGE = 1000;
const check = <R,>(r: { data: R; error: { message: string } | null }): R => { if (r.error) throw new Error(r.error.message); return r.data; };

export async function pull(db: SupabaseClient, userId: string): Promise<{ snapshot: Snapshot; gregId: string | null }> {
  const tables = emptyTables();
  await Promise.all(TABLES.map(async (t) => {
    const order = t === 'part_reports' ? 'component' : 'id';
    for (let from = 0; ; from += PAGE) {
      let q = db.from(t).select(COLUMNS[t]).eq('user_id', userId).order(order);
      if (t === 'part_reports') q = q.order('vehicle_id');
      const rows = (check(await q.range(from, from + PAGE - 1)) ?? []) as unknown as Row[];
      for (const r of rows) tables[t][rowKey(t, r)] = r;
      if (rows.length < PAGE) return;
    }
  }));
  const profile = check(await db.from('profiles').select('display_name,checklist,greg_id').eq('id', userId).maybeSingle()) as { display_name: string; checklist: Record<string, boolean>; greg_id: string } | null;
  // Through the app's own shape and back, so a default or a number written another way never looks like a change.
  const snapshot = toSnapshot(fromSnapshot({ tables, profile: { display_name: profile?.display_name ?? '', checklist: profile?.checklist ?? {} } }, emptyData()));
  return { snapshot, gregId: profile?.greg_id ?? null };
}
/** Sends the differences. Calls `saved` after each step, so a lost connection halfway never repeats or loses work. */
export async function push(db: SupabaseClient, userId: string, want: Snapshot, have: Snapshot, saved: (now: Snapshot) => Promise<void>): Promise<void> {
  let now = have;
  for (const c of changes(want, have)) {
    if (c.upsert.length) {
      for (let i = 0; i < c.upsert.length; i += 200) check(await db.from(c.table).upsert(c.upsert.slice(i, i + 200).map((r) => ({ ...r, user_id: userId })), { onConflict: c.table === 'part_reports' ? 'vehicle_id,component' : 'id' }));
    }
    for (const r of c.remove) {
      const q = db.from(c.table).delete().eq('user_id', userId);
      check(await (c.table === 'part_reports' ? q.eq('vehicle_id', String(r.vehicle_id)).eq('component', String(r.component)) : q.eq('id', String(r.id))));
    }
    if (c.upsert.length || c.remove.length) { now = { ...now, tables: { ...now.tables, [c.table]: want.tables[c.table] } }; await saved(now); }
  }
  if (!same(want.profile, have.profile)) { check(await db.from('profiles').update(want.profile).eq('id', userId)); await saved({ ...now, profile: want.profile }); }
}
