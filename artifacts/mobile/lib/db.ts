import * as SQLite from "expo-sqlite";
import type { StateStorage } from "zustand/middleware";

let dbInstance: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync("cricbook-v2.db");
    dbInstance.execSync(
      `CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`
    );
  }
  return dbInstance;
}

export const sqliteStorage: StateStorage = {
  getItem: (name: string): string | null => {
    try {
      const db = getDb();
      const row = db.getFirstSync<{ value: string }>(
        `SELECT value FROM kv WHERE key = ?`,
        [name]
      );
      return row?.value ?? null;
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      const db = getDb();
      db.runSync(
        `INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)`,
        [name, value]
      );
    } catch {
    }
  },
  removeItem: (name: string): void => {
    try {
      const db = getDb();
      db.runSync(`DELETE FROM kv WHERE key = ?`, [name]);
    } catch {
    }
  },
};
