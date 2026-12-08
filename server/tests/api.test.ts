import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../app.ts';
import { config } from '../config.ts';
import { openDatabase } from '../db/database.ts';
import { KODE_DEMO, seedDatabase } from '../db/seed.ts';

// Hari uji tetap: Minggu 6 Des 2026, 12.00 WIB. Data seed dihitung dari tanggal ini.
const jam = { now: () => new Date('2026-12-06T05:00:00Z') };
const PASSWORD = '123';
const pdfBase64 = Buffer.from('%PDF-1.4 contoh').toString('base64');

let server: Server;
let base = '';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function panggil(method: string, url: string, token?: string, body?: unknown): Promise<{ status: number; data: any }> {
  const res = await fetch(`${base}${url}`, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const tipe = res.headers.get('content-type') ?? '';
  const data = tipe.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data };
}

async function login(email: string): Promise<string> {
  const { status, data } = await panggil('POST', '/auth/login', undefined, { email, password: PASSWORD });
  assert.equal(status, 200);
  return data.token;
}

before(async () => {
  const cfg = { ...config, dbPath: ':memory:', uploadDir: mkdtempSync(path.join(tmpdir(), 'upload-')) };
  const db = openDatabase(':memory:');
  seedDatabase(db, jam, cfg.timezone);
  const { router } = createApp({ db, config: cfg, jam });
  server = createServer(router.handler).listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
});

after(() => server.close());

describe('autentikasi & akses', () => {
  it('menolak password salah dan endpoint tanpa token', async () => {
    const r = await panggil('POST', '/auth/login', undefined, { email: '251111012@mhs.ubhinus.ac.id', password: 'salah' });
    assert.equal(r.status, 401);
    assert.equal((await panggil('GET', '/sarana')).status, 401);
  });

  it('mahasiswa tidak bisa membuka endpoint admin', async () => {
    const t = await login('251111012@mhs.ubhinus.ac.id');
    assert.equal((await panggil('GET', '/laporan/peminjaman', t)).status, 403);
  });
});

describe('katalog', () => {
  it('status dipinjam dihitung dari peminjaman; perawatan dari kolom status', async () => {
    const t = await login('251111012@mhs.ubhinus.ac.id');
    const { data } = await panggil('GET', '/sarana', t);
    assert.equal(data.length, 14);
    const status = Object.fromEntries(data.map((f: { name: string; status: string }) => [f.name, f.status]));
    assert.equal(status['A 1.1'], 'perawatan');
    assert.equal(status['Proyektor'], 'dipinjam');
    assert.equal(status['Sound System'], 'tersedia');
  });
});

describe('alur KTI (elektronik, tanpa surat)', () => {
  it('ajukan -> bentrok -> konfirmasi -> kembalikan -> verifikasi', async () => {
    const andrean = await login('251111012@mhs.ubhinus.ac.id');
    const jovan = await login('jovan@mhs.ubhinus.ac.id');
    const kti = await login('devan@ubhinus.ac.id');
    const form = { facilityId: 14, date: '2026-12-09', start: '10:00', end: '12:00', purpose: 'Praktikum' };

    const baru = await panggil('POST', '/peminjaman', andrean, form);
    assert.equal(baru.status, 200);
    assert.equal(baru.data.stage, 'menunggu');
    const id = baru.data.id;

    const bentrok = await panggil('POST', '/peminjaman', jovan, { ...form, start: '11:00', end: '13:00' });
    assert.equal(bentrok.status, 409);

    assert.equal((await panggil('POST', `/peminjaman/${id}/setujui`, jovan)).status, 403);
    assert.equal((await panggil('POST', `/peminjaman/${id}/setujui`, kti)).data.stage, 'dipinjam');

    const kembali = await panggil('POST', `/peminjaman/${id}/pengembalian`, andrean, {});
    assert.equal(kembali.data.pengembalian.status, 'menunggu');
    const selesai = await panggil('POST', `/peminjaman/${id}/verifikasi-pengembalian`, kti, { kondisi: 'baik' });
    assert.equal(selesai.data.stage, 'dikembalikan');

    const notif = await panggil('GET', '/notifikasi', andrean);
    assert.ok(notif.data.some((n: { title: string }) => n.title === 'Pengajuan disetujui'));
  });

  it('validasi input dan penolakan wajib alasan', async () => {
    const t = await login('251111012@mhs.ubhinus.ac.id');
    const r = await panggil('POST', '/peminjaman', t, { facilityId: 14, date: '2026-12-09', start: '12:00', end: '10:00' });
    assert.equal(r.status, 400);
    assert.equal((await panggil('POST', '/peminjaman', t, { facilityId: 1, date: '2026-12-09', start: '08:00', end: '09:00' })).status, 400);
    const jovan = await login('jovan@mhs.ubhinus.ac.id');
    const p = await panggil('POST', '/peminjaman', jovan, { facilityId: 14, date: '2026-12-20', start: '08:00', end: '09:00' });
    const kti = await login('devan@ubhinus.ac.id');
    assert.equal((await panggil('POST', `/peminjaman/${p.data.id}/tolak`, kti, {})).status, 400);
    assert.equal((await panggil('POST', `/peminjaman/${p.data.id}/tolak`, kti, { alasan: 'Dipakai ujian' })).data.stage, 'ditolak');
  });
});

describe('alur BAUK (surat Kemahasiswaan wajib)', () => {
  it('lampiran wajib, verifikasi kode, lalu konfirmasi', async () => {
    const andrean = await login('251111012@mhs.ubhinus.ac.id');
    const bauk = await login('bauk@ubhinus.ac.id');
    const form = { facilityId: 12, date: '2026-12-10', start: '16:00', end: '18:00', purpose: 'Workshop' };

    assert.match((await panggil('POST', '/peminjaman', andrean, form)).data.error, /wajib dilampirkan/);
    const surat = (await panggil('GET', '/surat?jenis=kemahasiswaan', andrean)).data[0];
    assert.equal(surat.kodeVerifikasi, KODE_DEMO);

    const baru = await panggil('POST', '/peminjaman', andrean, { ...form, lampiran: { kemahasiswaan: surat.id } });
    assert.equal(baru.status, 200);
    const lampiran = baru.data.lampiran[0];
    assert.equal(lampiran.status, 'belum');

    assert.match((await panggil('POST', `/peminjaman/${baru.data.id}/setujui`, bauk)).data.error, /sebelum surat valid/);
    assert.equal((await panggil('POST', `/lampiran/${lampiran.id}/verifikasi`, bauk, { kode: 'SALAH123' })).data.status, 'tidak_valid');
    assert.equal((await panggil('POST', `/lampiran/${lampiran.id}/verifikasi`, bauk, { kode: KODE_DEMO })).data.status, 'valid');
    assert.equal((await panggil('POST', `/peminjaman/${baru.data.id}/setujui`, bauk)).data.stage, 'dipinjam');
  });
});

describe('permohonan surat & unduhan', () => {
  it('permohonan kegiatan disetujui, surat terbit, PDF hanya untuk pemilik', async () => {
    const andrean = await login('251111012@mhs.ubhinus.ac.id');
    const kmhs = await login('kemahasiswaan@ubhinus.ac.id');
    const data = { namaKegiatan: 'Lomba Coding', tanggalKegiatan: '2026-12-20', deskripsi: 'Lomba coding.' };
    assert.match((await panggil('POST', '/permohonan-surat/kegiatan', andrean, { ...data, berkas: { nama: 'virus.exe', data: pdfBase64 } })).data.error, /Format berkas/);

    const baru = await panggil('POST', '/permohonan-surat/kegiatan', andrean, { ...data, berkas: { nama: 'proposal.pdf', data: pdfBase64 } });
    assert.equal(baru.status, 200);
    const setuju = await panggil('POST', `/permohonan-surat/${baru.data.id}/setujui`, kmhs);
    assert.equal(setuju.data.status, 'disetujui');
    assert.equal(setuju.data.surat.nomorSurat, '0002/KEMAHASISWAAN/XII/2026');

    const milik = (await panggil('GET', '/permohonan-surat', andrean)).data.find((p: { id: number }) => p.id === baru.data.id);
    const pdf = await panggil('GET', `/surat/${milik.surat.id}/unduh`, andrean);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.data.subarray(0, 5).toString(), '%PDF-');
    const jovan = await login('jovan@mhs.ubhinus.ac.id');
    assert.equal((await panggil('GET', `/surat/${milik.surat.id}/unduh`, jovan)).status, 403);
  });
});

describe('alur BAA (dua surat, serah kunci)', () => {
  it('permohonan BAUK, lalu peminjaman Ruang Seminar, lalu penyerahan kunci', async () => {
    const andrean = await login('251111012@mhs.ubhinus.ac.id');
    const bauk = await login('bauk@ubhinus.ac.id');
    const baa = await login('baa@ubhinus.ac.id');
    const kmhs = (await panggil('GET', '/surat?jenis=kemahasiswaan', andrean)).data.find((s: { kodeVerifikasi: string }) => s.kodeVerifikasi === KODE_DEMO);

    const permohonan = await panggil('POST', '/permohonan-surat/bauk', andrean, {
      namaKegiatan: 'Seminar', tanggalKegiatan: '2026-12-12', deskripsi: 'Seminar kampus',
      facilityId: 7, suratKemahasiswaanId: kmhs.id,
    });
    assert.equal(permohonan.status, 200);
    await panggil('POST', `/lampiran/${permohonan.data.lampiran[0].id}/verifikasi`, bauk, { kode: KODE_DEMO });
    const suratBauk = await panggil('POST', `/permohonan-surat/${permohonan.data.id}/setujui`, bauk);
    assert.equal(suratBauk.data.surat.nomorSurat, '0001/BAUK/XII/2026');

    const bauks = (await panggil('GET', '/surat?jenis=bauk', andrean)).data[0];
    const pinjam = await panggil('POST', '/peminjaman', andrean, {
      facilityId: 7, date: '2026-12-12', start: '09:00', end: '11:00', purpose: 'Seminar',
      lampiran: { kemahasiswaan: kmhs.id, bauk: bauks.id },
    });
    assert.equal(pinjam.status, 200);
    for (const l of pinjam.data.lampiran) {
      const kode = l.jenis === 'bauk' ? bauks.kodeVerifikasi : KODE_DEMO;
      await panggil('POST', `/lampiran/${l.id}/verifikasi`, baa, { kode });
    }
    assert.equal((await panggil('POST', `/peminjaman/${pinjam.data.id}/setujui`, baa)).data.stage, 'dipinjam');
    const serah = await panggil('POST', `/peminjaman/${pinjam.data.id}/penyerahan`, baa, { kunciRuangan: 'R-1', atk: 'Spidol' });
    assert.equal(serah.data.penyerahan.kunciRuangan, 'R-1');
  });
});

describe('laporan kerusakan', () => {
  it('mahasiswa melapor, admin BAUK menerima, mahasiswa lain tidak', async () => {
    const andrean = await login('251111012@mhs.ubhinus.ac.id');
    const bauk = await login('bauk@ubhinus.ac.id');
    const jovan = await login('jovan@mhs.ubhinus.ac.id');
    const selesai = (await panggil('GET', '/peminjaman', andrean)).data.find((r: { facilityId: number; stage: string }) => r.facilityId === 12 && r.stage === 'dikembalikan');
    assert.equal((await panggil('POST', `/peminjaman/${selesai.id}/laporan-kerusakan`, andrean, { deskripsi: '' })).status, 400);
    assert.equal((await panggil('POST', `/peminjaman/${selesai.id}/laporan-kerusakan`, andrean, { deskripsi: 'Kursi patah' })).status, 200);
    assert.equal((await panggil('GET', '/laporan-kerusakan', bauk)).data.length, 1);
    assert.equal((await panggil('POST', `/peminjaman/${selesai.id}/laporan-kerusakan`, jovan, { deskripsi: 'x' })).status, 403);
  });
});
