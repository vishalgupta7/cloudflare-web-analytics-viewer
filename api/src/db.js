import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'analytics.sqlite');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function isIdempotencyError(err) {
  return /duplicate column name|already exists/i.test(err.message || '');
}

export function migrate() {
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    // Strip line comments before splitting on ";" -- a comment containing a
    // literal semicolon would otherwise be chopped into a bogus "statement".
    const withoutComments = sql.replace(/--[^\n]*/g, '');
    // Run statement-by-statement (not one db.exec() per file) so a column
    // that already exists from a prior run doesn't abort the rest of the
    // file -- ALTER TABLE ADD COLUMN has no "IF NOT EXISTS" in SQLite.
    for (const statement of withoutComments.split(';').map((s) => s.trim()).filter(Boolean)) {
      try {
        db.exec(statement);
      } catch (err) {
        if (!isIdempotencyError(err)) throw err;
      }
    }
  }
}

// Run migrations as soon as the connection opens -- other modules prepare
// statements against these tables at import time, before any explicit
// migrate() call in index.js/sync.js would otherwise run.
migrate();

export function getSyncState(key) {
  const row = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setSyncState(key, value) {
  db.prepare(
    'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}
