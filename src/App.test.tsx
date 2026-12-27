import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { pasangFetch, sesiUji } from './test/fakeApi';

const teksNotFound = /404 - Halaman Tidak Ditemukan/;
const TIMEOUT = 5000;

const tampilkan = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('routing', () => {
  beforeEach(() => {
    localStorage.clear();
    pasangFetch();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('tanpa login, rute aplikasi dialihkan ke halaman login', async () => {
    tampilkan('/mahasiswa/beranda');
    expect(await screen.findByRole('heading', { name: 'Login' }, { timeout: TIMEOUT })).toBeInTheDocument();
  });

  it('rute / mengarahkan mahasiswa ke beranda', async () => {
    sesiUji('mahasiswa');
    tampilkan('/');
    expect(await screen.findByText(/Apa yang ingin kamu pinjam/, {}, { timeout: TIMEOUT })).toBeInTheDocument();
  });

  it.each([
    ['/mahasiswa/beranda', /Apa yang ingin kamu pinjam/],
    ['/mahasiswa/katalog', /Fasilitas dan barang ditemukan|Tidak ada fasilitas/],
    ['/mahasiswa/fasilitas/2', /Jadwal peminjaman/],
    ['/mahasiswa/peminjaman', /Lihat detail|Tidak ada peminjaman aktif|Tidak ada pengajuan/],
    ['/mahasiswa/surat', /Permohonan saya/],
    ['/mahasiswa/kerusakan/1', /Peminjaman tidak ditemukan/],
    ['/mahasiswa/riwayat', /Riwayat peminjaman/],
    ['/mahasiswa/profil', /Email Kampus/],
  ])('rute mahasiswa %s terbuka tanpa not found', async (path, penanda) => {
    sesiUji('mahasiswa');
    tampilkan(path);
    const hasil = await screen.findAllByText(penanda, {}, { timeout: TIMEOUT });
    expect(hasil.length).toBeGreaterThan(0);
    expect(screen.queryByText(teksNotFound)).not.toBeInTheDocument();
  });

  it.each([
    ['/staf/dashboard', /Perlu Ditinjau/],
    ['/staf/unit', /Unit pengelola dan katalog awal/],
    ['/staf/permintaan', /Tidak ada permintaan|Tolak|Setuju/],
    ['/staf/surat', /Badan Anda tidak menerbitkan surat|Permohonan surat/],
    ['/staf/pengembalian', /Tidak ada barang|Ingatkan|Tandai Dikembalikan/],
    ['/staf/barang', /Tambah Barang/],
    ['/staf/profil', /Email Kampus/],
  ])('rute staf %s terbuka tanpa not found', async (path, penanda) => {
    sesiUji('staf');
    tampilkan(path);
    const hasil = await screen.findAllByText(penanda, {}, { timeout: TIMEOUT });
    expect(hasil.length).toBeGreaterThan(0);
    expect(screen.queryByText(teksNotFound)).not.toBeInTheDocument();
  });

  it('mahasiswa tidak bisa membuka halaman staf', async () => {
    sesiUji('mahasiswa');
    tampilkan('/staf/dashboard');
    expect(await screen.findByText(/Apa yang ingin kamu pinjam/, {}, { timeout: TIMEOUT })).toBeInTheDocument();
  });

  it('alamat tidak dikenal menampilkan halaman not found', async () => {
    sesiUji('mahasiswa');
    tampilkan('/alamat-ngawur');
    expect(await screen.findByText(teksNotFound, {}, { timeout: TIMEOUT })).toBeInTheDocument();
  });
});
