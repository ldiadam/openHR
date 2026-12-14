import { Database } from 'bun:sqlite';

export interface EmbeddedMigration {
  name: string;
  sql: string;
}

export function applyEmbeddedMigrations(db: Database, migrations: EmbeddedMigration[]): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS d1_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const appliedRows = db.query(`SELECT name FROM d1_migrations`).all() as Array<{ name: string }>;
  const applied = new Set(appliedRows.map((r) => r.name));

  let newlyApplied = 0;
  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    for (const mig of migrations) {
      if (applied.has(mig.name)) continue;
      console.log(`[openHR] Applying migration ${mig.name}...`);
      const tx = db.transaction(() => {
        db.exec(mig.sql);
        db.query(`INSERT INTO d1_migrations (name) VALUES (?)`).run(mig.name);
      });
      tx();
      newlyApplied++;
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
  return newlyApplied;
}
