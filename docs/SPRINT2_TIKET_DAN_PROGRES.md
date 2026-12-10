# Sprint 2: Papan Kerja, Tiket Prioritas, & Laporan Progres — Kelompok RAWON

**Proyek:** Pinjam Alat Kampus (`AP1_kelompokRAWON_pinjamalatkampus`)  
**Repositori Resmi (Konsisten dengan Tugas 8):** https://github.com/Andreaslebew/AP1_kelompokRAWON_pinjamalatkampus  
**Sprint Goal Sprint 2 (Tunggal & Terukur):** Alur peminjaman mahasiswa hingga verifikasi staf berjalan *end-to-end* dengan seluruh pemeriksaan CI (`lint`, `test`, `build`) lulus dan tersedia pada URL HTTPS.  
**Target MVP HTTPS:** Kamis, 3 Desember 2026 (Pertemuan 12)  
**Anggota Kelompok RAWON:**
1. **Andrean Satria Bagaskara** (251-111-012)
2. **Jovan Ni'am Fairuz Zaky** (251-111-015)
3. **Devan Aldo Vobiscum** (251-111-016)

### Perbaikan dari Umpan Balik Tugas 9
1. **Sprint Goal difokuskan pada satu hasil utama yang terukur:** tidak lagi menggabungkan banyak fitur sekaligus (bukti PDF/QR, peringatan jatuh tempo, target cakupan uji 95%), melainkan difokuskan pada berjalannya alur peminjaman hingga verifikasi staf secara *end-to-end* dengan CI hijau dan tayang di URL HTTPS.
2. **Konsistensi Repositori & Tautan:** seluruh berkas dan papan kerja mengacu pada repositori resmi Tugas 8 (`https://github.com/Andreaslebew/AP1_kelompokRAWON_pinjamalatkampus`), bukan `zenbo/Pinjam_Kampus_AP1`. Ekspor backlog juga disertakan langsung sebagai berkas `AP1_KelompokRAWON/backlog_sprint2.csv` agar dapat dibuka tanpa error 404 atau tautan terpotong.
3. **Konsistensi Nama Proyek:** nama proyek tetap menggunakan **Pinjam Alat Kampus (Kelompok RAWON)** sesuai Tugas 8 dan `README.md` (penamaan `UBHINUSPinjam` pada draf sebelumnya tidak digunakan).

---

## Bagian 1: Struktur Papan Kerja & Contoh Tiket Lengkap (Tugas 10a)

### Kolom Standar GitHub Projects
1. **Backlog** — Ide dan kebutuhan Sprint 2 yang belum dijadwalkan untuk dikerjakan segera.
2. **To Do** — Tiket prioritas yang siap diambil anggota tim pada iterasi berjalan.
3. **In Progress** — Tiket yang sedang dikerjakan pada branch fitur/perbaikan masing-masing.
4. **Review** — Tiket yang sudah memiliki Pull Request dan menunggu review anggota tim serta status CI hijau.
5. **Done** — PR sudah di-merge ke `main`, CI lulus, dan fitur terverifikasi.

### Contoh Tiket Lengkap (Siap Buat di GitHub Issues)
- **Judul:** `[SPRINT-2] Implementasi Lazy Loading Rute Halaman Mahasiswa & Staf`
- **Deskripsi:** Memisahkan bundel halaman selain Beranda menggunakan `React.lazy` dan `Suspense` di `src/App.tsx` agar waktu muat awal aplikasi lebih cepat saat diakses melalui URL HTTPS publik.
- **Kriteria Penerimaan (Given-When-Then):**
  - **Given** pengguna membuka rute root `/` atau `/mahasiswa/beranda`
    **When** halaman pertama kali dimuat
    **Then** `BerandaMhs` langsung tampil tanpa menunggu chunk halaman lain, dan indikator fallback `"Memuat halaman..."` muncul saat berpindah ke rute lazy lainnya.
  - **Given** seluruh unit test routing dijalankan (`npm test`)
    **When** setiap rute sah diuji di `MemoryRouter`
    **Then** seluruh 13 skenario test lulus dan `npm run build` menghasilkan chunk terpisah di `dist/assets/`.
- **Label:** `sprint-2`, `enhancement`, `performance`, `frontend`
- **Prioritas:** `P1 - Tinggi`
- **Due Date:** `2026-12-01`
- **Assignee:** Andrean Satria Bagaskara

---

## Bagian 2: Daftar Tiket Prioritas Sprint 2 (Tugas 10b)

| ID | Judul Tiket | Label | Prioritas | Dependensi | Assignee | Status Awal |
| --- | --- | --- | --- | --- | --- | --- |
| `#1` | Setup CI GitHub Actions (`lint`, `test`, `build`) & Panduan PR | `sprint-2`, `chore`, `ci` | `P0 - Kritis` | Tidak ada | Andrean | Review |
| `#2` | Katalog Alat & Fasilitas dengan Pencarian dan Filter Unit (BAA/BAUK/KTI) | `sprint-2`, `feat`, `mahasiswa` | `P0 - Kritis` | `#1` | Jovan | To Do |
| `#3` | Halaman Detail Fasilitas & Ketersediaan Stok Real-time | `sprint-2`, `feat`, `mahasiswa` | `P0 - Kritis` | `#2` | Jovan | To Do |
| `#4` | Formulir Pengajuan Peminjaman dengan Validasi Tanggal Kegiatan | `sprint-2`, `feat`, `mahasiswa` | `P0 - Kritis` | `#3` | Devan | To Do |
| `#5` | Riwayat & Status Peminjaman Mahasiswa | `sprint-2`, `feat`, `mahasiswa` | `P1 - Tinggi` | `#4` | Devan | Backlog |
| `#6` | Verifikasi Permintaan Peminjaman (Setujui/Tolak) oleh Staf | `sprint-2`, `feat`, `staf` | `P0 - Kritis` | `#4` | Andrean | To Do |
| `#7` | Pencatatan Pengembalian Alat & Kondisi Barang oleh Staf | `sprint-2`, `feat`, `staf` | `P1 - Tinggi` | `#6` | Jovan | Backlog |
| `#8` | Manajemen Inventaris Barang & Unit Pengelola (BAA/BAUK/KTI) + Deploy HTTPS | `sprint-2`, `feat`, `staf`, `deploy` | `P1 - Tinggi` | `#1`, `#6` | Devan | Backlog |

### Rincian Kriteria Penerimaan (Given-When-Then)

#### `#1` Setup CI GitHub Actions & Panduan PR
- **Prioritas:** `P0 - Kritis` | **Label:** `sprint-2`, `chore`, `ci` | **Dependensi:** Tidak ada
- **Given** anggota tim membuka Pull Request ke branch `main`
  **When** workflow `.github/workflows/ci.yml` berjalan otomatis
  **Then** `npm run lint`, `npm test`, dan `npm run build` dijalankan dan mencegah merge apabila salah satu langkah gagal.

#### `#2` Katalog Alat & Fasilitas dengan Pencarian dan Filter Unit
- **Prioritas:** `P0 - Kritis` | **Label:** `sprint-2`, `feat`, `mahasiswa` | **Dependensi:** `#1`
- **Given** mahasiswa berada di halaman `/mahasiswa/katalog`
  **When** mahasiswa mengetik kata kunci alat atau memilih filter unit (`BAA`, `BAUK`, `KTI`)
  **Then** daftar barang/fasilitas tersaring secara langsung sesuai kata kunci dan unit yang dipilih, serta menampilkan pesan kosong yang jelas jika tidak ada hasil.

#### `#3` Halaman Detail Fasilitas & Ketersediaan Stok
- **Prioritas:** `P0 - Kritis` | **Label:** `sprint-2`, `feat`, `mahasiswa` | **Dependensi:** `#2`
- **Given** mahasiswa memilih salah satu item dari katalog
  **When** halaman `/mahasiswa/fasilitas/:id` terbuka
  **Then** informasi detail item, unit pengelola, jumlah unit tersedia, dan tombol `"Ajukan Peminjaman"` tampil dengan benar; jika ID tidak ditemukan, tampilkan pesan/tautan kembali ke katalog.

#### `#4` Formulir Pengajuan Peminjaman dengan Validasi Tanggal
- **Prioritas:** `P0 - Kritis` | **Label:** `sprint-2`, `feat`, `mahasiswa` | **Dependensi:** `#3`
- **Given** mahasiswa mengisi formulir di `/mahasiswa/peminjaman`
  **When** tanggal selesai lebih awal dari tanggal mulai atau jumlah pinjam melebihi stok tersedia
  **Then** formulir menolak pengiriman dan menampilkan pesan validasi spesifik di bawah input terkait; jika valid, pengajuan tersimpan dengan status `Menunggu Verifikasi`.

#### `#5` Riwayat & Status Peminjaman Mahasiswa
- **Prioritas:** `P1 - Tinggi` | **Label:** `sprint-2`, `feat`, `mahasiswa` | **Dependensi:** `#4`
- **Given** mahasiswa telah mengirim pengajuan peminjaman
  **When** mahasiswa membuka `/mahasiswa/riwayat`
  **Then** daftar peminjaman beserta badge status (`Menunggu`, `Disetujui`, `Ditolak`, `Dikembalikan`) dan tanggal kegiatan tampil berurutan dari yang terbaru.

#### `#6` Verifikasi Permintaan Peminjaman oleh Staf
- **Prioritas:** `P0 - Kritis` | **Label:** `sprint-2`, `feat`, `staf` | **Dependensi:** `#4`
- **Given** staf membuka `/staf/permintaan` dan terdapat pengajuan berstatus `Menunggu`
  **When** staf menekan tombol `Setujui` atau `Tolak` (dengan alasan penolakan)
  **Then** status pengajuan berubah sesuai keputusan staf dan stok tersedia ikut diperbarui jika disetujui.

#### `#7` Pencatatan Pengembalian Alat & Kondisi Barang oleh Staf
- **Prioritas:** `P1 - Tinggi` | **Label:** `sprint-2`, `feat`, `staf` | **Dependensi:** `#6`
- **Given** terdapat peminjaman aktif berstatus `Disetujui` di `/staf/pengembalian`
  **When** staf mencatat pengembalian dan memilih kondisi barang (`Baik` / `Rusak Ringan` / `Perlu Perbaikan`)
  **Then** status peminjaman berubah menjadi `Dikembalikan` dan stok barang kembali bertambah.

#### `#8` Manajemen Inventaris Barang & Deploy MVP HTTPS
- **Prioritas:** `P1 - Tinggi` | **Label:** `sprint-2`, `feat`, `staf`, `deploy` | **Dependensi:** `#1`, `#6`
- **Given** seluruh fitur inti lulus CI di branch `main`
  **When** aplikasi di-build (`npm run build`) dan dideploy ke layanan hosting statis HTTPS (mis. Vercel / Netlify / GitHub Pages)
  **Then** seluruh rute mahasiswa dan staf dapat diakses publik melalui URL HTTPS tanpa error 404 pada refresh halaman.

---

## Bagian 3: Laporan Progres Harian (Tugas 10e)

> Catatan: Sesuaikan catatan harian di bawah ini dengan aktivitas aktual masing-masing anggota saat pengerjaan Sprint 2 berlangsung.

### Hari 1 — Senin, 30 November 2026
- **Dikerjakan:**
  - Merapikan routing aplikasi ke `src/main.tsx` dan menambahkan unit test routing Vitest (13 test lulus).
  - Menyatukan konfigurasi ESLint dan menghapus `setupTests.ts` yang salah tempat di root.
- **Rencana Besok:**
  - Menyiapkan workflow CI GitHub Actions, template PR/Issue, dan papan kerja GitHub Projects untuk Sprint 2.
- **Blocker:** Tidak ada.

### Hari 2 — Selasa, 1 Desember 2026
- **Dikerjakan:**
  - Menerapkan code splitting (`React.lazy` & `Suspense`) pada rute halaman mahasiswa dan staf di `src/App.tsx`.
  - Menambahkan `.github/workflows/ci.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/tiket-sprint.yml`, dan `docs/PANDUAN_PR.md`.
- **Rencana Besok:**
  - Mengaktifkan Branch Protection pada `main`, membuka PR fitur lanjutan (`KatalogMhs` & `PeminjamanMhs`), dan melakukan review PR antar anggota.
- **Blocker:** Perlu memastikan seluruh anggota mengaktifkan status check CI di pengaturan repository GitHub.

### Hari 3 — Rabu, 2 Desember 2026
- **Dikerjakan:**
  - Review & merge PR fitur lanjutan ke `main` setelah CI hijau.
  - Verifikasi tampilan katalog, form peminjaman, dan halaman verifikasi staf.
- **Rencana Besok:**
  - Finalisasi deploy MVP ke URL HTTPS dan kompilasi bukti PDF Tugas 10 (`AP1_P11_RAWON_*.pdf`).
- **Blocker:** Tidak ada.

---

## Pengungkapan Penggunaan AI
Penyusunan draf konfigurasi workflow GitHub Actions (`.github/workflows/ci.yml`), template Pull Request & Issue, panduan PR (`docs/PANDUAN_PR.md`), serta struktur tiket Sprint 2 (`docs/SPRINT2_TIKET_DAN_PROGRES.md`) dibantu menggunakan asisten AI (Antigravity / Gemini) sebagai alat bantu penulisan dokumentasi dan konfigurasi awal, kemudian diperiksa dan disesuaikan kembali oleh anggota kelompok RAWON.
