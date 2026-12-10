import { badRequest, conflict, forbidden, notFound } from '../../http/errors.ts';
import { bilanganBulat, bodyObjek, isJam, isTanggal, pilihan, teks, teksOpsional } from '../../lib/validasi.ts';
import { waktuLokal } from '../../lib/waktu.ts';
import type { Jam, Pengguna } from '../../types.ts';
import type { UnitRepository } from '../unit/unit.repository.ts';
import type {
  DataSarana, JenisSarana, SaranaRepository, SaranaRow, StatusKetersediaan,
} from './sarana.repository.ts';

/** Kunci ikon yang dikenali antarmuka (lihat FacilityIcon.tsx). */
export const IKON = ['monitor', 'projector', 'camera', 'palette', 'dumbbell', 'door'] as const;
const JENIS: readonly JenisSarana[] = ['elektronik', 'inventaris'];
/** Status yang boleh diatur admin; "dipinjam" dihitung otomatis dari peminjaman. */
const STATUS_ADMIN: readonly StatusKetersediaan[] = ['tersedia', 'perawatan', 'rusak', 'hilang'];

const ALASAN_TIDAK_BISA: Record<string, string> = {
  perawatan: 'Fasilitas sedang dalam perawatan dan belum bisa dipinjam.',
  rusak: 'Fasilitas dalam kondisi rusak dan belum bisa dipinjam.',
  hilang: 'Fasilitas berstatus hilang dan tidak bisa dipinjam.',
};

/** Pesan alasan sarana tidak dapat dipinjam, atau null bila boleh dipinjam. */
export const alasanTidakBisaDipinjam = (status: StatusKetersediaan): string | null =>
  ALASAN_TIDAK_BISA[status] ?? null;

export type ItemStatus = StatusKetersediaan | 'dipinjam';

export interface FacilityDto {
  id: number;
  name: string;
  unit: string;
  icon: string;
  location: string;
  status: ItemStatus;
  jenis: JenisSarana;
  kondisi: string;
  deskripsi?: string;
  merk?: string;
  spesifikasi?: string;
  jumlahStok?: number;
  estimasiKembali?: { date: string; end: string };
}

export interface JadwalDto {
  id: number;
  date: string;
  start: string;
  end: string;
  stage: 'menunggu' | 'dipinjam' | 'tutup';
  alasan?: string;
}

interface Deps {
  repo: SaranaRepository;
  unitRepo: UnitRepository;
  jam: Jam;
  timezone: string;
}

export function createSaranaService({ repo, unitRepo, jam, timezone }: Deps) {
  const sekarang = () => waktuLokal(jam.now(), timezone);

  const toDto = (
    row: SaranaRow,
    berjalan: ReturnType<SaranaRepository['peminjamanBerjalan']>,
  ): FacilityDto => {
    const aktif = berjalan.get(row.id_sarana);
    const dipinjam = row.status_ketersediaan === 'tersedia' && aktif;
    return {
      id: row.id_sarana,
      name: row.nama_sarana,
      unit: row.unit_kode,
      icon: row.ikon,
      location: row.lokasi,
      status: dipinjam ? 'dipinjam' : row.status_ketersediaan,
      jenis: row.jenis_sarana,
      kondisi: row.kondisi,
      deskripsi: row.deskripsi ?? undefined,
      merk: row.merk ?? undefined,
      spesifikasi: row.spesifikasi ?? undefined,
      jumlahStok: row.jumlah_stok ?? undefined,
      estimasiKembali: dipinjam && aktif ? { date: aktif.tanggal, end: aktif.selesai } : undefined,
    };
  };

  const ambil = (id: number): SaranaRow => {
    const row = repo.cari(id);
    if (!row) throw notFound('Fasilitas tidak ditemukan.');
    return row;
  };

  /** Admin hanya boleh mengelola sarana milik badannya sendiri. */
  const ambilMilikAdmin = (admin: Pengguna, id: number): SaranaRow => {
    const row = ambil(id);
    if (row.unit_kode !== admin.unit) throw forbidden('Sarana ini bukan milik badan Anda.');
    return row;
  };

  const unitPengelola = (admin: Pengguna): string => {
    if (!admin.unit || !unitRepo.cari(admin.unit)?.kelolaSarana) {
      throw forbidden('Badan Anda tidak mengelola sarana.');
    }
    return admin.unit;
  };

  function validasiData(body: unknown): DataSarana {
    const obj = bodyObjek(body);
    const nama = teks(obj.name);
    const lokasi = teks(obj.location);
    if (!nama) throw badRequest('Nama sarana wajib diisi.');
    if (!lokasi) throw badRequest('Lokasi wajib diisi.');
    const jenis = pilihan(obj.jenis, JENIS);
    if (!jenis) throw badRequest('Jenis sarana tidak valid.');
    const ikon = pilihan(obj.icon, IKON);
    if (!ikon) throw badRequest('Ikon tidak valid.');

    let jumlahStok: number | null = null;
    if (jenis === 'inventaris') {
      jumlahStok = obj.jumlahStok === undefined || obj.jumlahStok === '' ? 1 : bilanganBulat(obj.jumlahStok);
      if (jumlahStok === null || jumlahStok < 0) throw badRequest('Jumlah stok tidak valid.');
    }

    return {
      nama,
      jenis,
      ikon,
      lokasi,
      kondisi: teks(obj.kondisi) || 'baik',
      deskripsi: teksOpsional(obj.deskripsi),
      merk: jenis === 'elektronik' ? teksOpsional(obj.merk) : null,
      spesifikasi: jenis === 'elektronik' ? teksOpsional(obj.spesifikasi) : null,
      jumlahStok,
    };
  };

  /** Mahasiswa.lihatDetailSarana() */
  const detail = (id: number): FacilityDto =>
    toDto(ambil(id), repo.peminjamanBerjalan(sekarang().gabungan));

  /** Jadwal publik (tanpa data pribadi): peminjaman aktif + periode tutup. */
  const jadwal = (id: number): JadwalDto[] => {
    ambil(id);
    const peminjaman = repo.jadwalPeminjaman(id).map<JadwalDto>((r) => ({
      id: r.id_peminjaman,
      date: r.tanggal_pinjam,
      start: r.jam_mulai,
      end: r.jam_selesai,
      stage: r.status,
    }));
    const tutup = repo.daftarTutup(id).map<JadwalDto>((r) => ({
      id: r.id_jadwal_tutup,
      date: r.tanggal,
      start: r.jam_mulai,
      end: r.jam_selesai,
      stage: 'tutup',
      alasan: r.alasan,
    }));
    return [...peminjaman, ...tutup].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  };

  return {
    /** Mahasiswa.lihatKatalog() / cariDanFilterSarana() */
    daftar(): FacilityDto[] {
      const berjalan = repo.peminjamanBerjalan(sekarang().gabungan);
      return repo.daftar().map((row) => toDto(row, berjalan));
    },

    /** Mahasiswa.lihatDetailSarana() */
    detail,

    /** Jadwal publik (tanpa data pribadi): peminjaman aktif + periode tutup. */
    jadwal,

    tambah(admin: Pengguna, body: unknown): FacilityDto {
      const id = repo.tambah(unitPengelola(admin), validasiData(body));
      return detail(id);
    },

    ubah(admin: Pengguna, id: number, body: unknown): FacilityDto {
      ambilMilikAdmin(admin, id);
      repo.ubah(id, validasiData(body));
      return detail(id);
    },

    ubahStatus(admin: Pengguna, id: number, body: unknown): FacilityDto {
      ambilMilikAdmin(admin, id);
      const status = pilihan(bodyObjek(body).status, STATUS_ADMIN);
      if (!status) throw badRequest('Status tidak valid. "Dipinjam" ditentukan otomatis dari peminjaman.');
      repo.ubahStatus(id, status);
      return detail(id);
    },

    hapus(admin: Pengguna, id: number): void {
      ambilMilikAdmin(admin, id);
      if (repo.jumlahPeminjamanAktif(id) > 0) {
        throw conflict('Objek tidak dapat dihapus karena masih memiliki peminjaman aktif.');
      }
      repo.hapusLunak(id, jam.now().toISOString());
    },

    /** Mengatur jadwal ketersediaan: menutup sarana pada rentang waktu tertentu. */
    tambahJadwalTutup(admin: Pengguna, idSarana: number, body: unknown): JadwalDto[] {
      ambilMilikAdmin(admin, idSarana);
      const obj = bodyObjek(body);
      const alasan = teks(obj.alasan);
      if (!isTanggal(obj.date)) throw badRequest('Tanggal tidak valid.');
      if (!isJam(obj.start) || !isJam(obj.end)) throw badRequest('Jam mulai dan jam selesai wajib diisi.');
      if (obj.end <= obj.start) throw badRequest('Jam selesai harus setelah jam mulai.');
      if (!alasan) throw badRequest('Alasan penutupan wajib diisi.');
      if (repo.adaBentrok(idSarana, obj.date, obj.start, obj.end)) {
        throw conflict('Sudah ada peminjaman pada rentang waktu tersebut.');
      }
      repo.tambahTutup(idSarana, obj.date, obj.start, obj.end, alasan, admin.id, jam.now().toISOString());
      return jadwal(idSarana);
    },

    hapusJadwalTutup(admin: Pengguna, idSarana: number, idTutup: number): JadwalDto[] {
      ambilMilikAdmin(admin, idSarana);
      const tutup = repo.cariTutup(idTutup);
      if (!tutup || tutup.id_sarana !== idSarana) throw notFound('Jadwal tutup tidak ditemukan.');
      repo.hapusTutup(idTutup);
      return jadwal(idSarana);
    },
  };
}

export type SaranaService = ReturnType<typeof createSaranaService>;
