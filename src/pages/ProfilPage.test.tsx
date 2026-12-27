import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { ProfilPage } from './ProfilPage';
import { AUTH_STORAGE_KEY } from '../utils/auth';

function renderProfil(path = '/mahasiswa/profil') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/mahasiswa/profil" element={<ProfilPage />} />
        <Route path="/staf/profil" element={<ProfilPage />} />
        <Route path="/login" element={<div>Halaman Login Target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProfilPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('menampilkan profil mahasiswa sesuai desain', () => {
    renderProfil('/mahasiswa/profil');
    expect(screen.getByRole('heading', { name: 'ANDREAN' })).toBeInTheDocument();
    expect(screen.getByText('ANDREAN SATRIA BAGASKARA')).toBeInTheDocument();
    expect(screen.getByText('Mahasiswa')).toBeInTheDocument();
    expect(screen.queryByText('NRP')).not.toBeInTheDocument();
    expect(screen.getByText('251111012@mhs.ubhinus.ac.id')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keluar/i })).toBeInTheDocument();
  });

  it('menampilkan email dari sesi login jika tersedia', () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ email: 'jovan@mhs.ubhinus.ac.id', role: 'mahasiswa', token: 't-mhs', nama: 'Jovan' }),
    );
    renderProfil('/mahasiswa/profil');
    expect(screen.getByText('jovan@mhs.ubhinus.ac.id')).toBeInTheDocument();
  });

  it('menampilkan profil staf pada rute /staf/profil', () => {
    renderProfil('/staf/profil');
    expect(screen.getByText('Staf')).toBeInTheDocument();
    expect(screen.queryByText('NIP / ID Staf')).not.toBeInTheDocument();
    expect(screen.getByText('staf@ubhinus.ac.id')).toBeInTheDocument();
  });

  it('menampilkan konfirmasi sebelum keluar dan batal menutup dialog', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ email: 'jovan@mhs.ubhinus.ac.id', role: 'mahasiswa', token: 't-mhs', nama: 'Jovan' }),
    );
    renderProfil('/mahasiswa/profil');
    await user.click(screen.getByRole('button', { name: /Keluar/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Yakin ingin keluar?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).not.toBeNull();
  });

  it('menghapus sesi dan mengarahkan ke /login saat konfirmasi Ya, Keluar diklik', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ email: 'jovan@mhs.ubhinus.ac.id', role: 'mahasiswa', token: 't-mhs', nama: 'Jovan' }),
    );
    renderProfil('/mahasiswa/profil');
    await user.click(screen.getByRole('button', { name: /Keluar/i }));
    await user.click(screen.getByRole('button', { name: 'Ya, Keluar' }));
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(screen.getByText('Halaman Login Target')).toBeInTheDocument();
  });
});
