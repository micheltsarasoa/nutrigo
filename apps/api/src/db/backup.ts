import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";

const KEEP = 30;
const folderOf = (dbPath: string) => join(dirname(dbPath), "backups");

/** The dated backups, the latest first. Anything else in the folder is left alone. */
export function backupsOf(dbPath: string) {
  const dir = folderOf(dbPath);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.db$/.test(name))
    .sort()
    .reverse()
    .map((name) => join(dir, name));
}

// Copies the DB to backups/YYYY-MM-DD.db next to it, keeps the latest 30.
export async function backupDb(dbPath: string, now = new Date()) {
  const dir = folderOf(dbPath);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${now.toISOString().slice(0, 10)}.db`);
  const sqlite = new Database(dbPath, { fileMustExist: true });
  try {
    await sqlite.backup(file);
  } finally {
    sqlite.close();
  }
  backupsOf(dbPath)
    .slice(KEEP)
    .forEach((old) => rmSync(old));
  return file;
}
