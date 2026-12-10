import { vi } from 'vitest';
import type { PeminjamanDto } from '../services/mapper';
import { AUTH_STORAGE_KEY } from '../utils/auth';

/** Data tiruan untuk pengujian: meniru bentuk respons server, tanpa database. */
const UNITS = [
  { code: 'BAA', name: 'Biro Administrasi Akademik', kelolaSarana: true, jenisSuratTerbit: null, syaratSurat: ['kemahasiswaan', 'bauk'], perluPenyerahan: true },
  { code: 'BAUK', name: 'Biro Administrasi Umum & Kepegawaian', kelolaSarana: true, jenisSuratTerbit: 'bauk', syaratSurat: ['kemahasiswaan'], perluPenyerahan: false },
  { code: 'KTI', name: 'Komputasi dan Teknologi Informasi', kelolaSarana: true, jenisSuratTerbit: null, syaratSurat: [], perluPenyerahan: false },
  { code: 'KEMAHASISWAAN', name: 'Kemahasiswaan', kelolaSarana: false, jenisSuratTerbit: 'kemahasiswaan', syaratSurat: [], perluPenyerahan: false },
];

const FACILITIES = [
  { id: 1, name: 'A 1.1', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'perawatan', jenis: 'inventaris', kondisi: 'baik' },
  { id: 2, name: 'A 1.2', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'tersedia', jenis: 'inventaris', kondisi: 'baik' },
  { id: 3, name: 'Sound System', unit: 'KTI', icon: 'monitor', location: 'Belum ditentukan', status: 'tersedia', jenis: 'elektronik', kondisi: 'baik' },
];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/** Sesi login tiruan di localStorage (sama seperti hasil login ke server). */
export function sesiUji(peran: 'mahasiswa' | 'staf') {
  const sesi =
    peran === 'mahasiswa'
      ? { email: '251111012@mhs.ubhinus.ac.id', role: 'mahasiswa', token: 't-mhs', nama: 'Andrean Satria Bagaskara', nim: '251-111-012' }
      : { email: 'devan@ubhinus.ac.id', role: 'staf', token: 't-staf', nama: 'Devan Aldo Vobiscum', unit: 'KTI' };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sesi));
}

/** Memasang fetch tiruan. Login: akun mahasiswa 251111012 dengan kata sandi 123, atau akun staf @ubhinus.ac.id. */
export function pasangFetch(options: { peminjaman?: PeminjamanDto[] } = {}) {
  let peminjaman = [...(options.peminjaman ?? [])];

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      const path = url.pathname.replace(/^\/api/, '');
      const method = init?.method ?? 'GET';

      if (path === '/auth/login' && method === 'POST') {
        const { email, password } = JSON.parse(String(init?.body)) as { email: string; password: string };
        if (email === '251111012@mhs.ubhinus.ac.id' && password === '123') {
          return json({ token: 't-mhs', user: { id: 1, name: 'Andrean Satria Bagaskara', email, role: 'mahasiswa', nim: '251-111-012' } });
        }
        if (email.endsWith('@ubhinus.ac.id') && password.length > 0) {
          return json({ token: 't-staf', user: { id: 2, name: 'Devan Aldo Vobiscum', email, role: 'admin', unit: 'KTI' } });
        }
        return json({ error: 'Email atau password salah.' }, 401);
      }
      if (path === '/auth/logout') return new Response(null, { status: 204 });

      if (path === '/peminjaman' && method === 'GET') return json(peminjaman);

      const keputusan = path.match(/^\/peminjaman\/(\d+)\/(setujui|tolak)$/);
      if (keputusan && method === 'POST') {
        const [, id, tindakan] = keputusan;
        const index = peminjaman.findIndex((request) => request.id === Number(id));
        if (index === -1) return json({ error: 'Permintaan tidak ditemukan.' }, 404);

        let alasan: string | undefined;
        if (tindakan === 'tolak') {
          const body = JSON.parse(String(init?.body)) as { alasan?: unknown };
          alasan = typeof body.alasan === 'string' ? body.alasan.trim() : '';
          if (!alasan) return json({ error: 'Alasan penolakan wajib diisi.' }, 400);
        }

        const updated: PeminjamanDto = {
          ...peminjaman[index],
          stage: tindakan === 'setujui' ? 'dipinjam' : 'ditolak',
          ...(alasan ? { catatan: alasan } : {}),
        };
        peminjaman = peminjaman.map((request, i) => (i === index ? updated : request));
        return json(updated);
      }

      const pengingat = path.match(/^\/peminjaman\/\d+\/pengingat$/);
      if (pengingat && method === 'POST') return json({ ok: true });

      const verifikasiPengembalian = path.match(/^\/peminjaman\/(\d+)\/verifikasi-pengembalian$/);
      if (verifikasiPengembalian && method === 'POST') {
        const [, id] = verifikasiPengembalian;
        const index = peminjaman.findIndex((request) => request.id === Number(id));
        if (index === -1) return json({ error: 'Permintaan tidak ditemukan.' }, 404);

        const { kondisi } = JSON.parse(String(init?.body)) as { kondisi: 'baik' | 'rusak' | 'hilang' };
        const updated: PeminjamanDto = {
          ...peminjaman[index],
          stage: 'dikembalikan',
          pengembalian: {
            status: 'terverifikasi',
            kondisi,
            tanggal: new Date().toISOString().slice(0, 10),
          },
        };
        peminjaman = peminjaman.map((request, i) => (i === index ? updated : request));
        return json(updated);
      }

      const data: Record<string, unknown> = {
        '/unit': UNITS,
        '/sarana': FACILITIES,
        '/notifikasi': [],
        '/permohonan-surat': [],
        '/surat': [],
      };
      if (/^\/sarana\/\d+\/jadwal$/.test(path)) return json([]);
      if (path in data && method === 'GET') return json(data[path]);
      return json({ error: 'Tidak ditemukan' }, 404);
    }),
  );
}
