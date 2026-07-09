import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

export function openDb(file = process.env.DATABASE_FILE ?? "cxes.db") {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id           TEXT PRIMARY KEY,
      username     TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at   INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rooms (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL UNIQUE,
      is_dm      INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS memberships (
      room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (room_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id    TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body       TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, id);
  `);

  // Seed a couple of public rooms on first boot.
  const count = db.prepare("SELECT COUNT(*) as c FROM rooms WHERE is_dm = 0").get() as { c: number };
  if (count.c === 0) {
    const now = Date.now();
    const insert = db.prepare("INSERT INTO rooms(id,name,is_dm,created_at) VALUES (?,?,0,?)");
    insert.run(randomUUID(), "general", now);
    insert.run(randomUUID(), "random", now);
  }
  return db;
}

export type DB = ReturnType<typeof openDb>;
