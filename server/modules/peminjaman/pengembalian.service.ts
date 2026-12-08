import { conflict } from '../../http/errors.ts';
import { inTransaction, type Db } from '../../db/database.ts';
import { bodyObjek, pilihan, teks, teksOpsional } from '../../lib/validasi.ts';
import { waktuLokal } from '../../lib/waktu.ts';
import type { Jam, Pengguna } from '../../types.ts';
import type { Notifier } from '../notifikasi/notifikasi.service.ts';
import type { SaranaRepository } from '../sarana/sarana.repository.ts';
import type { PeminjamanAkses, PeminjamanService } from './peminjaman.service.ts';
import type { PeminjamanRepository } from './peminjaman.repository.ts';
import type { KondisiSarana, PengembalianRepository } from './pengembalian.repository.ts';

const KONDISI: readonly KondisiSarana[] = ['baik', 'rusak', 'hilang'];

interface Deps {
  db: Db;
  repo: PengembalianRepository;
  peminjamanRepo: PeminjamanRepository;
  saranaRepo: SaranaRepository;
  akses: PeminjamanAkses;
  peminjaman: PeminjamanService;
  notifier: Notifier;
  jam: Jam;
  timezone: string;
}

export function createPengembalianService(d: Deps) {
  const sekarang = () => waktuLokal(d.jam.now(), d.timezone);

  return {
    /** Mahasiswa.kembalikanSarana() - mahasiswa menyatakan sarana sudah dikembalikan. */
    ajukan(mahasiswa: Pengguna, id: number, body: unknown) {
      const row = d.akses.milikMahasiswa(mahasiswa, id);
      if (row.status !== 'dipinjam') throw conflict('Hanya peminjaman yang sedang berjalan yang dapat dikembalikan.');
      if (d.repo.cari(id)) throw conflict('Pengembalian sudah diajukan dan menunggu verifikasi.');

      const obj = bodyObjek(body ?? {});
      const kondisi = pilihan(obj.kondisi, KONDISI) ?? 'baik';
      d.repo.ajukan(id, sekarang().tanggal, row.unit_kode, kondisi, teksOpsional(obj.catatan));
      d.notifier.kirimKeUnit(row.unit_kode, 'Pengembalian diajukan', `${mahasiswa.name} mengembalikan ${row.nama_sarana}.`);
      return d.peminjaman.detail(id);
    },

    /** UC8 - Memverifikasi pengembalian (periksa kondisi, lalu selesaikan peminjaman). */
    verifikasi(admin: Pengguna, id: number, body: unknown) {
      const row = d.akses.untukAdmin(admin, id);
      if (row.status !== 'dipinjam') throw conflict('Peminjaman ini tidak sedang berjalan.');

      const obj = bodyObjek(body ?? {});
      const kondisi = pilihan(obj.kondisi, KONDISI) ?? 'baik';
      const catatan = teks(obj.catatan);
      const { tanggal, gabungan } = sekarang();
      const terlambat = gabungan > `${row.tanggal_pinjam} ${row.jam_selesai}`;

      let ringkas = kondisi === 'baik'
        ? terlambat ? 'Dikembalikan terlambat' : 'Dikembalikan tepat waktu'
        : `Selesai dengan catatan: sarana ${kondisi}`;
      if (catatan) ringkas += `. ${catatan}`;

      inTransaction(d.db, () => {
        d.repo.verifikasi({
          idPeminjaman: id, tanggal, tujuan: row.unit_kode, kondisi,
          catatan: catatan || null, idAdmin: admin.id, waktu: d.jam.now().toISOString(),
        });
        d.peminjamanRepo.ubahStatus(id, 'dikembalikan', ringkas, admin.id, d.jam.now().toISOString());
        // Alternatif 1 UC8: objek rusak/hilang -> status sarana ikut berubah dan kerusakan dicatat.
        if (kondisi !== 'baik') d.saranaRepo.ubahStatus(row.id_sarana, kondisi, catatan || kondisi);
      });
      d.notifier.kirim(row.id_mahasiswa, 'Pengembalian diverifikasi', `${row.nama_sarana}: ${ringkas}.`);
      return d.peminjaman.detail(id);
    },
  };
}

export type PengembalianService = ReturnType<typeof createPengembalianService>;
