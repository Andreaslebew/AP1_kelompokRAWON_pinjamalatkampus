import { execute, queryAll, type Db } from '../../db/database.ts';

export interface NotifikasiRow {
  id_notifikasi: number;
  judul: string;
  isi: string;
  dibuat_pada: string;
  sudah_dibaca: number;
}

export function createNotifikasiRepository(db: Db) {
  return {
    simpan(idUser: number, judul: string, isi: string, waktu: string) {
      execute(
        db,
        'INSERT INTO notifikasi (id_user, judul, isi, dibuat_pada) VALUES (?, ?, ?, ?)',
        idUser, judul, isi, waktu,
      );
    },

    daftar(idUser: number, batas = 50): NotifikasiRow[] {
      return queryAll<NotifikasiRow>(
        db,
        'SELECT * FROM notifikasi WHERE id_user = ? ORDER BY dibuat_pada DESC, id_notifikasi DESC LIMIT ?',
        idUser, batas,
      );
    },

    tandaiSemuaDibaca(idUser: number) {
      execute(db, 'UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_user = ?', idUser);
    },

    idAdminUnit(unitKode: string): number[] {
      return queryAll<{ id_user: number }>(
        db,
        "SELECT id_user FROM pengguna WHERE peran = 'admin' AND unit_kerja = ?",
        unitKode,
      ).map((r) => r.id_user);
    },
  };
}

export type NotifikasiRepository = ReturnType<typeof createNotifikasiRepository>;
