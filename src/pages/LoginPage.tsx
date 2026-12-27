import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import logoUbhinus from '../assets/logo-ubhinus.png';
import { PhoneFrame } from '../components/layout/PhoneFrame';
import { AUTH_STORAGE_KEY, type AuthSession } from '../utils/auth';
import { ApiError, api, pesanError } from '../services/api';

interface LoginResponse {
  token: string;
  user: { id: number; name: string; email: string; role: 'mahasiswa' | 'admin'; nim?: string; unit?: string };
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEmailError(null);
    setPasswordError(null);

    const trimmedInput = email.trim().toLowerCase();
    const hasPassword = Boolean(password.trim());

    if (!trimmedInput || !hasPassword) {
      if (!trimmedInput) {
        setEmailError('Email belum diisi.');
      }
      if (!hasPassword) {
        setPasswordError('Password belum diisi.');
      }
      return;
    }

    const trimmedEmail =
      trimmedInput === '251111012' ? '251111012@mhs.ubhinus.ac.id' : trimmedInput;

    try {
      // Verifikasi email dan password dilakukan server terhadap database.
      const { token, user } = await api.post<LoginResponse>('/auth/login', {
        email: trimmedEmail,
        password,
      });
      const session: AuthSession = {
        email: user.email,
        role: user.role === 'admin' ? 'staf' : 'mahasiswa',
        token,
        nama: user.name,
        nim: user.nim,
        unit: user.unit,
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      navigate(session.role === 'mahasiswa' ? '/mahasiswa/beranda' : '/staf/dashboard');
    } catch (err) {
      setPasswordError(
        err instanceof ApiError && err.status === 401 ? 'Email atau password salah.' : pesanError(err),
      );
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

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="sr-only">
                  Email
                </label>
                <div
                  className={`flex items-center rounded-lg border bg-white shadow-xs transition focus-within:ring-2 ${
                    emailError
                      ? 'border-red-500 focus-within:ring-red-200 focus-within:border-red-500'
                      : 'border-slate-200 focus-within:ring-blue-500/20 focus-within:border-blue-500'
                  }`}
                >
                  <div className="pl-3.5 flex items-center justify-center text-slate-500">
                    <User className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="Email"
                    autoComplete="email"
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'login-email-error' : undefined}
                    className="w-full px-3 py-3 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                </div>
                {emailError && (
                  <p id="login-email-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {emailError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  Kata sandi
                </label>
                <div
                  className={`flex items-center rounded-lg border bg-white shadow-xs transition focus-within:ring-2 ${
                    passwordError
                      ? 'border-red-500 focus-within:ring-red-200 focus-within:border-red-500'
                      : 'border-slate-200 focus-within:ring-blue-500/20 focus-within:border-blue-500'
                  }`}
                >
                  <div className="pl-3.5 flex items-center justify-center text-slate-500">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                    placeholder="Kata sandi"
                    autoComplete="current-password"
                    aria-invalid={Boolean(passwordError)}
                    aria-describedby={passwordError ? 'login-password-error' : undefined}
                    className="w-full px-3 py-3 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="pr-3.5 pl-2 py-3 flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p id="login-password-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {passwordError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full mt-2 bg-[#0d6efd] hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-2.5 rounded-md text-sm transition cursor-pointer"
              >
                Masuk
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowForgotInfo((prev) => !prev)}
                  className="text-xs font-medium text-[#0d6efd] hover:underline cursor-pointer"
                >
                  Lupa password?
                </button>
              </div>

              {showForgotInfo && (
                <p
                  role="status"
                  className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-slate-700 text-center"
                >
                  Silakan hubungi admin atau BAA kampus untuk melakukan reset password akun Anda.
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
};
