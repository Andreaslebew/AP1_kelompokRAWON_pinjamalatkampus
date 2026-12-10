import { badRequest } from '../http/errors.ts';

export type Objek = Record<string, unknown>;

/** Memastikan body request berupa objek JSON. */
export function bodyObjek(body: unknown): Objek {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw badRequest('Data yang dikirim tidak valid.');
  }
  return body as Objek;
}

/** Teks yang sudah di-trim; string kosong bila bukan teks. */
export const teks = (nilai: unknown): string => (typeof nilai === 'string' ? nilai.trim() : '');

/** Teks opsional: undefined/kosong menjadi null. */
export const teksOpsional = (nilai: unknown): string | null => teks(nilai) || null;

export function isTanggal(nilai: unknown): nilai is string {
  if (typeof nilai !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return false;
  const [y, m, d] = nilai.split('-').map(Number);
  const tgl = new Date(Date.UTC(y, m - 1, d));
  return tgl.getUTCFullYear() === y && tgl.getUTCMonth() === m - 1 && tgl.getUTCDate() === d;
}

export const isJam = (nilai: unknown): nilai is string =>
  typeof nilai === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(nilai);

/** Bilangan bulat dari angka atau teks angka; null bila tidak valid. */
export function bilanganBulat(nilai: unknown): number | null {
  const angka = typeof nilai === 'string' && nilai.trim() !== '' ? Number(nilai) : nilai;
  return typeof angka === 'number' && Number.isInteger(angka) ? angka : null;
}

/** Id wajib dari parameter URL. */
export function idParam(nilai: string): number {
  const id = bilanganBulat(nilai);
  if (id === null || id <= 0) throw badRequest('Id tidak valid.');
  return id;
}

export function pilihan<T extends string>(nilai: unknown, daftar: readonly T[]): T | null {
  return typeof nilai === 'string' && (daftar as readonly string[]).includes(nilai) ? (nilai as T) : null;
}
