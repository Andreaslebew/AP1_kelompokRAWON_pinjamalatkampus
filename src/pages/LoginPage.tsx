import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Unlock } from 'lucide-react';
import logoUbhinus from '../assets/logo-ubhinus.png';
import { PhoneFrame } from '../components/layout/PhoneFrame';
import { AUTH_STORAGE_KEY, detectRoleFromEmail, type AuthSession } from '../utils/auth';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedInput = email.trim().toLowerCase();
    if (!trimmedInput) {
      setError('Email wajib diisi.');
      return;
    }

    const trimmedEmail =
      trimmedInput === '251111012' ? '251111012@mhs.ubhinus.ac.id' : trimmedInput;

    const role = detectRoleFromEmail(trimmedEmail);
    if (!role) {
      setError('Gunakan email @mhs.ubhinus.ac.id untuk mahasiswa atau @ubhinus.ac.id untuk staf.');
      return;
    }

    if (!password.trim()) {
      setError('Kata sandi wajib diisi.');
      return;
    }

    if (trimmedEmail === '251111012@mhs.ubhinus.ac.id' && password !== '123') {
      setError('Kata sandi salah.');
      return;
    }

    const session: AuthSession = { email: trimmedEmail, role };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));

    if (role === 'mahasiswa') {
      navigate('/mahasiswa/beranda');
    } else {
      navigate('/staf/dashboard');
    }
  };

  return (
    <PhoneFrame>
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-full bg-white rounded-xl shadow-md border border-slate-200 border-t-4 border-t-[#0d6efd] overflow-hidden">
          {/* Header Logo & Judul */}
          <div className="px-6 pt-7 pb-5 border-b border-slate-100 text-center">
            <img
              src={logoUbhinus}
              alt="UBHINUS - Universitas Bhinneka Nusantara d.h STIKI"
              className="mx-auto h-16 w-auto object-contain"
            />

            <h1 className="mt-4 text-xs font-bold tracking-wide text-slate-900 uppercase">
              PEMINJAMAN SARANA DAN PRASARANA
            </h1>
          </div>

          {/* Form Login */}
          <div className="px-6 py-6">
            <h2 className="text-base font-bold text-slate-900 text-center mb-5">Halaman Login</h2>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-md bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="sr-only">
                  Email
                </label>
                <div className="flex items-stretch border border-slate-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 bg-white">
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    autoComplete="email"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  <div className="bg-slate-50 border-l border-slate-300 px-3.5 flex items-center justify-center text-slate-500">
                    <User className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  Kata sandi
                </label>
                <div className="flex items-stretch border border-slate-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 bg-white">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kata sandi"
                    autoComplete="current-password"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="bg-slate-50 border-l border-slate-300 px-3.5 flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <Unlock className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-2 bg-[#0d6efd] hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-2.5 rounded-md text-sm transition cursor-pointer"
              >
                Masuk
              </button>
            </form>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
};
