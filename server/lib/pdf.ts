/** Pembuat PDF satu halaman yang sangat sederhana (tanpa dependensi) untuk surat persetujuan. */

export interface BarisPdf {
  teks: string;
  ukuran?: number;
  tebal?: boolean;
  /** Jarak kosong (poin) sebelum baris ini. */
  jarakAtas?: number;
}

const escape = (s: string) =>
  s
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

/** Memecah teks panjang menjadi beberapa baris berdasarkan jumlah karakter. */
export function bungkus(teks: string, maksKarakter: number): string[] {
  const hasil: string[] = [];
  let baris = '';
  for (const kata of teks.split(/\s+/).filter(Boolean)) {
    if (baris && `${baris} ${kata}`.length > maksKarakter) {
      hasil.push(baris);
      baris = kata;
    } else {
      baris = baris ? `${baris} ${kata}` : kata;
    }
  }
  if (baris) hasil.push(baris);
  return hasil.length ? hasil : [''];
}

export function buatPdf(baris: BarisPdf[]): Buffer {
  let y = 790;
  const aliran: string[] = [];
  for (const b of baris) {
    const ukuran = b.ukuran ?? 11;
    y -= (b.jarakAtas ?? 0) + ukuran * 1.55;
    aliran.push(`BT /${b.tebal ? 'F2' : 'F1'} ${ukuran} Tf 56 ${y.toFixed(1)} Td (${escape(b.teks)}) Tj ET`);
  }
  const isi = aliran.join('\n');

  const objek = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(isi, 'latin1')} >>\nstream\n${isi}\nendstream`,
  ];

  let dokumen = '%PDF-1.4\n';
  const offset: number[] = [];
  objek.forEach((o, i) => {
    offset.push(Buffer.byteLength(dokumen, 'latin1'));
    dokumen += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const awalXref = Buffer.byteLength(dokumen, 'latin1');
  dokumen += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n`;
  dokumen += offset.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  dokumen += `trailer\n<< /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${awalXref}\n%%EOF`;
  return Buffer.from(dokumen, 'latin1');
}
