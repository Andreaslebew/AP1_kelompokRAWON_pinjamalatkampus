## Ringkasan Perubahan
<!-- Jelaskan secara singkat apa yang diubah dan mengapa perubahan ini diperlukan -->

## Tautan Tiket
<!-- Gunakan kata kunci Closes #nomor-tiket atau Relates to #nomor-tiket -->
- Closes #

## Jenis Perubahan
- [ ] `feat`: Fitur baru
- [ ] `fix`: Perbaikan bug
- [ ] `docs`: Dokumentasi
- [ ] `refactor`: Refactoring tanpa mengubah perilaku
- [ ] `test`: Penambahan atau perbaikan unit test
- [ ] `chore`: Konfigurasi, CI, atau tooling

## Langkah Uji (Testing Steps)
<!-- Jelaskan langkah konkret untuk menguji perubahan ini secara lokal -->
1. Jalankan `npm run lint` (harus lulus 0 warning)
2. Jalankan `npm test` (semua test lulus)
3. Jalankan `npm run build` (kompilasi TypeScript dan Vite berhasil)
4. Buka aplikasi dengan `npm run dev` dan verifikasi rute terkait

## Checklist Review
- [ ] Ukuran PR kecil dan fokus pada satu tiket/fitur (maksimal ~300 baris perubahan kode inti)
- [ ] Pesan komit mengikuti pola Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`)
- [ ] Tidak ada API key, kata sandi, atau kredensial rahasia yang ikut ter-commit
- [ ] `npm run lint`, `npm test`, dan `npm run build` lulus di lokal maupun CI
- [ ] Tampilan responsif dan konsisten dengan desain Tailwind proyek
- [ ] Minimal 1 anggota tim lain sudah melakukan review sebelum merge
