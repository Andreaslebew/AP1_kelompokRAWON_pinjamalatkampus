import { bungkus, buatPdf, type BarisPdf } from '../../lib/pdf.ts';
import { tanggalPanjang } from '../../lib/waktu.ts';
import type { SuratRow } from './surat.repository.ts';

const JUDUL = {
  kemahasiswaan: 'SURAT PERSETUJUAN KEMAHASISWAAN',
  bauk: 'SURAT PERSETUJUAN BAUK',
} as const;

/** Menyusun isi PDF surat persetujuan dari data surat. */
export function susunSuratPdf(surat: SuratRow, namaUnitPenerbit: string): Buffer {
  const baris: BarisPdf[] = [
    { teks: 'SISTEM PEMINJAMAN SARANA & PRASARANA KAMPUS', ukuran: 11 },
    { teks: JUDUL[surat.jenis], ukuran: 16, tebal: true, jarakAtas: 6 },
    { teks: `Nomor: ${surat.nomor_surat}`, jarakAtas: 4 },
    { teks: `Yang bertanda tangan di bawah ini, ${namaUnitPenerbit}, menyatakan menyetujui:`, jarakAtas: 22 },
    { teks: `Nama        : ${surat.nama_mahasiswa}`, jarakAtas: 10 },
    { teks: `NIM         : ${surat.nim}` },
    { teks: `Kegiatan    : ${surat.nama_kegiatan}` },
    { teks: `Tanggal     : ${tanggalPanjang(surat.tanggal_kegiatan)}` },
  ];
  if (surat.nama_sarana) baris.push({ teks: `Sarana      : ${surat.nama_sarana}` });
  bungkus(surat.deskripsi, 80).forEach((teks, i) =>
    baris.push({ teks: i === 0 ? `Deskripsi   : ${teks}` : `              ${teks}` }),
  );
  baris.push(
    { teks: `Diterbitkan pada ${tanggalPanjang(surat.tanggal_terbit)} oleh ${surat.nama_penerbit}.`, jarakAtas: 22 },
    { teks: `Kode verifikasi: ${surat.kode_verifikasi}`, tebal: true, ukuran: 13, jarakAtas: 22 },
    { teks: 'Keaslian surat dapat diperiksa di sistem dengan nomor surat dan kode verifikasi di atas.', ukuran: 9, jarakAtas: 8 },
  );
  return buatPdf(baris);
}
