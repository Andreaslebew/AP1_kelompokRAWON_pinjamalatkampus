import { queryAll, type Db } from '../../db/database.ts';

export interface RekapRow {
  unit: string;
  total: number;
  menunggu: number;
  dipinjam: number;
  dikembalikan: number;
  ditolak: number;
  dibatalkan: number;
  kerusakan: number;
}

export function createLaporanRepository(db: Db) {
  return {
    /** Rekap peminjaman per badan pengelola sarana, opsional dibatasi rentang tanggal pinjam. */
    rekapPerUnit(dari: string | null, sampai: string | null): RekapRow[] {
      return queryAll<RekapRow>(
        db,
        `SELECT u.kode AS unit,
                COUNT(p.id_peminjaman) AS total,
                COALESCE(SUM(p.status = 'menunggu'), 0) AS menunggu,
                COALESCE(SUM(p.status = 'dipinjam'), 0) AS dipinjam,
                COALESCE(SUM(p.status = 'dikembalikan'), 0) AS dikembalikan,
                COALESCE(SUM(p.status = 'ditolak'), 0) AS ditolak,
                COALESCE(SUM(p.status = 'dibatalkan'), 0) AS dibatalkan,
                (SELECT COUNT(*) FROM laporan_kerusakan k JOIN sarana sk ON sk.id_sarana = k.id_sarana
                 WHERE sk.unit_kode = u.kode) AS kerusakan
         FROM unit u
         LEFT JOIN sarana s ON s.unit_kode = u.kode
         LEFT JOIN peminjaman p ON p.id_sarana = s.id_sarana
              AND (? IS NULL OR p.tanggal_pinjam >= ?) AND (? IS NULL OR p.tanggal_pinjam <= ?)
         WHERE u.kelola_sarana = 1
         GROUP BY u.kode
         ORDER BY u.rowid`,
        dari, dari, sampai, sampai,
      );
    },
  };
}

export type LaporanRepository = ReturnType<typeof createLaporanRepository>;
