/** Utilitas tanggal/jam. Tanggal & jam peminjaman disimpan sebagai teks lokal (yyyy-mm-dd, HH:mm). */

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export interface WaktuLokal {
  tanggal: string; // yyyy-mm-dd
  jam: string; // HH:mm
  /** yyyy-mm-dd HH:mm, bisa dibandingkan sebagai teks. */
  gabungan: string;
}

export function waktuLokal(date: Date, timeZone: string): WaktuLokal {
  const bagian = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const ambil = (tipe: string) => bagian.find((b) => b.type === tipe)?.value ?? '';
  const tanggal = `${ambil('year')}-${ambil('month')}-${ambil('day')}`;
  const jam = `${ambil('hour')}:${ambil('minute')}`;
  return { tanggal, jam, gabungan: `${tanggal} ${jam}` };
}

/** Tambah (atau kurangi) hari pada tanggal yyyy-mm-dd. */
export function tambahHari(tanggal: string, jumlah: number): string {
  const [y, m, d] = tanggal.split('-').map(Number);
  const hasil = new Date(Date.UTC(y, m - 1, d + jumlah));
  return hasil.toISOString().slice(0, 10);
}

/** "2026-10-04" -> "4 Okt" (sama dengan tampilan di frontend). */
export function tanggalSingkat(tanggal: string): string {
  const [, m, d] = tanggal.split('-').map(Number);
  return `${d} ${BULAN_PENDEK[m - 1]}`;
}

export const rentangJam = (mulai: string, selesai: string) =>
  `${mulai.replace(':', '.')}–${selesai.replace(':', '.')}`;

export const bulanRomawi = (tanggal: string) => BULAN_ROMAWI[Number(tanggal.slice(5, 7)) - 1];

/** Format "4 Oktober 2026" untuk dokumen surat. */
export function tanggalPanjang(tanggal: string): string {
  const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const [y, m, d] = tanggal.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}
