import { randomInt } from 'node:crypto';
import { badRequest, conflict, forbidden, notFound } from '../../http/errors.ts';
import { FileResponse } from '../../http/router.ts';
import { inTransaction, type Db } from '../../db/database.ts';
import { FORMAT_DOKUMEN, mimeDari, type BerkasStore } from '../../lib/berkas.ts';
import { bilanganBulat, bodyObjek, isTanggal, pilihan, teks } from '../../lib/validasi.ts';
import { bulanRomawi, waktuLokal } from '../../lib/waktu.ts';
import type { Jam, JenisSurat, Pengguna } from '../../types.ts';
import type { Notifier } from '../notifikasi/notifikasi.service.ts';
import type { SaranaRepository } from '../sarana/sarana.repository.ts';
import type { UnitRepository } from '../unit/unit.repository.ts';
import { susunSuratPdf } from './surat.dokumen.ts';
import {
  toLampiranDto, type LampiranDto, type PermohonanRow, type StatusPermohonan, type SuratRepository, type SuratRow,
} from './surat.repository.ts';

const JENIS: readonly JenisSurat[] = ['kemahasiswaan', 'bauk'];
const NAMA_JENIS: Record<JenisSurat, string> = { kemahasiswaan: 'Kemahasiswaan', bauk: 'BAUK' };
const ALFABET_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa karakter yang mudah tertukar (I, O, 0, 1)

export interface SuratDto {
  id: number;
  jenis: JenisSurat;
  nomorSurat: string;
  /** Hanya dikirim ke pemilik surat; admin harus memasukkannya sendiri saat verifikasi. */
  kodeVerifikasi?: string;
  tanggalTerbit: string;
  fileSurat: string;
  namaKegiatan: string;
}

export interface PermohonanDto {
  id: number;
  jenis: JenisSurat;
  requester: string;
  nim: string;
  namaKegiatan: string;
  tanggalKegiatan: string;
  deskripsi: string;
  facilityId?: number;
  facilityName?: string;
  berkasNama?: string;
  status: StatusPermohonan;
  catatan?: string;
  diajukanPada: string;
  lampiran: LampiranDto[];
  surat?: SuratDto;
}

interface Deps {
  db: Db;
  repo: SuratRepository;
  saranaRepo: SaranaRepository;
  unitRepo: UnitRepository;
  notifier: Notifier;
  berkas: BerkasStore;
  jam: Jam;
  timezone: string;
}

export function createSuratService({ db, repo, saranaRepo, unitRepo, notifier, berkas, jam, timezone }: Deps) {
  const hariIni = () => waktuLokal(jam.now(), timezone).tanggal;

  const suratDto = (s: SuratRow, tampilkanKode: boolean): SuratDto => ({
    id: s.id_surat,
    jenis: s.jenis,
    nomorSurat: s.nomor_surat,
    kodeVerifikasi: tampilkanKode ? s.kode_verifikasi : undefined,
    tanggalTerbit: s.tanggal_terbit,
    fileSurat: s.file_surat,
    namaKegiatan: s.nama_kegiatan,
  });

  const unitPenerbit = (jenis: JenisSurat) => unitRepo.daftar().find((u) => u.jenisSuratTerbit === jenis);

  /** Admin yang berhak memutuskan permohonan berjenis tertentu. */
  const pastikanPenerbit = (admin: Pengguna, jenis: JenisSurat) => {
    if (unitPenerbit(jenis)?.code !== admin.unit) {
      throw forbidden(`Hanya Admin ${NAMA_JENIS[jenis]} yang dapat memutuskan permohonan ini.`);
    }
  };

  function susunDaftar(rows: PermohonanRow[], tampilkanKode: boolean): PermohonanDto[] {
    const ids = rows.map((r) => r.id_permohonan);
    const lampiran = repo.lampiranPermohonan(ids);
    const surat = repo.suratByPermohonan(ids);
    return rows.map((r) => {
      const s = surat.find((x) => x.id_permohonan === r.id_permohonan);
      return {
        id: r.id_permohonan,
        jenis: r.jenis,
        requester: r.nama_mahasiswa,
        nim: r.nim,
        namaKegiatan: r.nama_kegiatan,
        tanggalKegiatan: r.tanggal_kegiatan,
        deskripsi: r.deskripsi,
        facilityId: r.id_sarana ?? undefined,
        facilityName: r.nama_sarana ?? undefined,
        berkasNama: r.berkas_nama ?? undefined,
        status: r.status,
        catatan: r.catatan ?? undefined,
        diajukanPada: r.tanggal_pengajuan,
        lampiran: lampiran.filter((l) => l.id_permohonan === r.id_permohonan).map(toLampiranDto),
        surat: s ? suratDto(s, tampilkanKode) : undefined,
      };
    });
  }

  const ambilPermohonan = (id: number): PermohonanRow => {
    const p = repo.cariPermohonan(id);
    if (!p) throw notFound('Permohonan tidak ditemukan.');
    return p;
  };

  /** Surat milik mahasiswa dengan jenis tertentu; error bila tidak ditemukan. */
  const ambilSuratMilik = (idSurat: number, mahasiswa: Pengguna, jenis: JenisSurat): SuratRow => {
    const s = repo.cariSurat(idSurat);
    if (!s || s.jenis !== jenis || s.id_mahasiswa !== mahasiswa.id) {
      throw badRequest('Surat tidak ditemukan atau bukan milik Anda.');
    }
    return s;
  };

  function buatKodeUnik(): string {
    for (;;) {
      const kode = Array.from({ length: 8 }, () => ALFABET_KODE[randomInt(ALFABET_KODE.length)]).join('');
      if (!repo.kodeSudahAda(kode)) return kode;
    }
  }

  function dataKegiatan(obj: Record<string, unknown>) {
    const namaKegiatan = teks(obj.namaKegiatan);
    const deskripsi = teks(obj.deskripsi);
    if (!namaKegiatan || !deskripsi || !obj.tanggalKegiatan) throw badRequest('Data wajib belum lengkap.');
    if (!isTanggal(obj.tanggalKegiatan)) throw badRequest('Tanggal kegiatan tidak valid.');
    return { namaKegiatan, deskripsi, tanggalKegiatan: obj.tanggalKegiatan };
  }

  return {
    /** UC1 - Mengajukan permohonan kegiatan (surat Kemahasiswaan). */
    ajukanKegiatan(mahasiswa: Pengguna, body: unknown): PermohonanDto {
      const obj = bodyObjek(body);
      const data = dataKegiatan(obj);
      const file = berkas.simpan(obj.berkas, FORMAT_DOKUMEN);

      const id = repo.simpanPermohonan({
        jenis: 'kemahasiswaan',
        idMahasiswa: mahasiswa.id,
        ...data,
        idSarana: null,
        berkasNama: file?.nama ?? null,
        berkasPath: file?.path ?? null,
        waktu: jam.now().toISOString(),
      });
      const unit = unitPenerbit('kemahasiswaan');
      if (unit) notifier.kirimKeUnit(unit.code, 'Permohonan kegiatan baru', `${mahasiswa.name} mengajukan "${data.namaKegiatan}".`);
      return susunDaftar([ambilPermohonan(id)], true)[0];
    },

    /** UC4 - Mengajukan permohonan surat BAUK (syarat meminjam sarana BAA). */
    ajukanSuratBauk(mahasiswa: Pengguna, body: unknown): PermohonanDto {
      const obj = bodyObjek(body);
      const data = dataKegiatan(obj);
      const idSarana = bilanganBulat(obj.facilityId);
      const sarana = idSarana ? saranaRepo.cari(idSarana) : undefined;
      if (!sarana) throw badRequest('Pilih sarana yang akan dipinjam.');
      if (!unitRepo.syaratSurat(sarana.unit_kode).includes('bauk')) {
        throw badRequest('Sarana ini tidak memerlukan surat BAUK.');
      }
      const idSurat = bilanganBulat(obj.suratKemahasiswaanId);
      if (!idSurat) throw badRequest('Surat Kemahasiswaan wajib dilampirkan.');
      ambilSuratMilik(idSurat, mahasiswa, 'kemahasiswaan');

      const id = inTransaction(db, () => {
        const baru = repo.simpanPermohonan({
          jenis: 'bauk',
          idMahasiswa: mahasiswa.id,
          ...data,
          idSarana: sarana.id_sarana,
          berkasNama: null,
          berkasPath: null,
          waktu: jam.now().toISOString(),
        });
        repo.simpanLampiran(idSurat, { idPermohonan: baru });
        return baru;
      });
      const unit = unitPenerbit('bauk');
      if (unit) notifier.kirimKeUnit(unit.code, 'Permohonan surat BAUK baru', `${mahasiswa.name} meminta surat untuk ${sarana.nama_sarana}.`);
      return susunDaftar([ambilPermohonan(id)], true)[0];
    },

    /** Mahasiswa melihat permohonannya; admin melihat permohonan jenis yang diterbitkan badannya. */
    daftarPermohonan(user: Pengguna): PermohonanDto[] {
      if (user.role === 'mahasiswa') return susunDaftar(repo.daftarPermohonan({ idMahasiswa: user.id }), true);
      const jenis = user.unit ? unitRepo.cari(user.unit)?.jenisSuratTerbit : null;
      return jenis ? susunDaftar(repo.daftarPermohonan({ jenis }), false) : [];
    },

    /** UC2 / UC6 - menyetujui permohonan dan menerbitkan surat. */
    setujui(admin: Pengguna, id: number): PermohonanDto {
      const p = ambilPermohonan(id);
      pastikanPenerbit(admin, p.jenis);
      if (p.status !== 'menunggu') throw conflict('Permohonan ini sudah diputuskan.');
      if (p.jenis === 'bauk') {
        const kemahasiswaan = repo.lampiranPermohonan([id]).find((l) => l.jenis === 'kemahasiswaan');
        if (kemahasiswaan?.status_verifikasi !== 'valid') {
          throw badRequest('Surat tidak dapat diterbitkan sebelum surat Kemahasiswaan valid.');
        }
      }

      const sekarang = jam.now();
      const tanggal = hariIni();
      const nomor = inTransaction(db, () => {
        const urut = String(repo.jumlahSuratTahun(p.jenis, tanggal.slice(0, 4)) + 1).padStart(4, '0');
        const nomorBaru = `${urut}/${admin.unit}/${bulanRomawi(tanggal)}/${tanggal.slice(0, 4)}`;
        repo.simpanSurat({
          jenis: p.jenis,
          idPermohonan: id,
          nomor: nomorBaru,
          kode: buatKodeUnik(),
          tanggal,
          file: `surat-${p.jenis}-${nomorBaru.replaceAll('/', '-')}.pdf`,
          idPenerbit: admin.id,
        });
        repo.putuskanPermohonan(id, 'disetujui', null, admin.id, sekarang.toISOString());
        return nomorBaru;
      });
      notifier.kirim(
        p.id_mahasiswa,
        'Permohonan disetujui',
        `Surat ${NAMA_JENIS[p.jenis]} nomor ${nomor} untuk "${p.nama_kegiatan}" sudah terbit dan dapat diunduh.`,
      );
      return susunDaftar([ambilPermohonan(id)], false)[0];
    },

    tolak(admin: Pengguna, id: number, body: unknown): PermohonanDto {
      const p = ambilPermohonan(id);
      pastikanPenerbit(admin, p.jenis);
      if (p.status !== 'menunggu') throw conflict('Permohonan ini sudah diputuskan.');
      const alasan = teks(bodyObjek(body).alasan);
      if (!alasan) throw badRequest('Alasan penolakan wajib diisi.');

      repo.putuskanPermohonan(id, 'ditolak', alasan, admin.id, jam.now().toISOString());
      notifier.kirim(p.id_mahasiswa, 'Permohonan ditolak', `"${p.nama_kegiatan}" ditolak: ${alasan}`);
      return susunDaftar([ambilPermohonan(id)], false)[0];
    },

    /** Daftar surat terbit milik mahasiswa (untuk dipilih sebagai lampiran). */
    daftarSurat(mahasiswa: Pengguna, jenisQuery: string | null): SuratDto[] {
      const jenis = jenisQuery ? pilihan(jenisQuery, JENIS) : null;
      if (jenisQuery && !jenis) throw badRequest('Jenis surat tidak valid.');
      return repo.daftarSuratMahasiswa(mahasiswa.id, jenis ?? undefined).map((s) => suratDto(s, true));
    },

    /** Mahasiswa.unduhSuratPersetujuan() / Surat_Persetujuan.unduh() */
    unduhSurat(user: Pengguna, id: number): FileResponse {
      const surat = repo.cariSurat(id);
      if (!surat) throw notFound('Surat tidak ditemukan.');
      if (user.role === 'mahasiswa' && surat.id_mahasiswa !== user.id) throw forbidden();
      const namaUnit = unitRepo.cari(surat.unit_penerbit)?.name ?? surat.unit_penerbit;
      return new FileResponse(susunSuratPdf(surat, namaUnit), 'application/pdf', surat.file_surat);
    },

    unduhBerkas(user: Pengguna, id: number): FileResponse {
      const p = ambilPermohonan(id);
      if (!p.berkas_path || !p.berkas_nama) throw notFound('Permohonan ini tidak memiliki berkas.');
      const pemilik = user.role === 'mahasiswa' && p.id_mahasiswa === user.id;
      const penerbit = user.role === 'admin' && unitPenerbit(p.jenis)?.code === user.unit;
      if (!pemilik && !penerbit) throw forbidden();
      return new FileResponse(berkas.baca(p.berkas_path), mimeDari(p.berkas_nama), p.berkas_nama);
    },

    /** UC5 - memverifikasi surat yang dilampirkan dengan nomor surat + kode verifikasi. */
    verifikasiLampiran(admin: Pengguna, id: number, body: unknown): LampiranDto {
      const lampiran = repo.cariLampiran(id);
      if (!lampiran) throw notFound('Lampiran tidak ditemukan.');

      const unitBerwenang = lampiran.id_peminjaman
        ? repo.unitPeminjamanLampiran(lampiran.id_peminjaman)
        : unitPenerbit(repo.jenisPermohonan(lampiran.id_permohonan ?? 0) ?? 'bauk')?.code;
      if (unitBerwenang !== admin.unit) throw forbidden('Lampiran ini bukan untuk badan Anda.');

      const obj = bodyObjek(body);
      const kode = teks(obj.kode).toUpperCase();
      if (!kode) throw badRequest('Kode verifikasi wajib diisi.');

      const surat = repo.cariSurat(lampiran.id_surat);
      const valid = surat?.kode_verifikasi === kode;
      const catatan = valid ? null : teks(obj.catatan) || 'Kode verifikasi tidak sesuai dengan surat yang diterbitkan.';
      repo.setVerifikasi(id, valid ? 'valid' : 'tidak_valid', catatan, admin.id, jam.now().toISOString());

      const pemilik = repo.pemilikLampiran(id);
      if (!valid && pemilik) {
        notifier.kirim(pemilik, 'Surat tidak valid', `Surat ${lampiran.nomor_surat} dinyatakan tidak valid. ${catatan}`);
      }
      return toLampiranDto(repo.cariLampiran(id) as NonNullable<typeof lampiran>);
    },

  };
}

export type SuratService = ReturnType<typeof createSuratService>;
