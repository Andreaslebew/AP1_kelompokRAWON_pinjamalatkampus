import { execute, placeholders, queryAll, queryOne, type Db } from '../../db/database.ts';

export type StatusPeminjaman = 'menunggu' | 'dipinjam' | 'dikembalikan' | 'ditolak' | 'dibatalkan';

export interface PeminjamanRow {
  id_peminjaman: number;
  id_mahasiswa: number;
  nama_mahasiswa: string;
  nim: string;
  id_sarana: number;
  nama_sarana: string;
  unit_kode: string;
  nama_kegiatan: string;
  tanggal_pengajuan: string;
  tanggal_pinjam: string;
  jam_mulai: string;
  jam_selesai: string;
  status: StatusPeminjaman;
  catatan: string | null;
}

export interface PenyerahanRow {
  id_peminjaman: number;
  tanggal_penyerahan: string;
  kunci_ruangan: string;
  atk: string | null;
  keterangan: string | null;
}

const SELECT = `
  SELECT p.*, m.nama AS nama_mahasiswa, m.nim, s.nama_sarana, s.unit_kode
  FROM peminjaman p
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  JOIN sarana s ON s.id_sarana = p.id_sarana`;

export interface DataPeminjaman {
  idMahasiswa: number;
  idSarana: number;
  namaKegiatan: string;
  tanggal: string;
  mulai: string;
  selesai: string;
  waktuPengajuan: string;
}

export function createPeminjamanRepository(db: Db) {
  return {
    simpan: (d: DataPeminjaman) =>
      execute(
        db,
        `INSERT INTO peminjaman (id_mahasiswa, id_sarana, nama_kegiatan, tanggal_pengajuan, tanggal_pinjam, jam_mulai, jam_selesai)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        d.idMahasiswa, d.idSarana, d.namaKegiatan, d.waktuPengajuan, d.tanggal, d.mulai, d.selesai,
      ).id,

    cari: (id: number) => queryOne<PeminjamanRow>(db, `${SELECT} WHERE p.id_peminjaman = ?`, id),

    /** Mahasiswa: miliknya sendiri. Admin: semua peminjaman sarana milik unitnya. */
    daftar(filter: { idMahasiswa?: number; unit?: string }): PeminjamanRow[] {
      const kondisi = filter.idMahasiswa ? 'p.id_mahasiswa = ?' : 's.unit_kode = ?';
      return queryAll<PeminjamanRow>(
        db,
        `${SELECT} WHERE ${kondisi} ORDER BY p.tanggal_pinjam DESC, p.jam_mulai DESC, p.id_peminjaman DESC`,
        filter.idMahasiswa ?? filter.unit ?? '',
      );
    },

    /** Peminjaman.ubahStatus() */
    ubahStatus(id: number, status: StatusPeminjaman, catatan: string | null, idAdmin: number | null, waktu: string) {
      execute(
        db,
        'UPDATE peminjaman SET status = ?, catatan = ?, id_admin = ?, tanggal_keputusan = ? WHERE id_peminjaman = ?',
        status, catatan, idAdmin, waktu, id,
      );
    },

    simpanPenyerahan(d: {
      idPeminjaman: number; tanggal: string; kunci: string; atk: string | null; keterangan: string | null; idAdmin: number;
    }) {
      execute(
        db,
        `INSERT INTO penyerahan (id_peminjaman, tanggal_penyerahan, kunci_ruangan, atk, keterangan, id_admin)
         VALUES (?, ?, ?, ?, ?, ?)`,
        d.idPeminjaman, d.tanggal, d.kunci, d.atk, d.keterangan, d.idAdmin,
      );
    },

    penyerahanByIds(ids: number[]): PenyerahanRow[] {
      if (!ids.length) return [];
      return queryAll<PenyerahanRow>(
        db,
        `SELECT * FROM penyerahan WHERE id_peminjaman IN (${placeholders(ids.length)})`,
        ...ids,
      );
    },
  };
}

export type PeminjamanRepository = ReturnType<typeof createPeminjamanRepository>;
