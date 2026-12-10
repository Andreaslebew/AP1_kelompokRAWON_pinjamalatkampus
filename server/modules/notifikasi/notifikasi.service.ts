import type { Jam } from '../../types.ts';
import type { NotifikasiRepository, NotifikasiRow } from './notifikasi.repository.ts';

export interface NotifikasiDto {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

const toDto = (r: NotifikasiRow): NotifikasiDto => ({
  id: r.id_notifikasi,
  title: r.judul,
  body: r.isi,
  createdAt: r.dibuat_pada,
  read: r.sudah_dibaca === 1,
});

/**
 * Pengirim notifikasi dalam aplikasi. Modul lain cukup memanggil `kirim`/`kirimKeUnit`;
 * bila nanti ingin menambah pengiriman email, cukup tambahkan di sini.
 */
export function createNotifier(repo: NotifikasiRepository, jam: Jam) {
  const kirim = (idUser: number, judul: string, isi: string) =>
    repo.simpan(idUser, judul, isi, jam.now().toISOString());

  return {
    kirim,
    kirimKeUnit(unitKode: string, judul: string, isi: string) {
      for (const id of repo.idAdminUnit(unitKode)) kirim(id, judul, isi);
    },
  };
}

export type Notifier = ReturnType<typeof createNotifier>;

export function createNotifikasiService(repo: NotifikasiRepository) {
  return {
    daftar: (idUser: number) => repo.daftar(idUser).map(toDto),
    bacaSemua: (idUser: number) => repo.tandaiSemuaDibaca(idUser),
  };
}

export type NotifikasiService = ReturnType<typeof createNotifikasiService>;
