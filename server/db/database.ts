import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export type Db = DatabaseSync;
export type Param = SQLInputValue;

export function applySchema(db: Db): void {
  const localSchema = new URL('./schema.sql', import.meta.url);
  const schemaPath = existsSync(localSchema)
    ? localSchema
    : path.resolve(process.cwd(), 'server/db/schema.sql');
  db.exec(readFileSync(schemaPath, 'utf8'));
}

/** Membuka database (dan membuat skemanya bila belum ada). Pakai ':memory:' untuk pengujian. */
export function openDatabase(file: string): Db {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  applySchema(db);
  return db;
}

/** Ambil satu baris, atau undefined bila tidak ada. */
export function queryOne<T>(db: Db, sql: string, ...params: Param[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function queryAll<T>(db: Db, sql: string, ...params: Param[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

/** Jalankan INSERT/UPDATE/DELETE; mengembalikan id baris terakhir dan jumlah baris terdampak. */
export function execute(db: Db, sql: string, ...params: Param[]) {
  const hasil = db.prepare(sql).run(...params);
  return { id: Number(hasil.lastInsertRowid), changes: Number(hasil.changes) };
}

/** Jalankan beberapa perintah sebagai satu transaksi; rollback otomatis bila ada error. */
export function inTransaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const hasil = fn();
    db.exec('COMMIT');
    return hasil;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Placeholder "?, ?, ?" untuk klausa IN. */
export const placeholders = (jumlah: number) => Array(jumlah).fill('?').join(', ');
