import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Unlock } from 'lucide-react';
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

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Email wajib diisi.');
      return;
    }

    const role = detectRoleFromEmail(trimmedEmail);
    if (!role) {
      setError('Gunakan email @mhs.ubhinus.ac.id untuk mahasiswa atau @ubhinus.ac.id untuk staf.');
      return;
    }

    if (!password.trim()) {
      setError('Kata sandi wajib diisi.');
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
    <div className="min-h-screen bg-gray-200">
      <div className="mx-auto flex min-h-screen w-full max-w-[420px] items-center justify-center bg-gray-100 px-4 shadow-sm">
        <div className="w-full bg-white rounded-xl shadow-md border border-slate-200 border-t-4 border-t-[#0d6efd] overflow-hidden">
          {/* Header Logo & Judul */}
          <div className="px-6 pt-7 pb-5 border-b border-slate-100 text-center">
            <div className="inline-flex flex-col items-start mx-auto">
              <div className="flex items-center gap-2.5">
                <span className="text-3xl font-extrabold tracking-tight text-[#1e3a8a] leading-none">
                  UBHINUS
                </span>
                <div className="h-8 w-px bg-[#1e3a8a]" aria-hidden="true" />
                <div className="text-left text-[10px] font-medium text-[#1e3a8a] leading-tight tracking-wide">
                  <div>UNIVERSITAS</div>
                  <div>BHINNEKA</div>
                  <div>NUSANTARA</div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#1e3a8a] mt-1 tracking-tight">
                d.h STIKI
              </span>
            </div>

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
    </div>
  );
};
