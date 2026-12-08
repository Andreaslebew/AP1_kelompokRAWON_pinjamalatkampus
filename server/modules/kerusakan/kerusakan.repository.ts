import { execute, queryAll, queryOne, type Db } from '../../db/database.ts';

export interface KerusakanRow {
  id_laporan: number;
  id_sarana: number;
  nama_sarana: string;
  unit_kode: string;
  nama_mahasiswa: string;
  nim: string;
  id_mahasiswa: number;
  deskripsi: string;
  foto_nama: string | null;
  foto_path: string | null;
  status: 'baru' | 'ditangani';
  dibuat_pada: string;
}

const SELECT = `
  SELECT l.*, s.nama_sarana, s.unit_kode, m.nama AS nama_mahasiswa, m.nim
  FROM laporan_kerusakan l
  JOIN sarana s ON s.id_sarana = l.id_sarana
  JOIN pengguna m ON m.id_user = l.id_mahasiswa`;

export function createKerusakanRepository(db: Db) {
  return {
    simpan(d: {
      idPeminjaman: number; idSarana: number; idMahasiswa: number; deskripsi: string;
      fotoNama: string | null; fotoPath: string | null; waktu: string;
    }) {
      return execute(
        db,
        `INSERT INTO laporan_kerusakan (id_peminjaman, id_sarana, id_mahasiswa, deskripsi, foto_nama, foto_path, dibuat_pada)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        d.idPeminjaman, d.idSarana, d.idMahasiswa, d.deskripsi, d.fotoNama, d.fotoPath, d.waktu,
      ).id;
    },

    cari: (id: number) => queryOne<KerusakanRow>(db, `${SELECT} WHERE l.id_laporan = ?`, id),

    daftarUnit: (unit: string) =>
      queryAll<KerusakanRow>(
        db,
        `${SELECT} WHERE s.unit_kode = ? ORDER BY l.status = 'ditangani', l.dibuat_pada DESC, l.id_laporan DESC`,
        unit,
      ),

    tandaiDitangani(id: number) {
      execute(db, "UPDATE laporan_kerusakan SET status = 'ditangani' WHERE id_laporan = ?", id);
    },
  };
}

export type KerusakanRepository = ReturnType<typeof createKerusakanRepository>;
