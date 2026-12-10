import { lazy, Suspense, type FC } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AppDataProvider } from './store/AppDataProvider';
import { getAuthSession, type UserRole } from './utils/auth';

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ProfilPage = lazy(() =>
  import('./pages/ProfilPage').then((m) => ({ default: m.ProfilPage })),
);
const BerandaMhs = lazy(() =>
  import('./pages/mahasiswa/BerandaMhs').then((m) => ({ default: m.BerandaMhs })),
);
const KatalogMhs = lazy(() =>
  import('./pages/mahasiswa/KatalogMhs').then((m) => ({ default: m.KatalogMhs })),
);
const DetailFasilitasMhs = lazy(() =>
  import('./pages/mahasiswa/DetailFasilitasMhs').then((m) => ({ default: m.DetailFasilitasMhs })),
);
const PeminjamanMhs = lazy(() =>
  import('./pages/mahasiswa/PeminjamanMhs').then((m) => ({ default: m.PeminjamanMhs })),
);
const RiwayatMhs = lazy(() =>
  import('./pages/mahasiswa/RiwayatMhs').then((m) => ({ default: m.RiwayatMhs })),
);
const SuratMhs = lazy(() =>
  import('./pages/mahasiswa/SuratMhs').then((m) => ({ default: m.SuratMhs })),
);
const LaporKerusakanMhs = lazy(() =>
  import('./pages/mahasiswa/LaporKerusakanMhs').then((m) => ({ default: m.LaporKerusakanMhs })),
);

const DashboardStaf = lazy(() =>
  import('./pages/staf/DashboardStaf').then((m) => ({ default: m.DashboardStaf })),
);
const UnitStaf = lazy(() =>
  import('./pages/staf/UnitStaf').then((m) => ({ default: m.UnitStaf })),
);
const PermintaanStaf = lazy(() =>
  import('./pages/staf/PermintaanStaf').then((m) => ({ default: m.PermintaanStaf })),
);
const SuratStaf = lazy(() =>
  import('./pages/staf/SuratStaf').then((m) => ({ default: m.SuratStaf })),
);
const PengembalianStaf = lazy(() =>
  import('./pages/staf/PengembalianStaf').then((m) => ({ default: m.PengembalianStaf })),
);
const BarangStaf = lazy(() =>
  import('./pages/staf/BarangStaf').then((m) => ({ default: m.BarangStaf })),
);

const NotFound = lazy(() =>
  import('./pages/NotFound').then((m) => ({ default: m.NotFound })),
);

const PageFallback: FC = () => (
  <p role="status" className="px-4 py-6 text-body text-gray-500">
    Memuat halaman…
  </p>
);

/** Rute di dalam hanya bisa dibuka setelah login. */
const RequireAuth: FC = () =>
  getAuthSession() ? <Outlet /> : <Navigate to="/login" replace />;

/** Rute hanya untuk peran tertentu; peran lain dialihkan ke halamannya sendiri. */
const RequireRole: FC<{ role: UserRole }> = ({ role }) => {
  const session = getAuthSession();
  if (session?.role === role) return <Outlet />;
  return <Navigate to={beranda(session?.role)} replace />;
};

const beranda = (role?: UserRole) => (role === 'staf' ? '/staf/dashboard' : '/mahasiswa/beranda');

const HomeRedirect: FC = () => <Navigate to={beranda(getAuthSession()?.role)} replace />;

/** Data dan tata letak bersama; data hanya diambil setelah login. */
const ProtectedLayout: FC = () => (
  <AppDataProvider>
    <AppLayout>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
    </AppLayout>
  </AppDataProvider>
);

export const App: FC = () => (
  <Suspense fallback={<PageFallback />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<ProtectedLayout />}>
          <Route path="/" element={<HomeRedirect />} />

          <Route element={<RequireRole role="mahasiswa" />}>
            <Route path="/mahasiswa/beranda" element={<BerandaMhs />} />
            <Route path="/mahasiswa/katalog" element={<KatalogMhs />} />
            <Route path="/mahasiswa/fasilitas/:id" element={<DetailFasilitasMhs />} />
            <Route path="/mahasiswa/peminjaman" element={<PeminjamanMhs />} />
            <Route path="/mahasiswa/surat" element={<SuratMhs />} />
            <Route path="/mahasiswa/kerusakan/:id" element={<LaporKerusakanMhs />} />
            <Route path="/mahasiswa/riwayat" element={<RiwayatMhs />} />
            <Route path="/mahasiswa/profil" element={<ProfilPage />} />
          </Route>

          <Route element={<RequireRole role="staf" />}>
            <Route path="/staf/dashboard" element={<DashboardStaf />} />
            <Route path="/staf/unit" element={<UnitStaf />} />
            <Route path="/staf/permintaan" element={<PermintaanStaf />} />
            <Route path="/staf/surat" element={<SuratStaf />} />
            <Route path="/staf/pengembalian" element={<PengembalianStaf />} />
            <Route path="/staf/barang" element={<BarangStaf />} />
            <Route path="/staf/profil" element={<ProfilPage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  </Suspense>
);

export default App;
