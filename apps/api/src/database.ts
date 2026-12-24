import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";

export type AppDatabase = Database.Database;

// Opens the SQLite database at `path`, or an in-memory one for ":memory:", and creates its tables.
export function openDatabase(path: string): AppDatabase {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const database = new Database(path);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      sex TEXT NOT NULL,
      age INTEGER NOT NULL,
      height_cm REAL NOT NULL,
      weight_kg REAL NOT NULL,
      activity_level TEXT NOT NULL,
      weight_goal TEXT NOT NULL,
      units TEXT NOT NULL
    );
    -- One row per user once they set a target; NULL means "calculated".
    CREATE TABLE IF NOT EXISTS goal_overrides (
      user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      calories INTEGER,
      protein INTEGER,
      carbs INTEGER,
      fat INTEGER
    );
    -- Each entry keeps its own copy of the food's nutrition, so a past day never changes.
    CREATE TABLE IF NOT EXISTS log_entries (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      meal TEXT NOT NULL,
      fdc_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      brand TEXT,
      nutrients_per_gram TEXT NOT NULL,
      serving_label TEXT,
      serving_grams REAL,
      grams REAL NOT NULL,
      unit TEXT NOT NULL,
      quantity REAL NOT NULL,
      logged_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS log_entries_by_day ON log_entries (user_id, date);
  `);
  return database;
}
