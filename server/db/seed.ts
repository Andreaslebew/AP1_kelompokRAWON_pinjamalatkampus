import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from '../config.ts';
import { execute, inTransaction, openDatabase, queryOne, type Db, type Param } from './database.ts';
import { hashPassword } from '../lib/password.ts';
import { bulanRomawi, tambahHari, waktuLokal } from '../lib/waktu.ts';
import { jamSistem, type Jam } from '../types.ts';

/** Password akun demo. Default '123' mengikuti prototipe; ganti lewat SEED_PASSWORD. */
export const PASSWORD_DEMO = process.env.SEED_PASSWORD ?? '123';
/** Kode verifikasi tetap untuk surat demo, agar mudah dicoba saat verifikasi. */
export const KODE_DEMO = 'KM7QD4XB';

const insert = (db: Db, tabel: string, data: Record<string, Param>): number => {
  const kolom = Object.keys(data);
  return execute(
    db,
    `INSERT INTO ${tabel} (${kolom.join(', ')}) VALUES (${kolom.map(() => '?').join(', ')})`,
    ...Object.values(data),
  ).id;
};

/**
 * Mengisi data awal: unit, syarat surat, akun, katalog sarana (urutan id tetap: 1-14),
 * dan contoh permohonan, surat, peminjaman, serta notifikasi.
 * Tanggal dihitung relatif terhadap hari ini. Tidak melakukan apa pun bila sudah ada pengguna.
 */
export function seedDatabase(db: Db, jam: Jam = jamSistem, timezone = config.timezone): boolean {
  if (queryOne(db, 'SELECT 1 FROM pengguna LIMIT 1')) return false;

  const hari = waktuLokal(jam.now(), timezone).tanggal;
  const D = (n: number) => tambahHari(hari, n);
  const ts = (tanggal: string, jamLokal: string) => new Date(`${tanggal}T${jamLokal}:00+07:00`).toISOString();

  inTransaction(db, () => {
    // ---------- Unit & syarat surat ----------
    const unit = (kode: string, nama: string, kelola: number, terbit: string | null, serah: number) =>
      insert(db, 'unit', { kode, nama, kelola_sarana: kelola, jenis_surat_terbit: terbit, perlu_penyerahan: serah });
    unit('BAA', 'Biro Administrasi Akademik', 1, null, 1);
    unit('BAUK', 'Biro Administrasi Umum & Kepegawaian', 1, 'bauk', 0);
    unit('KTI', 'Komputasi dan Teknologi Informasi', 1, null, 0);
    unit('KEMAHASISWAAN', 'Kemahasiswaan', 0, 'kemahasiswaan', 0);
    for (const [u, jenis] of [['BAA', 'kemahasiswaan'], ['BAA', 'bauk'], ['BAUK', 'kemahasiswaan']]) {
      insert(db, 'unit_syarat_surat', { unit_kode: u, jenis_surat: jenis });
    }

    // ---------- Akun ----------
    const hash = hashPassword(PASSWORD_DEMO);
    const akun = (nama: string, email: string, peran: 'mahasiswa' | 'admin', extra: Record<string, Param>) =>
      insert(db, 'pengguna', { nama, email, password_hash: hash, peran, ...extra });
    const andrean = akun('Andrean Satria Bagaskara', '251111012@mhs.ubhinus.ac.id', 'mahasiswa', { nim: '251-111-012', program_studi: 'Teknik Informatika', no_hp: '081234567001' });
    const jovan = akun("Jovan Ni'am Fairuz Zaky", 'jovan@mhs.ubhinus.ac.id', 'mahasiswa', { nim: '251-111-015', program_studi: 'Teknik Informatika', no_hp: '081234567002' });
    const adminKmhs = akun('Rina Wulandari', 'kemahasiswaan@ubhinus.ac.id', 'admin', { unit_kerja: 'KEMAHASISWAAN' });
    const adminBauk = akun('Hadi Santoso', 'bauk@ubhinus.ac.id', 'admin', { unit_kerja: 'BAUK' });
    akun('Maya Kusuma', 'baa@ubhinus.ac.id', 'admin', { unit_kerja: 'BAA' });
    const adminKti = akun('Devan Aldo Vobiscum', 'devan@ubhinus.ac.id', 'admin', { unit_kerja: 'KTI' });

    // ---------- Katalog sarana (urutan insert menentukan id 1-14) ----------
    const sarana = (
      unitKode: string, nama: string, jenis: 'elektronik' | 'inventaris', ikon: string, lokasi: string,
      extra: Record<string, Param> = {},
    ) => insert(db, 'sarana', { unit_kode: unitKode, nama_sarana: nama, jenis_sarana: jenis, ikon, lokasi, ...extra });
    sarana('BAA', 'A 1.1', 'inventaris', 'door', 'Gedung A, Lantai 1', { jumlah_stok: 1, status_ketersediaan: 'perawatan', kondisi: 'AC sedang diperbaiki' });
    sarana('BAA', 'A 1.2', 'inventaris', 'door', 'Gedung A, Lantai 1', { jumlah_stok: 1 });
    sarana('BAA', 'A 1.3', 'inventaris', 'door', 'Gedung A, Lantai 1', { jumlah_stok: 1, status_ketersediaan: 'perawatan' });
    sarana('BAA', 'A 1.4', 'inventaris', 'door', 'Gedung A, Lantai 1', { jumlah_stok: 1 });
    sarana('BAA', 'A 1.5', 'inventaris', 'door', 'Gedung A, Lantai 1', { jumlah_stok: 1 });
    sarana('BAUK', 'Sport Hall', 'inventaris', 'dumbbell', 'Gedung A, Lantai 3', { jumlah_stok: 1 });
    sarana('BAA', 'Ruang Seminar', 'inventaris', 'door', 'Gedung A', { jumlah_stok: 1 });
    sarana('BAUK', 'AULA E', 'inventaris', 'door', 'Gedung E', { jumlah_stok: 1 });
    sarana('BAA', 'Creative Zone', 'inventaris', 'palette', 'Gedung B, Lantai 2', { jumlah_stok: 1 });
    sarana('BAA', 'Perpustakaan', 'inventaris', 'door', 'Gedung A', { jumlah_stok: 1 });
    sarana('BAUK', 'Meja Panjang', 'inventaris', 'door', 'Belum ditentukan', { jumlah_stok: 5 });
    sarana('BAUK', 'Kursi', 'inventaris', 'door', 'Belum ditentukan', { jumlah_stok: 50 });
    sarana('KTI', 'Proyektor', 'elektronik', 'projector', 'Belum ditentukan');
    sarana('KTI', 'Sound System', 'elektronik', 'monitor', 'Belum ditentukan');

    // ---------- Permohonan & surat contoh ----------
    const pKmhs = insert(db, 'permohonan_surat', {
      jenis: 'kemahasiswaan', id_mahasiswa: andrean, nama_kegiatan: 'Turnamen Futsal Antar Angkatan',
      tanggal_kegiatan: D(-14), deskripsi: 'Turnamen futsal tahunan antar angkatan.', status: 'disetujui',
      id_admin: adminKmhs, tanggal_pengajuan: ts(D(-20), '09:00'), tanggal_persetujuan: ts(D(-19), '13:00'),
    });
    const nomorKmhs = `0001/KEMAHASISWAAN/${bulanRomawi(D(-19))}/${D(-19).slice(0, 4)}`;
    const sKmhs = insert(db, 'surat_persetujuan', {
      jenis: 'kemahasiswaan', id_permohonan: pKmhs, nomor_surat: nomorKmhs, kode_verifikasi: KODE_DEMO,
      tanggal_terbit: D(-19), file_surat: `surat-kemahasiswaan-${nomorKmhs.replaceAll('/', '-')}.pdf`, id_penerbit: adminKmhs,
    });
    insert(db, 'permohonan_surat', {
      jenis: 'kemahasiswaan', id_mahasiswa: jovan, nama_kegiatan: 'Seminar Nasional Teknologi',
      tanggal_kegiatan: D(20), deskripsi: 'Seminar nasional dengan pembicara dari industri.',
      status: 'menunggu', tanggal_pengajuan: ts(D(-1), '09:00'),
    });

    // ---------- Peminjaman contoh ----------
    const peminjaman = (
      mhs: number, idSarana: number, kegiatan: string, tanggal: string, mulai: string, selesai: string,
      status: string, diajukan: string, catatan: string | null = null, admin: number | null = null,
    ) => insert(db, 'peminjaman', {
      id_mahasiswa: mhs, id_sarana: idSarana, nama_kegiatan: kegiatan, tanggal_pengajuan: ts(diajukan, '08:10'),
      tanggal_pinjam: tanggal, jam_mulai: mulai, jam_selesai: selesai, status, catatan,
      id_admin: status === 'menunggu' ? null : admin,
      tanggal_keputusan: status === 'menunggu' ? null : ts(diajukan, '09:00'),
    });
    peminjaman(jovan, 14, 'Praktikum Pemrograman', D(1), '13:00', '15:00', 'menunggu', hari);
    peminjaman(andrean, 13, 'Presentasi kelompok', hari, '09:00', '16:00', 'dipinjam', D(-1), null, adminKti);
    const pKursi = peminjaman(andrean, 12, 'Workshop Desain', D(-2), '08:00', '10:00', 'dikembalikan', D(-3), 'Dikembalikan tepat waktu', adminBauk);
    insert(db, 'lampiran_surat', {
      id_surat: sKmhs, id_peminjaman: pKursi, status_verifikasi: 'valid', id_verifikator: adminBauk,
      tanggal_verifikasi: ts(D(-3), '08:00'),
    });
    insert(db, 'pengembalian', {
      id_peminjaman: pKursi, tanggal_pengembalian: D(-2), tujuan_pengembalian: 'BAUK', kondisi_sarana: 'baik',
      status_verifikasi: 'terverifikasi', id_admin: adminBauk, tanggal_verifikasi: ts(D(-2), '17:00'),
    });

    // ---------- Notifikasi ----------
    const notif = (idUser: number, judul: string, isi: string, waktu: string) =>
      insert(db, 'notifikasi', { id_user: idUser, judul, isi, dibuat_pada: waktu, sudah_dibaca: 0 });
    notif(andrean, 'Pengajuan disetujui', 'Proyektor hari ini, 09.00–16.00.', ts(D(-1), '09:30'));
    notif(adminKti, 'Pengajuan peminjaman baru', "Jovan Ni'am Fairuz Zaky mengajukan Sound System.", ts(hari, '07:00'));
  });
  return true;
}

// Dijalankan langsung: `npm run db:seed` (tambahkan --reset untuk mengulang dari awal).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reset')) {
    for (const f of [config.dbPath, `${config.dbPath}-wal`, `${config.dbPath}-shm`]) {
      if (existsSync(f)) rmSync(f);
    }
  }
  const db = openDatabase(config.dbPath);
  console.log(seedDatabase(db)
    ? `Data awal dibuat di ${config.dbPath}. Password akun demo: ${PASSWORD_DEMO}`
    : 'Database sudah berisi data. Gunakan "npm run db:reset" untuk mengulang dari awal.');
}
