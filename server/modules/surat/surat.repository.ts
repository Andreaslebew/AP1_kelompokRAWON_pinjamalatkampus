import { execute, placeholders, queryAll, queryOne, type Db } from '../../db/database.ts';
import type { JenisSurat } from '../../types.ts';

export type StatusPermohonan = 'menunggu' | 'disetujui' | 'ditolak';
export type StatusVerifikasi = 'belum' | 'valid' | 'tidak_valid';

export interface PermohonanRow {
  id_permohonan: number;
  jenis: JenisSurat;
  id_mahasiswa: number;
  nama_mahasiswa: string;
  nim: string;
  nama_kegiatan: string;
  tanggal_kegiatan: string;
  deskripsi: string;
  id_sarana: number | null;
  nama_sarana: string | null;
  berkas_nama: string | null;
  berkas_path: string | null;
  status: StatusPermohonan;
  catatan: string | null;
  tanggal_pengajuan: string;
}

export interface SuratRow {
  id_surat: number;
  jenis: JenisSurat;
  id_permohonan: number;
  nomor_surat: string;
  kode_verifikasi: string;
  tanggal_terbit: string;
  file_surat: string;
  id_mahasiswa: number;
  nama_mahasiswa: string;
  nim: string;
  nama_kegiatan: string;
  tanggal_kegiatan: string;
  deskripsi: string;
  nama_sarana: string | null;
  nama_penerbit: string;
  unit_penerbit: string;
}

export interface LampiranRow {
  id_lampiran: number;
  id_surat: number;
  jenis: JenisSurat;
  nomor_surat: string;
  status_verifikasi: StatusVerifikasi;
  catatan: string | null;
  id_peminjaman: number | null;
  id_permohonan: number | null;
}

export interface LampiranDto {
  id: number;
  suratId: number;
  jenis: JenisSurat;
  nomorSurat: string;
  status: StatusVerifikasi;
  catatan?: string;
}

export const toLampiranDto = (r: LampiranRow): LampiranDto => ({
  id: r.id_lampiran,
  suratId: r.id_surat,
  jenis: r.jenis,
  nomorSurat: r.nomor_surat,
  status: r.status_verifikasi,
  catatan: r.catatan ?? undefined,
});

const SELECT_PERMOHONAN = `
  SELECT p.*, m.nama AS nama_mahasiswa, m.nim, s.nama_sarana
  FROM permohonan_surat p
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  LEFT JOIN sarana s ON s.id_sarana = p.id_sarana`;

const SELECT_SURAT = `
  SELECT t.*, p.id_mahasiswa, m.nama AS nama_mahasiswa, m.nim, p.nama_kegiatan, p.tanggal_kegiatan,
         p.deskripsi, s.nama_sarana, a.nama AS nama_penerbit, a.unit_kerja AS unit_penerbit
  FROM surat_persetujuan t
  JOIN permohonan_surat p ON p.id_permohonan = t.id_permohonan
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  JOIN pengguna a ON a.id_user = t.id_penerbit
  LEFT JOIN sarana s ON s.id_sarana = p.id_sarana`;

const SELECT_LAMPIRAN = `
  SELECT l.id_lampiran, l.id_surat, t.jenis, t.nomor_surat, l.status_verifikasi, l.catatan,
         l.id_peminjaman, l.id_permohonan
  FROM lampiran_surat l JOIN surat_persetujuan t ON t.id_surat = l.id_surat`;

export interface DataPermohonan {
  jenis: JenisSurat;
  idMahasiswa: number;
  namaKegiatan: string;
  tanggalKegiatan: string;
  deskripsi: string;
  idSarana: number | null;
  berkasNama: string | null;
  berkasPath: string | null;
  waktu: string;
}

export function createSuratRepository(db: Db) {
  return {
    // ---------- permohonan ----------
    simpanPermohonan: (d: DataPermohonan) =>
      execute(
        db,
        `INSERT INTO permohonan_surat
           (jenis, id_mahasiswa, nama_kegiatan, tanggal_kegiatan, deskripsi, id_sarana, berkas_nama, berkas_path, tanggal_pengajuan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        d.jenis, d.idMahasiswa, d.namaKegiatan, d.tanggalKegiatan, d.deskripsi, d.idSarana,
        d.berkasNama, d.berkasPath, d.waktu,
      ).id,

    cariPermohonan: (id: number) =>
      queryOne<PermohonanRow>(db, `${SELECT_PERMOHONAN} WHERE p.id_permohonan = ?`, id),

    daftarPermohonan(filter: { idMahasiswa?: number; jenis?: JenisSurat }): PermohonanRow[] {
      const kondisi: string[] = [];
      const params: (string | number)[] = [];
      if (filter.idMahasiswa) {
        kondisi.push('p.id_mahasiswa = ?');
        params.push(filter.idMahasiswa);
      }
      if (filter.jenis) {
        kondisi.push('p.jenis = ?');
        params.push(filter.jenis);
      }
      const where = kondisi.length ? `WHERE ${kondisi.join(' AND ')}` : '';
      return queryAll<PermohonanRow>(
        db,
        `${SELECT_PERMOHONAN} ${where} ORDER BY p.tanggal_pengajuan DESC, p.id_permohonan DESC`,
        ...params,
      );
    },

    putuskanPermohonan(id: number, status: StatusPermohonan, catatan: string | null, idAdmin: number, waktu: string) {
      execute(
        db,
        'UPDATE permohonan_surat SET status = ?, catatan = ?, id_admin = ?, tanggal_persetujuan = ? WHERE id_permohonan = ?',
        status, catatan, idAdmin, waktu, id,
      );
    },

    // ---------- surat ----------
    cariSurat: (id: number) => queryOne<SuratRow>(db, `${SELECT_SURAT} WHERE t.id_surat = ?`, id),

    suratByPermohonan(ids: number[]): SuratRow[] {
      if (!ids.length) return [];
      return queryAll<SuratRow>(db, `${SELECT_SURAT} WHERE t.id_permohonan IN (${placeholders(ids.length)})`, ...ids);
    },

    daftarSuratMahasiswa(idMahasiswa: number, jenis?: JenisSurat): SuratRow[] {
      return queryAll<SuratRow>(
        db,
        `${SELECT_SURAT} WHERE p.id_mahasiswa = ? ${jenis ? 'AND t.jenis = ?' : ''} ORDER BY t.tanggal_terbit DESC, t.id_surat DESC`,
        ...(jenis ? [idMahasiswa, jenis] : [idMahasiswa]),
      );
    },

    jumlahSuratTahun: (jenis: JenisSurat, tahun: string) =>
      queryOne<{ n: number }>(
        db,
        "SELECT COUNT(*) AS n FROM surat_persetujuan WHERE jenis = ? AND substr(tanggal_terbit, 1, 4) = ?",
        jenis, tahun,
      )?.n ?? 0,

    kodeSudahAda: (kode: string) => !!queryOne(db, 'SELECT 1 FROM surat_persetujuan WHERE kode_verifikasi = ?', kode),

    simpanSurat(d: {
      jenis: JenisSurat; idPermohonan: number; nomor: string; kode: string;
      tanggal: string; file: string; idPenerbit: number;
    }) {
      return execute(
        db,
        `INSERT INTO surat_persetujuan (jenis, id_permohonan, nomor_surat, kode_verifikasi, tanggal_terbit, file_surat, id_penerbit)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        d.jenis, d.idPermohonan, d.nomor, d.kode, d.tanggal, d.file, d.idPenerbit,
      ).id;
    },

    // ---------- lampiran ----------
    simpanLampiran(idSurat: number, ref: { idPeminjaman?: number; idPermohonan?: number }) {
      execute(
        db,
        'INSERT INTO lampiran_surat (id_surat, id_peminjaman, id_permohonan) VALUES (?, ?, ?)',
        idSurat, ref.idPeminjaman ?? null, ref.idPermohonan ?? null,
      );
    },

    lampiranPeminjaman(ids: number[]): LampiranRow[] {
      if (!ids.length) return [];
      return queryAll<LampiranRow>(
        db,
        `${SELECT_LAMPIRAN} WHERE l.id_peminjaman IN (${placeholders(ids.length)}) ORDER BY t.jenis`,
        ...ids,
      );
    },

    lampiranPermohonan(ids: number[]): LampiranRow[] {
      if (!ids.length) return [];
      return queryAll<LampiranRow>(
        db,
        `${SELECT_LAMPIRAN} WHERE l.id_permohonan IN (${placeholders(ids.length)}) ORDER BY t.jenis`,
        ...ids,
      );
    },

    cariLampiran: (id: number) => queryOne<LampiranRow>(db, `${SELECT_LAMPIRAN} WHERE l.id_lampiran = ?`, id),

    /** Unit pemilik sarana pada peminjaman yang memuat lampiran ini (null bila lampiran milik permohonan). */
    unitPeminjamanLampiran: (idPeminjaman: number) =>
      queryOne<{ unit_kode: string }>(
        db,
        'SELECT s.unit_kode FROM peminjaman p JOIN sarana s ON s.id_sarana = p.id_sarana WHERE p.id_peminjaman = ?',
        idPeminjaman,
      )?.unit_kode,

    jenisPermohonan: (idPermohonan: number) =>
      queryOne<{ jenis: JenisSurat }>(db, 'SELECT jenis FROM permohonan_surat WHERE id_permohonan = ?', idPermohonan)?.jenis,

    pemilikLampiran: (id: number) =>
      queryOne<{ id_mahasiswa: number }>(
        db,
        `SELECT COALESCE(p.id_mahasiswa, ps.id_mahasiswa) AS id_mahasiswa
         FROM lampiran_surat l
         LEFT JOIN peminjaman p ON p.id_peminjaman = l.id_peminjaman
         LEFT JOIN permohonan_surat ps ON ps.id_permohonan = l.id_permohonan
         WHERE l.id_lampiran = ?`,
        id,
      )?.id_mahasiswa,

    setVerifikasi(id: number, status: StatusVerifikasi, catatan: string | null, idAdmin: number, waktu: string) {
      execute(
        db,
        'UPDATE lampiran_surat SET status_verifikasi = ?, catatan = ?, id_verifikator = ?, tanggal_verifikasi = ? WHERE id_lampiran = ?',
        status, catatan, idAdmin, waktu, id,
      );
    },
  };
}

export type SuratRepository = ReturnType<typeof createSuratRepository>;
