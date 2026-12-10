/** Tipe domain yang dipakai bersama oleh semua modul server. */

export type Peran = 'mahasiswa' | 'admin';
export type JenisSurat = 'kemahasiswaan' | 'bauk';

/** Pengguna yang sedang login (User -> Mahasiswa | Admin pada class diagram). */
export interface Pengguna {
  id: number;
  name: string;
  email: string;
  role: Peran;
  nim?: string;
  programStudi?: string;
  noHp?: string;
  /** Kode unit kerja; hanya terisi untuk admin. */
  unit?: string;
}

/** Jam sistem, bisa diganti saat pengujian agar hasil deterministik. */
export interface Jam {
  now(): Date;
}

export const jamSistem: Jam = { now: () => new Date() };
