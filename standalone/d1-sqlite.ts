import { Database } from 'bun:sqlite';

function normalizeParam(val: unknown): any {
  if (val === undefined) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  return val;
}

class SqlitePreparedStatement {
  private params: any[] = [];

  constructor(
    private readonly db: Database,
    private readonly sql: string
  ) {}

  bind(...values: any[]) {
    const next = new SqlitePreparedStatement(this.db, this.sql);
    next.params = values.map(normalizeParam);
    return next;
  }

  async first<T = any>(colName?: string): Promise<T | null> {
    const stmt = this.db.query(this.sql);
    const row = stmt.get(...this.params) as Record<string, any> | null | undefined;
    if (!row) return null;
    if (colName !== undefined) {
      return (row[colName] ?? null) as T | null;
    }
    return row as T;
  }

  async all<T = any>(): Promise<{ results: T[]; success: boolean; meta: Record<string, any> }> {
    const stmt = this.db.query(this.sql);
    const rows = stmt.all(...this.params) as T[];
    return {
      results: rows || [],
      success: true,
      meta: { changes: 0, duration: 0 },
    };
  }

  async run(): Promise<{ results: any[]; success: boolean; meta: Record<string, any> }> {
    const stmt = this.db.query(this.sql);
    const info = stmt.run(...this.params) as any;
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(info?.changes ?? 0),
        last_row_id: Number(info?.lastInsertRowid ?? 0),
        duration: 0,
      },
    };
  }

  async raw<T = any[]>(): Promise<T[]> {
    const stmt = this.db.query(this.sql);
    return (stmt.values(...this.params) as unknown as T[]) || [];
  }

  /** Internal synchronous runner for batch transactions */
  _execSync(): { results: any[]; success: boolean; meta: Record<string, any> } {
    const trimmed = this.sql.trim().toUpperCase();
    const stmt = this.db.query(this.sql);
    if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA') || trimmed.startsWith('WITH')) {
      const rows = stmt.all(...this.params);
      return { results: rows || [], success: true, meta: { changes: 0 } };
    }
    const info = stmt.run(...this.params) as any;
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(info?.changes ?? 0),
        last_row_id: Number(info?.lastInsertRowid ?? 0),
      },
    };
  }
}

export function createD1SqliteAdapter(dbPath: string): { db: Database; d1: any } {
  const db = new Database(dbPath, { create: true });
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA synchronous = NORMAL;');

  const d1 = {
    prepare(sql: string) {
      return new SqlitePreparedStatement(db, sql);
    },
    async batch(statements: SqlitePreparedStatement[]) {
      const tx = db.transaction((stmts: SqlitePreparedStatement[]) => stmts.map((s) => s._execSync()));
      return tx(statements);
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  };

  return { db, d1 };
}
