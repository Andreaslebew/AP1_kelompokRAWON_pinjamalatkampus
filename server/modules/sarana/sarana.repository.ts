import { execute, queryAll, queryOne, type Db } from '../../db/database.ts';

export type StatusKetersediaan = 'tersedia' | 'perawatan' | 'rusak' | 'hilang';
export type JenisSarana = 'elektronik' | 'inventaris';

export interface SaranaRow {
  id_sarana: number;
  unit_kode: string;
  nama_sarana: string;
  jenis_sarana: JenisSarana;
  ikon: string;
  lokasi: string;
  kondisi: string;
  status_ketersediaan: StatusKetersediaan;
  deskripsi: string | null;
  merk: string | null;
  spesifikasi: string | null;
  jumlah_stok: number | null;
}

/** Data sarana yang sudah tervalidasi (dipakai untuk tambah & ubah). */
export interface DataSarana {
  nama: string;
  jenis: JenisSarana;
  ikon: string;
  lokasi: string;
  kondisi: string;
  deskripsi: string | null;
  merk: string | null;
  spesifikasi: string | null;
  jumlahStok: number | null;
}

export interface JadwalTutupRow {
  id_jadwal_tutup: number;
  id_sarana: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  alasan: string;
}

export interface JadwalPeminjamanRow {
  id_peminjaman: number;
  tanggal_pinjam: string;
  jam_mulai: string;
  jam_selesai: string;
  status: 'menunggu' | 'dipinjam';
}

const STATUS_AKTIF = "('menunggu', 'dipinjam')";

export function createSaranaRepository(db: Db) {
  return {
    daftar: () =>
      queryAll<SaranaRow>(db, 'SELECT * FROM sarana WHERE dihapus_pada IS NULL ORDER BY id_sarana'),

    cari: (id: number) =>
      queryOne<SaranaRow>(db, 'SELECT * FROM sarana WHERE id_sarana = ? AND dihapus_pada IS NULL', id),

    tambah(unit: string, d: DataSarana): number {
      return execute(
        db,
        `INSERT INTO sarana (unit_kode, nama_sarana, jenis_sarana, ikon, lokasi, kondisi, deskripsi, merk, spesifikasi, jumlah_stok)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        unit, d.nama, d.jenis, d.ikon, d.lokasi, d.kondisi, d.deskripsi, d.merk, d.spesifikasi, d.jumlahStok,
      ).id;
    },

    ubah(id: number, d: DataSarana) {
      execute(
        db,
        `UPDATE sarana SET nama_sarana = ?, jenis_sarana = ?, ikon = ?, lokasi = ?, kondisi = ?,
                deskripsi = ?, merk = ?, spesifikasi = ?, jumlah_stok = ?
         WHERE id_sarana = ?`,
        d.nama, d.jenis, d.ikon, d.lokasi, d.kondisi, d.deskripsi, d.merk, d.spesifikasi, d.jumlahStok, id,
      );
    },

    /** Sarana.updateStatus() */
    ubahStatus(id: number, status: StatusKetersediaan, kondisi?: string) {
      if (kondisi === undefined) {
        execute(db, 'UPDATE sarana SET status_ketersediaan = ? WHERE id_sarana = ?', status, id);
      } else {
        execute(
          db,
          'UPDATE sarana SET status_ketersediaan = ?, kondisi = ? WHERE id_sarana = ?',
          status, kondisi, id,
        );
      }
    },

    hapusLunak(id: number, waktu: string) {
      execute(db, 'UPDATE sarana SET dihapus_pada = ? WHERE id_sarana = ?', waktu, id);
    },

    /** Peminjaman yang sudah dimulai tetapi belum dikembalikan, per sarana. */
    peminjamanBerjalan(sekarang: string): Map<number, { tanggal: string; selesai: string }> {
      const rows = queryAll<{ id_sarana: number; tanggal_pinjam: string; jam_selesai: string }>(
        db,
        `SELECT id_sarana, tanggal_pinjam, jam_selesai FROM peminjaman
         WHERE status = 'dipinjam' AND tanggal_pinjam || ' ' || jam_mulai <= ?
         ORDER BY tanggal_pinjam, jam_mulai`,
        sekarang,
      );
      // baris terakhir (paling baru dimulai) menimpa yang lama
      return new Map(rows.map((r) => [r.id_sarana, { tanggal: r.tanggal_pinjam, selesai: r.jam_selesai }]));
    },

    jadwalPeminjaman: (idSarana: number) =>
      queryAll<JadwalPeminjamanRow>(
        db,
        `SELECT id_peminjaman, tanggal_pinjam, jam_mulai, jam_selesai, status FROM peminjaman
         WHERE id_sarana = ? AND status IN ${STATUS_AKTIF} ORDER BY tanggal_pinjam, jam_mulai`,
        idSarana,
      ),

    jumlahPeminjamanAktif: (idSarana: number) =>
      queryOne<{ n: number }>(
        db,
        `SELECT COUNT(*) AS n FROM peminjaman WHERE id_sarana = ? AND status IN ${STATUS_AKTIF}`,
        idSarana,
      )?.n ?? 0,

    /** Ada peminjaman aktif lain yang beririsan dengan rentang waktu ini? */
    adaBentrok(idSarana: number, tanggal: string, mulai: string, selesai: string, kecualiId = 0): boolean {
      return !!queryOne(
        db,
        `SELECT 1 FROM peminjaman
         WHERE id_sarana = ? AND tanggal_pinjam = ? AND status IN ${STATUS_AKTIF}
           AND id_peminjaman <> ? AND jam_mulai < ? AND ? < jam_selesai`,
        idSarana, tanggal, kecualiId, selesai, mulai,
      );
    },

    /** Jadwal tutup yang beririsan (mengembalikan alasannya). */
    tutupBentrok: (idSarana: number, tanggal: string, mulai: string, selesai: string) =>
      queryOne<JadwalTutupRow>(
        db,
        `SELECT * FROM jadwal_tutup
         WHERE id_sarana = ? AND tanggal = ? AND jam_mulai < ? AND ? < jam_selesai`,
        idSarana, tanggal, selesai, mulai,
      ),

    daftarTutup: (idSarana: number) =>
      queryAll<JadwalTutupRow>(
        db,
        'SELECT * FROM jadwal_tutup WHERE id_sarana = ? ORDER BY tanggal, jam_mulai',
        idSarana,
      ),

    cariTutup: (id: number) =>
      queryOne<JadwalTutupRow>(db, 'SELECT * FROM jadwal_tutup WHERE id_jadwal_tutup = ?', id),

    tambahTutup(idSarana: number, tanggal: string, mulai: string, selesai: string, alasan: string, idAdmin: number, waktu: string) {
      return execute(
        db,
        `INSERT INTO jadwal_tutup (id_sarana, tanggal, jam_mulai, jam_selesai, alasan, id_admin, dibuat_pada)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        idSarana, tanggal, mulai, selesai, alasan, idAdmin, waktu,
      ).id;
    },

    hapusTutup(id: number) {
      execute(db, 'DELETE FROM jadwal_tutup WHERE id_jadwal_tutup = ?', id);
    },
  };
}

export type SaranaRepository = ReturnType<typeof createSaranaRepository>;
