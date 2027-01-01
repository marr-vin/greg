import type { Row } from '@/lib/sync';
/** A small stand-in for Supabase: enough of its calls for sync, with rows kept per table. */
export function fakeDb() {
  const tables: Record<string, Row[]> = { vehicles: [], maintenance_history: [], fuel_records: [], tasks: [], trips: [], part_reports: [], profiles: [], catalog_models: [] };
  const state = { offline: false, /** Writes wait until this is off. */ hold: false, writes: 0 };
  const query = (name: string) => {
    const tests: ((r: Row) => boolean)[] = []; let act: 'read' | 'delete' | 'update' | 'upsert' = 'read', body: Row[] = [], one = false, range: [number, number] | null = null;
    const key = (r: Row) => (name === 'part_reports' ? `${String(r.vehicle_id)}/${String(r.component)}` : String(r.id));
    const q = {
      select: () => q, order: () => q, limit: () => q, range: (a: number, b: number) => { range = [a, b]; return q; }, eq: (k: string, v: unknown) => { tests.push((r) => r[k] === v); return q; }, maybeSingle: () => { one = true; return q; },
      delete: () => { act = 'delete'; return q; }, update: (r: Row) => { act = 'update'; body = [r]; return q; }, upsert: (rows: Row[]) => { act = 'upsert'; body = rows; return q; },
      then: (ok: (r: { data: unknown; error: { message: string } | null }) => unknown, no?: (e: unknown) => unknown) => Promise.resolve().then(async () => {
        while (state.hold && act !== 'read') await new Promise((r) => setTimeout(r, 100));
        if (state.offline) return { data: null, error: { message: 'Network request failed' } };
        const all = (tables[name] ??= []), match = (r: Row) => tests.every((t) => t(r));
        if (act === 'read') { const rows = all.filter(match).map((r) => JSON.parse(JSON.stringify(r)) as Row); return { data: one ? (rows[0] ?? null) : range ? rows.slice(range[0], range[1] + 1) : rows, error: null }; }
        state.writes += 1;
        if (act === 'delete') { const gone = all.filter(match); tables[name] = all.filter((r) => !gone.includes(r)); if (name === 'vehicles') for (const t of Object.keys(tables)) tables[t] = tables[t].filter((r) => !gone.some((v) => v.id === r.vehicle_id)); }
        if (act === 'update') all.filter(match).forEach((r) => Object.assign(r, body[0]));
        if (act === 'upsert') for (const r of body) {
          const old = all.find((x) => key(x) === key(r));
          if (old && old.user_id !== r.user_id) return { data: null, error: { message: 'new row violates row-level security policy' } };
          if (old) Object.assign(old, r); else all.push(JSON.parse(JSON.stringify(r)) as Row);
        }
        return { data: null, error: null };
      }).then(ok, no),
    };
    return q;
  };
  return { tables, state, from: query };
}
