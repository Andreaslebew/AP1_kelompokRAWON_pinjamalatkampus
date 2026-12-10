-- =====================================================================
-- Skema database "Pinjam Alat Kampus" (SQLite)
-- Dirancang dari Class Diagram, Use Case Scenario, dan Activity Diagram.
--
-- Pemetaan class diagram -> tabel
--   User / Mahasiswa / Admin ........ pengguna   (kolom `peran` sebagai pembeda)
--   Sarana / _Elektronik / _Inventaris sarana    (kolom `jenis_sarana` sebagai pembeda)
--   Persetujuan_Kegiatan ............ permohonan_surat
--   Surat_Persetujuan ............... surat_persetujuan
--   Peminjaman ...................... peminjaman (+ lampiran_surat)
--   Penyerahan (kunci & ATK) ........ penyerahan
--   Pengembalian .................... pengembalian
--   Peminjaman.tanggal_kembali ...... pengembalian.tanggal_pengembalian
--
-- Skrip ini idempotent (IF NOT EXISTS) sehingga aman dijalankan ulang.
-- =====================================================================

-- ---------- Referensi: badan/unit ----------
CREATE TABLE IF NOT EXISTS unit (
  kode                TEXT PRIMARY KEY,
  nama                TEXT NOT NULL,
  kelola_sarana       INTEGER NOT NULL DEFAULT 0 CHECK (kelola_sarana IN (0, 1)),
  -- jenis surat yang diterbitkan unit ini (NULL = tidak menerbitkan surat)
  jenis_surat_terbit  TEXT CHECK (jenis_surat_terbit IN ('kemahasiswaan', 'bauk')),
  -- unit yang menyerahkan kunci ruangan & ATK saat peminjaman dikonfirmasi
  perlu_penyerahan    INTEGER NOT NULL DEFAULT 0 CHECK (perlu_penyerahan IN (0, 1))
);

-- Surat yang wajib dilampirkan untuk meminjam sarana milik unit tertentu
CREATE TABLE IF NOT EXISTS unit_syarat_surat (
  unit_kode    TEXT NOT NULL REFERENCES unit (kode),
  jenis_surat  TEXT NOT NULL CHECK (jenis_surat IN ('kemahasiswaan', 'bauk')),
  PRIMARY KEY (unit_kode, jenis_surat)
);

-- ---------- Pengguna & sesi ----------
CREATE TABLE IF NOT EXISTS pengguna (
  id_user        INTEGER PRIMARY KEY AUTOINCREMENT,
  nama           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  peran          TEXT NOT NULL CHECK (peran IN ('mahasiswa', 'admin')),
  nim            TEXT UNIQUE,                      -- khusus Mahasiswa
  program_studi  TEXT,                             -- khusus Mahasiswa
  no_hp          TEXT,                             -- khusus Mahasiswa
  unit_kerja     TEXT REFERENCES unit (kode),      -- khusus Admin
  CHECK (
    (peran = 'mahasiswa' AND nim IS NOT NULL AND unit_kerja IS NULL) OR
    (peran = 'admin' AND unit_kerja IS NOT NULL AND nim IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS sesi (
  token_hash        TEXT PRIMARY KEY,
  id_user           INTEGER NOT NULL REFERENCES pengguna (id_user) ON DELETE CASCADE,
  dibuat_pada       TEXT NOT NULL,
  kedaluwarsa_pada  TEXT NOT NULL
);

-- ---------- Sarana & prasarana ----------
CREATE TABLE IF NOT EXISTS sarana (
  id_sarana            INTEGER PRIMARY KEY AUTOINCREMENT,
  unit_kode            TEXT NOT NULL REFERENCES unit (kode),
  nama_sarana          TEXT NOT NULL,
  jenis_sarana         TEXT NOT NULL CHECK (jenis_sarana IN ('elektronik', 'inventaris')),
  ikon                 TEXT NOT NULL,
  lokasi               TEXT NOT NULL,
  kondisi              TEXT NOT NULL DEFAULT 'baik',
  -- Status "dipinjam" tidak disimpan: dihitung dari tabel peminjaman.
  status_ketersediaan  TEXT NOT NULL DEFAULT 'tersedia'
                       CHECK (status_ketersediaan IN ('tersedia', 'perawatan', 'rusak', 'hilang')),
  deskripsi            TEXT,
  merk                 TEXT,       -- Sarana_Elektronik
  spesifikasi          TEXT,       -- Sarana_Elektronik
  jumlah_stok          INTEGER,    -- Sarana_Inventaris
  dihapus_pada         TEXT,       -- penghapusan lunak agar riwayat peminjaman tetap utuh
  CHECK (jenis_sarana = 'elektronik' OR (merk IS NULL AND spesifikasi IS NULL)),
  CHECK (jenis_sarana = 'inventaris' OR jumlah_stok IS NULL)
);

-- Jadwal ketersediaan: periode sarana ditutup (libur, kegiatan internal, dll.)
CREATE TABLE IF NOT EXISTS jadwal_tutup (
  id_jadwal_tutup  INTEGER PRIMARY KEY AUTOINCREMENT,
  id_sarana        INTEGER NOT NULL REFERENCES sarana (id_sarana),
  tanggal          TEXT NOT NULL,
  jam_mulai        TEXT NOT NULL,
  jam_selesai      TEXT NOT NULL,
  alasan           TEXT NOT NULL,
  id_admin         INTEGER NOT NULL REFERENCES pengguna (id_user),
  dibuat_pada      TEXT NOT NULL,
  CHECK (jam_selesai > jam_mulai)
);

-- ---------- Permohonan & surat persetujuan ----------
-- jenis 'kemahasiswaan' : permohonan kegiatan  -> diputuskan Admin Kemahasiswaan
-- jenis 'bauk'          : permohonan surat BAUK -> diputuskan Admin BAUK
CREATE TABLE IF NOT EXISTS permohonan_surat (
  id_permohonan        INTEGER PRIMARY KEY AUTOINCREMENT,
  jenis                TEXT NOT NULL CHECK (jenis IN ('kemahasiswaan', 'bauk')),
  id_mahasiswa         INTEGER NOT NULL REFERENCES pengguna (id_user),
  nama_kegiatan        TEXT NOT NULL,
  tanggal_kegiatan     TEXT NOT NULL,
  deskripsi            TEXT NOT NULL,
  id_sarana            INTEGER REFERENCES sarana (id_sarana),   -- hanya jenis 'bauk'
  berkas_nama          TEXT,
  berkas_path          TEXT,
  status               TEXT NOT NULL DEFAULT 'menunggu'
                       CHECK (status IN ('menunggu', 'disetujui', 'ditolak')),
  catatan              TEXT,                                    -- alasan penolakan
  id_admin             INTEGER REFERENCES pengguna (id_user),
  tanggal_pengajuan    TEXT NOT NULL,
  tanggal_persetujuan  TEXT,
  CHECK (jenis = 'kemahasiswaan' OR id_sarana IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS surat_persetujuan (
  id_surat         INTEGER PRIMARY KEY AUTOINCREMENT,
  jenis            TEXT NOT NULL CHECK (jenis IN ('kemahasiswaan', 'bauk')),
  id_permohonan    INTEGER NOT NULL UNIQUE REFERENCES permohonan_surat (id_permohonan),
  nomor_surat      TEXT NOT NULL UNIQUE,
  kode_verifikasi  TEXT NOT NULL UNIQUE,
  tanggal_terbit   TEXT NOT NULL,
  file_surat       TEXT NOT NULL,
  id_penerbit      INTEGER NOT NULL REFERENCES pengguna (id_user)
);

-- ---------- Peminjaman ----------
CREATE TABLE IF NOT EXISTS peminjaman (
  id_peminjaman      INTEGER PRIMARY KEY AUTOINCREMENT,
  id_mahasiswa       INTEGER NOT NULL REFERENCES pengguna (id_user),
  id_sarana          INTEGER NOT NULL REFERENCES sarana (id_sarana),
  nama_kegiatan      TEXT NOT NULL,
  tanggal_pengajuan  TEXT NOT NULL,
  tanggal_pinjam     TEXT NOT NULL,
  jam_mulai          TEXT NOT NULL,
  jam_selesai        TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'menunggu'
                     CHECK (status IN ('menunggu', 'dipinjam', 'dikembalikan', 'ditolak', 'dibatalkan')),
  catatan            TEXT,
  id_admin           INTEGER REFERENCES pengguna (id_user),
  tanggal_keputusan  TEXT,
  CHECK (jam_selesai > jam_mulai)
);
CREATE INDEX IF NOT EXISTS idx_peminjaman_sarana   ON peminjaman (id_sarana, tanggal_pinjam);
CREATE INDEX IF NOT EXISTS idx_peminjaman_mahasiswa ON peminjaman (id_mahasiswa);

-- Surat yang dilampirkan pada peminjaman ATAU pada permohonan surat BAUK,
-- beserta hasil verifikasinya (nomor surat + kode verifikasi).
CREATE TABLE IF NOT EXISTS lampiran_surat (
  id_lampiran        INTEGER PRIMARY KEY AUTOINCREMENT,
  id_surat           INTEGER NOT NULL REFERENCES surat_persetujuan (id_surat),
  id_peminjaman      INTEGER REFERENCES peminjaman (id_peminjaman),
  id_permohonan      INTEGER REFERENCES permohonan_surat (id_permohonan),
  status_verifikasi  TEXT NOT NULL DEFAULT 'belum'
                     CHECK (status_verifikasi IN ('belum', 'valid', 'tidak_valid')),
  catatan            TEXT,
  id_verifikator     INTEGER REFERENCES pengguna (id_user),
  tanggal_verifikasi TEXT,
  CHECK ((id_peminjaman IS NULL) <> (id_permohonan IS NULL)),
  UNIQUE (id_peminjaman, id_surat),
  UNIQUE (id_permohonan, id_surat)
);

CREATE TABLE IF NOT EXISTS penyerahan (
  id_penyerahan       INTEGER PRIMARY KEY AUTOINCREMENT,
  id_peminjaman       INTEGER NOT NULL UNIQUE REFERENCES peminjaman (id_peminjaman),
  tanggal_penyerahan  TEXT NOT NULL,
  kunci_ruangan       TEXT NOT NULL,
  atk                 TEXT,
  keterangan          TEXT,
  id_admin            INTEGER NOT NULL REFERENCES pengguna (id_user)
);

CREATE TABLE IF NOT EXISTS pengembalian (
  id_pengembalian      INTEGER PRIMARY KEY AUTOINCREMENT,
  id_peminjaman        INTEGER NOT NULL UNIQUE REFERENCES peminjaman (id_peminjaman),
  tanggal_pengembalian TEXT NOT NULL,
  tujuan_pengembalian  TEXT NOT NULL REFERENCES unit (kode),
  kondisi_sarana       TEXT NOT NULL DEFAULT 'baik' CHECK (kondisi_sarana IN ('baik', 'rusak', 'hilang')),
  catatan              TEXT,
  status_verifikasi    TEXT NOT NULL DEFAULT 'menunggu' CHECK (status_verifikasi IN ('menunggu', 'terverifikasi')),
  id_admin             INTEGER REFERENCES pengguna (id_user),
  tanggal_verifikasi   TEXT
);

-- ---------- Laporan kerusakan & notifikasi ----------
CREATE TABLE IF NOT EXISTS laporan_kerusakan (
  id_laporan     INTEGER PRIMARY KEY AUTOINCREMENT,
  id_peminjaman  INTEGER NOT NULL REFERENCES peminjaman (id_peminjaman),
  id_sarana      INTEGER NOT NULL REFERENCES sarana (id_sarana),
  id_mahasiswa   INTEGER NOT NULL REFERENCES pengguna (id_user),
  deskripsi      TEXT NOT NULL,
  foto_nama      TEXT,
  foto_path      TEXT,
  status         TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'ditangani')),
  dibuat_pada    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifikasi (
  id_notifikasi  INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user        INTEGER NOT NULL REFERENCES pengguna (id_user) ON DELETE CASCADE,
  judul          TEXT NOT NULL,
  isi            TEXT NOT NULL,
  dibuat_pada    TEXT NOT NULL,
  sudah_dibaca   INTEGER NOT NULL DEFAULT 0 CHECK (sudah_dibaca IN (0, 1))
);
CREATE INDEX IF NOT EXISTS idx_notifikasi_user ON notifikasi (id_user, dibuat_pada);
