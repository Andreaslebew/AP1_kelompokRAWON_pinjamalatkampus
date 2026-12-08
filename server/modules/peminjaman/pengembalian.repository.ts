import { execute, placeholders, queryAll, queryOne, type Db } from '../../db/database.ts';

export type KondisiSarana = 'baik' | 'rusak' | 'hilang';

export interface PengembalianRow {
  id_peminjaman: number;
  tanggal_pengembalian: string;
  tujuan_pengembalian: string;
  kondisi_sarana: KondisiSarana;
  catatan: string | null;
  status_verifikasi: 'menunggu' | 'terverifikasi';
}

export function createPengembalianRepository(db: Db) {
  return {
    cari: (idPeminjaman: number) =>
      queryOne<PengembalianRow>(db, 'SELECT * FROM pengembalian WHERE id_peminjaman = ?', idPeminjaman),

    byIds(ids: number[]): PengembalianRow[] {
      if (!ids.length) return [];
      return queryAll<PengembalianRow>(
        db,
        `SELECT * FROM pengembalian WHERE id_peminjaman IN (${placeholders(ids.length)})`,
        ...ids,
      );
    },

    /** Mahasiswa.kembalikanSarana(): pengembalian diajukan, menunggu verifikasi admin. */
    ajukan(idPeminjaman: number, tanggal: string, tujuan: string, kondisi: KondisiSarana, catatan: string | null) {
      execute(
        db,
        `INSERT INTO pengembalian (id_peminjaman, tanggal_pengembalian, tujuan_pengembalian, kondisi_sarana, catatan)
         VALUES (?, ?, ?, ?, ?)`,
        idPeminjaman, tanggal, tujuan, kondisi, catatan,
      );
    },

    /** Pengembalian.verifikasiPengembalian(): membuat catatan bila mahasiswa belum mengajukan. */
    verifikasi(d: {
      idPeminjaman: number; tanggal: string; tujuan: string; kondisi: KondisiSarana;
      catatan: string | null; idAdmin: number; waktu: string;
    }) {
      execute(
        db,
        `INSERT INTO pengembalian
           (id_peminjaman, tanggal_pengembalian, tujuan_pengembalian, kondisi_sarana, catatan, status_verifikasi, id_admin, tanggal_verifikasi)
         VALUES (?, ?, ?, ?, ?, 'terverifikasi', ?, ?)
         ON CONFLICT (id_peminjaman) DO UPDATE SET
           kondisi_sarana = excluded.kondisi_sarana, catatan = excluded.catatan,
           status_verifikasi = 'terverifikasi', id_admin = excluded.id_admin,
           tanggal_verifikasi = excluded.tanggal_verifikasi`,
        d.idPeminjaman, d.tanggal, d.tujuan, d.kondisi, d.catatan, d.idAdmin, d.waktu,
      );
    },
  };
}

export type PengembalianRepository = ReturnType<typeof createPengembalianRepository>;
