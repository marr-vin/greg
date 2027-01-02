// Imitates the parts of supabase-js that GREG uses, running each call through psql
// as the "authenticated" role, so real constraints and row-level security apply.
import { execFileSync } from 'node:child_process';

const lit = (v) => (v === null ? 'null' : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replaceAll("'", "''")}'`);

export function psql(db, sql) {
  return execFileSync('psql', [db, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8', stdio: 'pipe' }).trim();
}

export function createPsqlClient(db, userId, role = 'authenticated') {
  const execute = (sql) => {
    try {
      const out = psql(db, `begin; set local role ${role}; set local request.jwt.claim.sub = '${userId}'; ${sql}; commit;`);
      return { data: JSON.parse(out), error: null };
    } catch (e) {
      return { data: null, error: { message: String(e.stderr || e.message).replace(/^ERROR:\s*/, '').split('\n')[0] } };
    }
  };
  class Query {
    constructor(table) { Object.assign(this, { table, verb: 'select', where: [], tail: '', cols: '*' }); }
    select(cols) { this.cols = cols; return this; }
    insert(rows) { this.verb = 'insert'; this.rows = [rows].flat(); return this; }
    upsert(rows, { onConflict }) { this.insert(rows); this.conflict = onConflict; return this; }
    update(changes) { this.verb = 'update'; this.changes = changes; return this; }
    delete() { this.verb = 'delete'; return this; }
    eq(col, value) { this.where.push(`${col} = ${lit(value)}`); return this; }
    order(col, { ascending }) { this.tail += ` order by ${col} ${ascending ? 'asc' : 'desc'}`; return this; }
    limit(n) { this.tail += ` limit ${n}`; return this; }
    range(from, to) { this.tail += ` limit ${to - from + 1} offset ${from}`; return this; }
    sql() {
      const where = this.where.length ? ` where ${this.where.join(' and ')}` : '';
      const back = ` returning ${this.cols}`;
      if (this.verb === 'select') return `select ${this.cols} from public.${this.table}${where}${this.tail}`;
      if (this.verb === 'delete') return `delete from public.${this.table}${where}${back}`;
      if (this.verb === 'update') return `update public.${this.table} set ${Object.entries(this.changes).map(([k, v]) => `${k} = ${lit(v)}`).join(', ')}${where}${back}`;
      const cols = Object.keys(this.rows[0]);
      const values = this.rows.map((r) => `(${cols.map((c) => lit(r[c])).join(', ')})`).join(', ');
      const conflict = this.conflict ? ` on conflict (${this.conflict}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}` : '';
      return `insert into public.${this.table} (${cols.join(', ')}) values ${values}${conflict}${back}`;
    }
    then(resolve) { resolve(execute(`with q as (${this.sql()}) select coalesce(json_agg(q), '[]') from q`)); }
  }
  // Plain selects run without the CTE wrapper so ordering is kept.
  const base = Query.prototype.then;
  Query.prototype.then = function (resolve) {
    if (this.verb === 'select') return resolve(execute(`select coalesce(json_agg(q), '[]') from (${this.sql()}) q`));
    return base.call(this, resolve);
  };
  return {
    from: (table) => new Query(table),
    rpc: async (name, args) => execute(`select to_json(public.${name}(${Object.entries(args).map(([k, v]) => `${k} => ${lit(v)}`).join(', ')}))`),
  };
}
