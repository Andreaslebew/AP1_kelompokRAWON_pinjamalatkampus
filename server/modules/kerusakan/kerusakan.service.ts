import { badRequest, conflict, forbidden, notFound } from '../../http/errors.ts';
import { FileResponse } from '../../http/router.ts';
import { FORMAT_GAMBAR, mimeDari, type BerkasStore } from '../../lib/berkas.ts';
import { bodyObjek, teks } from '../../lib/validasi.ts';
import type { Jam, Pengguna } from '../../types.ts';
import type { Notifier } from '../notifikasi/notifikasi.service.ts';
import type { PeminjamanAkses } from '../peminjaman/peminjaman.service.ts';
import type { KerusakanRepository, KerusakanRow } from './kerusakan.repository.ts';

export interface KerusakanDto {
  id: number;
  facilityId: number;
  facilityName: string;
  unit: string;
  requester: string;
  nim: string;
  deskripsi: string;
  fotoNama?: string;
  status: 'baru' | 'ditangani';
  dibuatPada: string;
}

const toDto = (r: KerusakanRow): KerusakanDto => ({
  id: r.id_laporan,
  facilityId: r.id_sarana,
  facilityName: r.nama_sarana,
  unit: r.unit_kode,
  requester: r.nama_mahasiswa,
  nim: r.nim,
  deskripsi: r.deskripsi,
  fotoNama: r.foto_nama ?? undefined,
  status: r.status,
  dibuatPada: r.dibuat_pada,
});

interface Deps {
  repo: KerusakanRepository;
  akses: PeminjamanAkses;
  notifier: Notifier;
  berkas: BerkasStore;
  jam: Jam;
}

export function createKerusakanService({ repo, akses, notifier, berkas, jam }: Deps) {
  const ambil = (id: number): KerusakanRow => {
    const row = repo.cari(id);
    if (!row) throw notFound('Laporan tidak ditemukan.');
    return row;
  };

  return {
    /** UC10 - Melaporkan kerusakan sarana. */
    lapor(mahasiswa: Pengguna, idPeminjaman: number, body: unknown): KerusakanDto {
      const peminjaman = akses.milikMahasiswa(mahasiswa, idPeminjaman);
      if (peminjaman.status !== 'dipinjam' && peminjaman.status !== 'dikembalikan') {
        throw conflict('Laporan hanya untuk peminjaman yang dikonfirmasi atau sudah selesai.');
      }
      const obj = bodyObjek(body);
      const deskripsi = teks(obj.deskripsi);
      if (!deskripsi) throw badRequest('Deskripsi kerusakan wajib diisi.');
      const foto = berkas.simpan(obj.foto, FORMAT_GAMBAR);

      const id = repo.simpan({
        idPeminjaman,
        idSarana: peminjaman.id_sarana,
        idMahasiswa: mahasiswa.id,
        deskripsi,
        fotoNama: foto?.nama ?? null,
        fotoPath: foto?.path ?? null,
        waktu: jam.now().toISOString(),
      });
      notifier.kirimKeUnit(peminjaman.unit_kode, 'Laporan kerusakan', `${peminjaman.nama_sarana}: ${deskripsi}`);
      return toDto(ambil(id));
    },

    daftar: (admin: Pengguna): KerusakanDto[] => (admin.unit ? repo.daftarUnit(admin.unit).map(toDto) : []),

    tangani(admin: Pengguna, id: number): KerusakanDto {
      if (ambil(id).unit_kode !== admin.unit) throw forbidden('Laporan ini bukan untuk badan Anda.');
      repo.tandaiDitangani(id);
      return toDto(ambil(id));
    },

    foto(admin: Pengguna, id: number): FileResponse {
      const row = ambil(id);
      if (row.unit_kode !== admin.unit) throw forbidden();
      if (!row.foto_path || !row.foto_nama) throw notFound('Laporan ini tidak memiliki foto.');
      return new FileResponse(berkas.baca(row.foto_path), mimeDari(row.foto_nama), row.foto_nama);
    },
  };
}

export type KerusakanService = ReturnType<typeof createKerusakanService>;
