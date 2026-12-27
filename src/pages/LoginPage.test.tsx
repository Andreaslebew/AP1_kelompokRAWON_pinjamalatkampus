import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { LoginPage } from './LoginPage';
import { pasangFetch } from '../test/fakeApi';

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
    pasangFetch();
  });

  it('menampilkan elemen halaman login sesuai desain', () => {
    renderLogin();
    expect(screen.getByAltText(/UBHINUS/i)).toBeInTheDocument();
    expect(screen.getByText('PEMINJAMAN SARANA DAN PRASARANA')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Halaman Login' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Kata sandi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lupa password?' })).toBeInTheDocument();
  });

  it('menampilkan informasi bantuan saat tombol Lupa password? diklik', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Lupa password?' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Silakan hubungi admin atau BAA kampus untuk melakukan reset password akun Anda.',
    );
  });

  it('dapat menampilkan dan menyembunyikan kata sandi yang dimasukkan', async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByPlaceholderText('Kata sandi');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.type(passwordInput, 'rahasia123');
    const toggleButton = screen.getByRole('button', { name: 'Tampilkan kata sandi' });
    expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(passwordInput).toHaveValue('rahasia123');
    expect(screen.getByRole('button', { name: 'Sembunyikan kata sandi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Sembunyikan kata sandi' }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('menampilkan pesan error di bawah masing-masing kolom jika email dan password belum diisi', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent('Email belum diisi.');
    expect(alerts[1]).toHaveTextContent('Password belum diisi.');
  });

  it('menampilkan pesan error jika domain email bukan mahasiswa atau staf', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByPlaceholderText('Email'), 'user@gmail.com');
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'rahasia123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Email atau password salah.');
  });

  it('menampilkan pesan error jika kata sandi kosong', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByPlaceholderText('Email'), '251111012@mhs.ubhinus.ac.id');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Password belum diisi.');
  });

  it('menampilkan pesan error jika NIM tidak dikenali sebagai email kampus', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByPlaceholderText('Email'), '999999999');
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'rahasia');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Email atau password salah.');
  });

  it('mengarahkan mahasiswa (251111012@mhs.ubhinus.ac.id) ke beranda mahasiswa', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByPlaceholderText('Email'), '251111012@mhs.ubhinus.ac.id');
    await user.type(screen.getByPlaceholderText('Kata sandi'), '123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText('Halaman Beranda Mahasiswa')).toBeInTheDocument();
  });

  it('mengarahkan mahasiswa jika memasukkan 251111012 dengan kata sandi terisi', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByPlaceholderText('Email'), '251111012');
    await user.type(screen.getByPlaceholderText('Kata sandi'), '123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText('Halaman Beranda Mahasiswa')).toBeInTheDocument();
  });

  it('mengarahkan staf (@ubhinus.ac.id) ke dashboard staf', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(
      screen.getByPlaceholderText('Email'),
      'admin.baa@ubhinus.ac.id',
    );
    await user.type(screen.getByPlaceholderText('Kata sandi'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText('Halaman Dashboard Staf')).toBeInTheDocument();
  });
});
