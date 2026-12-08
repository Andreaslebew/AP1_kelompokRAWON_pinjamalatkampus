import { badRequest, conflict, forbidden, notFound } from '../../http/errors.ts';
import { inTransaction, type Db } from '../../db/database.ts';
import { bilanganBulat, bodyObjek, isJam, isTanggal, teks, teksOpsional } from '../../lib/validasi.ts';
import { rentangJam, tanggalSingkat, waktuLokal } from '../../lib/waktu.ts';
import type { Jam, JenisSurat, Pengguna } from '../../types.ts';
import type { Notifier } from '../notifikasi/notifikasi.service.ts';
import type { SaranaRepository } from '../sarana/sarana.repository.ts';
import { alasanTidakBisaDipinjam } from '../sarana/sarana.service.ts';
import { toLampiranDto, type LampiranDto, type SuratRepository } from '../surat/surat.repository.ts';
import type { UnitRepository } from '../unit/unit.repository.ts';
import type { PeminjamanRepository, PeminjamanRow, StatusPeminjaman } from './peminjaman.repository.ts';
import type { KondisiSarana, PengembalianRepository } from './pengembalian.repository.ts';

const NAMA_JENIS: Record<JenisSurat, string> = { kemahasiswaan: 'Kemahasiswaan', bauk: 'BAUK' };

export interface PeminjamanDto {
  id: number;
  facilityId: number;
  requester: string;
  nim: string;
  date: string;
  start: string;
  end: string;
  purpose: string;
  stage: StatusPeminjaman;
  diajukanPada: string;
  catatan?: string;
  lampiran: LampiranDto[];
  penyerahan?: { kunciRuangan: string; atk?: string; keterangan?: string; tanggal: string };
  pengembalian?: { status: 'menunggu' | 'terverifikasi'; kondisi: KondisiSarana; catatan?: string; tanggal: string };
}

export interface PeminjamanDeps {
  db: Db;
  repo: PeminjamanRepository;
  pengembalianRepo: PengembalianRepository;
  saranaRepo: SaranaRepository;
  suratRepo: SuratRepository;
  unitRepo: UnitRepository;
  notifier: Notifier;
  jam: Jam;
  timezone: string;
}

/** Pengambilan & pemeriksaan hak akses peminjaman, dipakai bersama oleh layanan peminjaman dan pengembalian. */
export function createPeminjamanAkses(repo: PeminjamanRepository) {
  const ambil = (id: number): PeminjamanRow => {
    const row = repo.cari(id);
    if (!row) throw notFound('Peminjaman tidak ditemukan.');
    return row;
  };
  return {
    ambil,
    milikMahasiswa(mahasiswa: Pengguna, id: number): PeminjamanRow {
      const row = ambil(id);
      if (row.id_mahasiswa !== mahasiswa.id) throw forbidden('Peminjaman ini bukan milik Anda.');
      return row;
    },
    untukAdmin(admin: Pengguna, id: number): PeminjamanRow {
      const row = ambil(id);
      if (row.unit_kode !== admin.unit) throw forbidden('Pengajuan ini bukan untuk badan Anda.');
      return row;
    },
  };
}

export type PeminjamanAkses = ReturnType<typeof createPeminjamanAkses>;

export function createPeminjamanService(deps: PeminjamanDeps & { akses: PeminjamanAkses }) {
  const { db, repo, pengembalianRepo, saranaRepo, suratRepo, unitRepo, notifier, jam, timezone, akses } = deps;
  const sekarang = () => waktuLokal(jam.now(), timezone);

  const ringkasan = (r: PeminjamanRow) =>
    `${r.nama_sarana} pada ${tanggalSingkat(r.tanggal_pinjam)}, ${rentangJam(r.jam_mulai, r.jam_selesai)}`;

  function susunDaftar(rows: PeminjamanRow[]): PeminjamanDto[] {
    const ids = rows.map((r) => r.id_peminjaman);
    const lampiran = suratRepo.lampiranPeminjaman(ids);
    const penyerahan = repo.penyerahanByIds(ids);
    const pengembalian = pengembalianRepo.byIds(ids);
    return rows.map((r) => {
      const serah = penyerahan.find((p) => p.id_peminjaman === r.id_peminjaman);
      const kembali = pengembalian.find((p) => p.id_peminjaman === r.id_peminjaman);
      return {
        id: r.id_peminjaman,
        facilityId: r.id_sarana,
        requester: r.nama_mahasiswa,
        nim: r.nim,
        date: r.tanggal_pinjam,
        start: r.jam_mulai,
        end: r.jam_selesai,
        purpose: r.nama_kegiatan,
        stage: r.status,
        diajukanPada: r.tanggal_pengajuan,
        catatan: r.catatan ?? undefined,
        lampiran: lampiran.filter((l) => l.id_peminjaman === r.id_peminjaman).map(toLampiranDto),
        penyerahan: serah && {
          kunciRuangan: serah.kunci_ruangan,
          atk: serah.atk ?? undefined,
          keterangan: serah.keterangan ?? undefined,
          tanggal: serah.tanggal_penyerahan,
        },
        pengembalian: kembali && {
          status: kembali.status_verifikasi,
          kondisi: kembali.kondisi_sarana,
          catatan: kembali.catatan ?? undefined,
          tanggal: kembali.tanggal_pengembalian,
        },
      };
    });
  }

  const dto = (id: number) => susunDaftar([akses.ambil(id)])[0];

  /** Surat yang wajib ada & valid sebelum peminjaman bisa dikonfirmasi. */
  const suratBelumValid = (row: PeminjamanRow): boolean => {
    const syarat = unitRepo.syaratSurat(row.unit_kode);
    const lampiran = suratRepo.lampiranPeminjaman([row.id_peminjaman]);
    return syarat.some((jenis) => !lampiran.some((l) => l.jenis === jenis && l.status_verifikasi === 'valid'));
  };

  return {
    /** Mahasiswa menerima daftar miliknya; admin menerima pengajuan untuk badannya. */
    daftar(user: Pengguna): PeminjamanDto[] {
      if (user.role === 'mahasiswa') return susunDaftar(repo.daftar({ idMahasiswa: user.id }));
      return user.unit && unitRepo.cari(user.unit)?.kelolaSarana ? susunDaftar(repo.daftar({ unit: user.unit })) : [];
    },

    /** UC3 - Mengajukan peminjaman. */
    ajukan(mahasiswa: Pengguna, body: unknown): PeminjamanDto {
      const obj = bodyObjek(body);
      const idSarana = bilanganBulat(obj.facilityId);
      const sarana = idSarana ? saranaRepo.cari(idSarana) : undefined;
      if (!sarana) throw notFound('Fasilitas tidak ditemukan.');
      const alasan = alasanTidakBisaDipinjam(sarana.status_ketersediaan);
      if (alasan) throw badRequest(alasan);

      if (!obj.date) throw badRequest('Tanggal wajib diisi.');
      if (!isTanggal(obj.date)) throw badRequest('Tanggal tidak valid.');
      if (obj.date < sekarang().tanggal) throw badRequest('Tanggal peminjaman tidak boleh sebelum hari ini.');
      if (!obj.start || !obj.end || !isJam(obj.start) || !isJam(obj.end)) {
        throw badRequest('Jam mulai dan jam selesai wajib diisi.');
      }
      if (obj.end <= obj.start) throw badRequest('Jam selesai harus setelah jam mulai.');

      if (saranaRepo.adaBentrok(sarana.id_sarana, obj.date, obj.start, obj.end)) {
        throw conflict('Jadwal bentrok dengan peminjaman lain pada rentang waktu ini.');
      }
      const tutup = saranaRepo.tutupBentrok(sarana.id_sarana, obj.date, obj.start, obj.end);
      if (tutup) throw conflict(`Fasilitas ditutup pada rentang waktu tersebut: ${tutup.alasan}.`);

      // Lampiran wajib mengikuti syarat badan pengelola (tabel unit_syarat_surat).
      const input = obj.lampiran === undefined ? {} : bodyObjek(obj.lampiran);
      const lampiran = unitRepo.syaratSurat(sarana.unit_kode).map((jenis) => {
        const idSurat = bilanganBulat(input[jenis]);
        if (!idSurat) throw badRequest(`Surat persetujuan ${NAMA_JENIS[jenis]} wajib dilampirkan.`);
        const surat = suratRepo.cariSurat(idSurat);
        if (!surat || surat.jenis !== jenis || surat.id_mahasiswa !== mahasiswa.id) {
          throw badRequest('Surat tidak ditemukan atau bukan milik Anda.');
        }
        return idSurat;
      });

      const id = inTransaction(db, () => {
        const baru = repo.simpan({
          idMahasiswa: mahasiswa.id,
          idSarana: sarana.id_sarana,
          namaKegiatan: teks(obj.purpose) || '-',
          tanggal: obj.date as string,
          mulai: obj.start as string,
          selesai: obj.end as string,
          waktuPengajuan: jam.now().toISOString(),
        });
        for (const idSurat of lampiran) suratRepo.simpanLampiran(idSurat, { idPeminjaman: baru });
        return baru;
      });
      notifier.kirimKeUnit(sarana.unit_kode, 'Pengajuan peminjaman baru', `${mahasiswa.name} mengajukan ${sarana.nama_sarana}.`);
      return dto(id);
    },

    /** Use case "Membatalkan pengajuan". */
    batalkan(mahasiswa: Pengguna, id: number): PeminjamanDto {
      const row = akses.milikMahasiswa(mahasiswa, id);
      if (row.status !== 'menunggu') throw conflict('Hanya pengajuan yang masih menunggu yang dapat dibatalkan.');
      repo.ubahStatus(id, 'dibatalkan', null, null, jam.now().toISOString());
      return dto(id);
    },

    /** UC7 - Mengonfirmasi peminjaman. */
    setujui(admin: Pengguna, id: number): PeminjamanDto {
      const row = akses.untukAdmin(admin, id);
      if (row.status !== 'menunggu') throw conflict('Pengajuan ini sudah diputuskan.');
      const sarana = saranaRepo.cari(row.id_sarana);
      const alasan = sarana && alasanTidakBisaDipinjam(sarana.status_ketersediaan);
      if (alasan) throw badRequest(alasan);
      if (suratBelumValid(row)) throw badRequest('Peminjaman tidak dapat dikonfirmasi sebelum surat valid.');
      if (
        saranaRepo.adaBentrok(row.id_sarana, row.tanggal_pinjam, row.jam_mulai, row.jam_selesai, id) ||
        saranaRepo.tutupBentrok(row.id_sarana, row.tanggal_pinjam, row.jam_mulai, row.jam_selesai)
      ) {
        throw conflict('Jadwal bentrok, konfirmasi tidak diproses.');
      }

      repo.ubahStatus(id, 'dipinjam', null, admin.id, jam.now().toISOString());
      notifier.kirim(row.id_mahasiswa, 'Pengajuan disetujui', `${ringkasan(row)}.`);
      return dto(id);
    },

    /** Use case "Menolak peminjaman". */
    tolak(admin: Pengguna, id: number, body: unknown): PeminjamanDto {
      const row = akses.untukAdmin(admin, id);
      if (row.status !== 'menunggu') throw conflict('Pengajuan ini sudah diputuskan.');
      const alasan = teks(bodyObjek(body).alasan);
      if (!alasan) throw badRequest('Alasan penolakan wajib diisi.');

      repo.ubahStatus(id, 'ditolak', alasan, admin.id, jam.now().toISOString());
      notifier.kirim(row.id_mahasiswa, 'Pengajuan ditolak', `${ringkasan(row)}. Alasan: ${alasan}`);
      return dto(id);
    },

    /** Admin_BAA.berikanKunciDanATK() - hanya untuk badan yang menyerahkan kunci (unit.perlu_penyerahan). */
    serahkanKunci(admin: Pengguna, id: number, body: unknown): PeminjamanDto {
      const row = akses.untukAdmin(admin, id);
      if (!unitRepo.cari(row.unit_kode)?.perluPenyerahan) {
        throw badRequest('Badan ini tidak menyerahkan kunci ruangan dan ATK.');
      }
      if (row.status !== 'dipinjam') throw conflict('Kunci hanya dapat diserahkan untuk peminjaman yang dikonfirmasi.');
      if (dto(id).penyerahan) throw conflict('Kunci dan ATK sudah diserahkan.');

      const obj = bodyObjek(body);
      const kunci = teks(obj.kunciRuangan);
      if (!kunci) throw badRequest('Kunci ruangan wajib diisi.');
      repo.simpanPenyerahan({
        idPeminjaman: id,
        tanggal: sekarang().tanggal,
        kunci,
        atk: teksOpsional(obj.atk),
        keterangan: teksOpsional(obj.keterangan),
        idAdmin: admin.id,
      });
      notifier.kirim(row.id_mahasiswa, 'Kunci & ATK diserahkan', `${row.nama_sarana}: kunci ${kunci}.`);
      return dto(id);
    },

    /** Mengirim pengingat pengembalian kepada mahasiswa. */
    ingatkan(admin: Pengguna, id: number): void {
      const row = akses.untukAdmin(admin, id);
      if (row.status !== 'dipinjam') throw conflict('Pengingat hanya untuk peminjaman yang sedang berjalan.');
      notifier.kirim(
        row.id_mahasiswa,
        'Pengingat pengembalian',
        `Mohon kembalikan ${row.nama_sarana} (batas ${tanggalSingkat(row.tanggal_pinjam)}, ${row.jam_selesai.replace(':', '.')}).`,
      );
    },

    detail: dto,
  };
}

export type PeminjamanService = ReturnType<typeof createPeminjamanService>;
