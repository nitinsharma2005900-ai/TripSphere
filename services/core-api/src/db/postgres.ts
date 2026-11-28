import 'dotenv/config';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, types } from 'pg';

types.setTypeParser(1082, value => value);
types.setTypeParser(1700, value => Number(value));
const tables = ['users', 'properties', 'room_types', 'rate_plans', 'date_inventories',
  'inventory_holds', 'reservations', 'payment_records', 'audit_logs', 'sessions',
  'wishlists', 'notifications'] as const;
type Store = { [K in typeof tables[number]]: Map<string, any> };
const emptyStore = (): Store => Object.fromEntries(tables.map(t => [t, new Map()])) as Store;
const keyFor = (table: string, row: any) => table === 'date_inventories'
  ? `${row.room_type_id}_${row.date}` : table === 'payment_records' ? row.idempotency_key : row.id;
export interface QueryResult<T = any> { rows: T[]; rowCount: number }
export interface DatabaseClient { query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> }

export class DatabaseService {
  public isolation: { targetDatabase: string; sourceDatabase: string; schemaUnchanged: boolean; rowCountsUnchanged: boolean; tablesChecked: number } | null = null;
  private pool: Pool | null = null;
  private connected = false;
  private fallback = emptyStore();
  private context = new AsyncLocalStorage<{ store: Store; query: DatabaseClient['query'] }>();
  private queue: Promise<unknown> = Promise.resolve();
  get mem(): Store { return this.context.getStore()?.store || this.fallback; }
  get isPostgresActive() { return this.connected; }

  async init() {
    if (this.connected) return;
    if (!process.env.DATABASE_URL) {
      if (process.env.NODE_ENV === 'test' || process.env.DATABASE_MODE === 'memory') return;
      throw new Error('DATABASE_URL is required. Memory mode must be explicitly selected for development.');
    }
    let connectionString = process.env.DATABASE_URL;
    if (process.env.DATABASE_NAME) {
      // Shared free compute, isolated logical database. Never run TripSphere DDL
      // against the provider's original database or modify its roles/tables.
      const target = process.env.DATABASE_NAME;
      if (!/^tripsphere(?:_[a-z0-9]+)?$/.test(target)) throw new Error('Invalid isolated TripSphere database name.');
      const admin = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10000 });
      try {
        const sourceDatabase = new URL(connectionString).pathname.slice(1);
        if (sourceDatabase === target) throw new Error('Isolation provisioning requires the original provider URL.');
        const inspect = async () => {
          const metadata = await admin.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name");
          const counts: Record<string, number> = {};
          for (const row of metadata.rows) {
            const name = String(row.table_name).replace(/"/g, '""');
            const result = await admin.query(`SELECT count(*)::int AS count FROM public."${name}"`);
            counts[row.table_name] = result.rows[0].count;
          }
          const schema = await admin.query("SELECT md5(string_agg(table_name||column_name||data_type,',' ORDER BY table_name,ordinal_position)) AS fingerprint FROM information_schema.columns WHERE table_schema='public'");
          return { counts, schema: schema.rows[0].fingerprint };
        };
        const before = await inspect();
        const found = await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [target]);
        if (!found.rowCount) {
          try { await admin.query(`CREATE DATABASE "${target}"`); }
          catch (err: any) { if (err.code !== '42P04') throw err; }
        }
        const after = await inspect();
        this.isolation = { targetDatabase: target, sourceDatabase,
          schemaUnchanged: before.schema === after.schema,
          rowCountsUnchanged: JSON.stringify(before.counts) === JSON.stringify(after.counts), tablesChecked: Object.keys(before.counts).length };
        console.log('[database-isolation]', JSON.stringify(this.isolation));
      } finally { await admin.end(); }
      const url = new URL(connectionString); url.pathname = `/${target}`; connectionString = url.toString();
    }
    this.pool = new Pool({ connectionString, max: 5,
      connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
    this.pool.on('error', err => console.error('[database]', err.message));
    await this.pool.query(readFileSync(join(__dirname, 'schema.sql'), 'utf8'));
    this.connected = true;
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<QueryResult<T>> {
    const scoped = this.context.getStore();
    if (scoped) return scoped.query<T>(sql, params);
    if (!this.pool) throw new Error('SQL requires PostgreSQL');
    const result = await this.pool.query(sql, params);
    return { rows: result.rows, rowCount: result.rowCount || 0 };
  }

  async transaction<T>(callback: (client: DatabaseClient) => Promise<T>): Promise<T> {
    const scoped = this.context.getStore();
    if (scoped) return callback({ query: scoped.query });
    // Coarse advisory lock protects the retained domain model across API replicas
    // and workers. PostgreSQL is authoritative; only changed rows are persisted.
    if (this.pool && this.connected) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query("SET LOCAL statement_timeout = '30s'");
        await client.query('SELECT pg_advisory_xact_lock(117441, 11)');
        const store = emptyStore();
        const before = new Map<string, string>();
        const columns = new Map<string, Set<string>>();
        const metadata = await client.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()");
        for (const row of metadata.rows) {
          if (!columns.has(row.table_name)) columns.set(row.table_name, new Set());
          columns.get(row.table_name)!.add(row.column_name);
        }
        for (const table of tables) {
          const result = await client.query(`SELECT * FROM ${table}`);
          for (const row of result.rows) {
            const normalized = JSON.parse(JSON.stringify(row));
            store[table].set(keyFor(table, row), normalized);
            before.set(`${table}:${row.id}`, JSON.stringify(normalized));
          }
        }
        const query: DatabaseClient['query'] = async (sql, params) => {
          const r = await client.query(sql, params);
          return { rows: r.rows, rowCount: r.rowCount || 0 };
        };
        const result = await this.context.run({ store, query }, () => callback({ query }));
        for (const table of tables) {
          const groups = new Map<string, any[]>();
          for (const row of store[table].values()) {
            if (before.get(`${table}:${row.id}`) === JSON.stringify(row)) continue;
            const keys = Object.keys(row).filter(k => columns.get(table)?.has(k)).sort();
            const signature = keys.join(',');
            if (!groups.has(signature)) groups.set(signature, []);
            groups.get(signature)!.push(row);
          }
          for (const [signature, rows] of groups) {
            const names = signature.split(',').map(k => `"${k}"`);
            const updates = names.filter(k => k !== '"id"').map(k => `${k}=EXCLUDED.${k}`).join(',');
            await client.query(`INSERT INTO ${table} (${names.join(',')}) SELECT ${names.join(',')} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb) ON CONFLICT (id) DO UPDATE SET ${updates}`, [JSON.stringify(rows)]);
          }
        }
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }
    }
    const run = this.queue.then(async () => {
      const snapshot = structuredClone(this.fallback);
      const query: DatabaseClient['query'] = async () => { throw new Error('SQL requires PostgreSQL'); };
      try { return await this.context.run({ store: this.fallback, query }, () => callback({ query })); }
      catch (error) { this.fallback = snapshot; throw error; }
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async close() { await this.pool?.end(); this.connected = false; }
}
export const db = new DatabaseService();
