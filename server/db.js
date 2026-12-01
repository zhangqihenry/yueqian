import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR } from './config.js';

export const db = new DatabaseSync(path.join(DATA_DIR, 'yueqian.db'));

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS batches (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    type        TEXT NOT NULL CHECK (type IN ('read', 'study', 'sign')),
    status      TEXT NOT NULL DEFAULT 'paused' CHECK (status IN ('active', 'paused')),
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS files (
    id         TEXT PRIMARY KEY,
    batch_id   TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    ext        TEXT NOT NULL,
    size       INTEGER NOT NULL,
    kind       TEXT NOT NULL,
    preview    TEXT NOT NULL DEFAULT 'none',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_files_batch ON files(batch_id);

  CREATE TABLE IF NOT EXISTS confirmations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id    TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    employee_no TEXT NOT NULL COLLATE NOCASE,
    department  TEXT NOT NULL,
    signature   BLOB NOT NULL,
    sig_w       INTEGER NOT NULL,
    sig_h       INTEGER NOT NULL,
    created_at  INTEGER NOT NULL,
    UNIQUE (batch_id, employee_no)
  );
`);

const getSettingStmt = db.prepare('SELECT value FROM settings WHERE key = ?');
const setSettingStmt = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
);

export function getSetting(key, fallback = null) {
  const row = getSettingStmt.get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  setSettingStmt.run(key, String(value));
}

export function getDepartments() {
  try {
    const list = JSON.parse(getSetting('departments', '[]'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
