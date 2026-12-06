import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { LoginPage } from './LoginPage';

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/mahasiswa/beranda" element={<div>Halaman Beranda Mahasiswa</div>} />
        <Route path="/staf/dashboard" element={<div>Halaman Dashboard Staf</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('menampilkan elemen halaman login sesuai desain', () => {
    renderLogin();
    expect(screen.getByText('UBHINUS')).toBeInTheDocument();
    expect(screen.getByText('PEMINJAMAN SARANA DAN PRASARANA')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Halaman Login' })).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Email (@mhs.ubhinus.ac.id / @ubhinus.ac.id)'),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Kata sandi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeInTheDocument();
  });

  it('menampilkan pesan error jika email kosong', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Email wajib diisi.');
  });

  it('menampilkan pesan error jika domain email bukan mahasiswa atau staf', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(
      screen.getByPlaceholderText('Email (@mhs.ubhinus.ac.id / @ubhinus.ac.id)'),
      'user@gmail.com',
    );
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'rahasia123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Gunakan email @mhs.ubhinus.ac.id untuk mahasiswa atau @ubhinus.ac.id untuk staf.',
    );
  });

  it('menampilkan pesan error jika kata sandi kosong', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(
      screen.getByPlaceholderText('Email (@mhs.ubhinus.ac.id / @ubhinus.ac.id)'),
      'andrean@mhs.ubhinus.ac.id',
    );
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kata sandi wajib diisi.');
  });

  it('mengarahkan mahasiswa (@mhs.ubhinus.ac.id) ke beranda mahasiswa', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(
      screen.getByPlaceholderText('Email (@mhs.ubhinus.ac.id / @ubhinus.ac.id)'),
      'andrean@mhs.ubhinus.ac.id',
    );
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText('Halaman Beranda Mahasiswa')).toBeInTheDocument();
  });

  it('mengarahkan staf (@ubhinus.ac.id) ke dashboard staf', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(
      screen.getByPlaceholderText('Email (@mhs.ubhinus.ac.id / @ubhinus.ac.id)'),
      'admin.baa@ubhinus.ac.id',
    );
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText('Halaman Dashboard Staf')).toBeInTheDocument();
  });
});
