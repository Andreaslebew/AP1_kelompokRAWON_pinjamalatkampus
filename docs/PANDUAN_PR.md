# Panduan Pull Request (PR) & Kolaborasi Tim RAWON

**Proyek:** Pinjam Alat Kampus (`AP1_kelompokRAWON_pinjamalatkampus`)  
**Anggota Kelompok RAWON:**
1. Andrean Satria Bagaskara (251-111-012)
2. Jovan Ni'am Fairuz Zaky (251-111-015)
3. Devan Aldo Vobiscum (251-111-016)

---

## 1. Ukuran & Cakupan PR
- **Kecil dan fokus:** 1 PR hanya menyelesaikan **1 tiket** atau 1 unit perubahan yang kohesif.
- **Batas ideal:** Maksimal sekitar **200–300 baris perubahan** kode inti (di luar `package-lock.json` atau aset) agar reviewer dapat memeriksa logika dengan teliti dalam 10–15 menit.
- **Branch:** Buat branch dari `main` dengan format `<tipe>/<nomor-tiket>-<ringkasan-singkat>`, misalnya:
  - `feat/2-katalog-pencarian`
  - `fix/5-validasi-tanggal-peminjaman`
  - `chore/1-setup-ci-dan-template`

## 2. Pola Pesan Komit (Conventional Commits)
Gunakan format:
```text
<tipe>(<ruang-lingkup>): <ringkasan singkat dalam huruf kecil>
```
**Tipe yang digunakan:**
- `feat`: Penambahan fitur baru untuk pengguna/staf
- `fix`: Perbaikan bug
- `docs`: Perubahan dokumentasi (`README.md`, panduan, laporan)
- `refactor`: Perbaikan struktur kode tanpa mengubah fungsionalitas
- `test`: Penambahan atau pembaruan unit test (Vitest)
- `chore`: Konfigurasi build, ESLint, Prettier, atau GitHub Actions CI

**Contoh pesan komit yang baik:**
- `feat(katalog): tambah filter kategori barang BAA BAUK KTI`
- `fix(peminjaman): cegah tanggal kembali lebih awal dari tanggal pinjam`
- `chore(ci): tambah workflow github actions lint test dan build`

## 3. Struktur Deskripsi PR
Setiap PR wajib mengisi template di [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md) yang memuat:
1. **Ringkasan Perubahan:** Apa yang diubah dan alasan perubahannya.
2. **Tautan Tiket:** Wajib menautkan nomor issue/tiket dengan `Closes #<nomor>` atau `Relates to #<nomor>`.
3. **Jenis Perubahan:** Centang tipe yang sesuai.
4. **Langkah Uji:** Langkah konkret yang sudah dijalankan penulis PR untuk memverifikasi fitur/perbaikan.
5. **Checklist Review:** Konfirmasi kepatuhan kualitas kode dan keamanan.

## 4. Langkah Uji Wajib Sebelum Membuka PR
Sebelum mendorong (*push*) branch dan membuka PR, penulis wajib menjalankan:
```bash
npm run lint
npm test
npm run build
```
Jika ada perubahan format, jalankan `npm run format` terlebih dahulu.

## 5. Checklist Review untuk Reviewer
Reviewer (minimal **1 anggota lain** di luar pembuat PR) memeriksa poin berikut sebelum menekan **Approve**:
- [ ] **Kesesuaian Tiket:** Perubahan sesuai dengan kriteria penerimaan (*Given-When-Then*) pada tiket terkait.
- [ ] **Kualitas Kode:** Tidak ada duplikasi logika, penamaan variabel/komponen jelas, TypeScript tanpa error.
- [ ] **Keamanan:** Tidak ada API key, token, kata sandi, atau data sensitif di kode maupun commit history.
- [ ] **CI Gate:** Status workflow GitHub Actions (`CI - Lint, Test & Build`) berwarna **hijau (Passed)**.
- [ ] **Uji Manual/Unit Test:** Langkah uji pada deskripsi PR masuk akal dan terverifikasi.

## 6. Aturan Merge & Branch Protection
- Branch `main` dilindungi (*protected*): tidak boleh melakukan *direct push* ke `main`.
- PR hanya boleh di-merge setelah:
  1. Workflow CI (`Lint, Test, dan Build`) **lulus 100%**.
  2. Minimal **1 review approval** dari anggota tim.
- Gunakan **Squash and merge** atau **Merge pull request** dengan pesan yang rapi dan tautan tiket tetap terjaga.
