import { useState, type FC } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { clearAuthSession, getAuthSession } from '../utils/auth';
import { api } from '../services/api';

export const ProfilPage: FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getAuthSession();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isStaf = location.pathname.startsWith('/staf');
  const namaPanggilan = isStaf ? 'STAF' : 'ANDREAN';
  const namaLengkap = isStaf ? 'STAF SARANA & PRASARANA' : 'ANDREAN SATRIA BAGASKARA';
  const nomorIndukLabel = isStaf ? 'NIP / ID Staf' : 'NRP';
  const nomorIndukValue = isStaf ? '199004152020' : '251111012';
  const roleLabel = isStaf ? 'Staf' : 'Mahasiswa';
  const emailKampus =
    session && session.role === (isStaf ? 'staf' : 'mahasiswa')
      ? session.email
      : isStaf
        ? 'staf@ubhinus.ac.id'
        : '251111012@mhs.ubhinus.ac.id';

  const handleLogout = () => {
    // Sesi di server dicabut; kegagalan jaringan tidak menghalangi keluar dari aplikasi.
    void api.post('/auth/logout').catch(() => undefined);
    clearAuthSession();
    navigate('/login');
  };

  return (
    <div className="px-4 py-4">
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {/* Header Profil */}
        <div className="flex items-center gap-4 border-b border-gray-100 p-5">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <User className="size-6" aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-gray-900">{namaPanggilan}</h1>
            <span className="mt-1 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
              {roleLabel}
            </span>
          </div>
        </div>

        {/* Detail Informasi */}
        <div className="space-y-4 border-b border-gray-100 p-5">
          <div>
            <p className="text-xs text-gray-500">Nama Lengkap</p>
            <p className="mt-0.5 text-sm font-bold text-gray-900">{namaLengkap}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500">{nomorIndukLabel}</p>
            <p className="mt-0.5 text-sm font-bold text-gray-900">{nomorIndukValue}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Email Kampus</p>
            <p className="mt-0.5 break-all text-sm font-bold text-gray-900">{emailKampus}</p>
          </div>
        </div>

        {/* Tombol Keluar */}
        <div className="flex justify-start px-5 py-4">
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
          >
            <LogOut className="size-4" aria-hidden />
            Keluar
          </button>
        </div>
      </div>

      {showLogoutConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-[320px] rounded-xl bg-white p-5 shadow-xl">
            <h2 id="logout-confirm-title" className="text-base font-bold text-gray-900">
              Yakin ingin keluar?
            </h2>
            <p className="mt-1.5 text-sm text-gray-600">
              Anda perlu masuk kembali untuk mengakses akun Anda.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="cursor-pointer rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
