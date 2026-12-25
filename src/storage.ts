import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Set on the live server, where it survives deploys. Development and tests start empty every time.
const dir = process.env.STATE_DIRECTORY;

/** The game's own database, for what has to outlive a room or a deploy: scores, coins, unlocks. */
export const db = new DatabaseSync(dir ? join(dir, "game.db") : ":memory:");

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS accounts (
    key TEXT PRIMARY KEY, name TEXT NOT NULL, player TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, player TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS discord (id TEXT PRIMARY KEY, player TEXT NOT NULL UNIQUE, name TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS stock (card TEXT PRIMARY KEY, count INTEGER NOT NULL) STRICT;
  CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player);
`);

const select = db.prepare("SELECT data FROM players WHERE id = ?");
const upsert = db.prepare("INSERT INTO players VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data");

/** What was saved for a player, or `undefined` the first time. */
export function loadPlayer<T>(id: string): T | undefined {
  const row = select.get(id);
  return row && JSON.parse(row.data as string);
}

let changing = false;

/**
 * Saves everything `change` does, or nothing of it: when it throws, or the server stops in the middle of it, the
 * database is as it was before. It can't wait for anything, so nothing else gets in between.
 */
export function atomically<T>(change: () => T): T {
  if (changing) { return change(); } // part of a larger change
  db.exec("BEGIN IMMEDIATE");
  changing = true;
  try {
    const result = change();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    try { db.exec("ROLLBACK"); } catch { /* SQLite did it already */ }
    throw e;
  } finally {
    changing = false;
  }
}
export function savePlayer(id: string, data: unknown) {
  upsert.run(id, JSON.stringify(data));
}
