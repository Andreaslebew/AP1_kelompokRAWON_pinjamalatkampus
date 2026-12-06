import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HeaderNav } from './components/HeaderNav';

// Beranda tetap dimuat langsung karena halaman pertama yang dibuka
import { BerandaMhs } from './pages/mahasiswa/BerandaMhs';
import { LoginPage } from './pages/LoginPage';
import { NotFound } from './pages/NotFound';

// Halaman lain dimuat saat rutenya dibuka (code splitting)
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

const DashboardStaf = lazy(() =>
  import('./pages/staf/DashboardStaf').then((m) => ({ default: m.DashboardStaf })),
);
const UnitStaf = lazy(() =>
  import('./pages/staf/UnitStaf').then((m) => ({ default: m.UnitStaf })),
);
const PermintaanStaf = lazy(() =>
  import('./pages/staf/PermintaanStaf').then((m) => ({ default: m.PermintaanStaf })),
);
const PengembalianStaf = lazy(() =>
  import('./pages/staf/PengembalianStaf').then((m) => ({ default: m.PengembalianStaf })),
);
const BarangStaf = lazy(() =>
  import('./pages/staf/BarangStaf').then((m) => ({ default: m.BarangStaf })),
);

export const App: React.FC = () => {
  const location = useLocation();
  const isLoginPage = location.pathname === '/login';

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b]">
      {!isLoginPage && <HeaderNav />}
      <main>
        <Suspense
          fallback={<div className="p-6 text-sm text-slate-500">Memuat halaman...</div>}
        >
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />

            <Route path="/mahasiswa/beranda" element={<BerandaMhs />} />
            <Route path="/mahasiswa/katalog" element={<KatalogMhs />} />
            <Route path="/mahasiswa/fasilitas/:id" element={<DetailFasilitasMhs />} />
            <Route path="/mahasiswa/peminjaman" element={<PeminjamanMhs />} />
            <Route path="/mahasiswa/riwayat" element={<RiwayatMhs />} />

            <Route path="/staf/dashboard" element={<DashboardStaf />} />
            <Route path="/staf/unit" element={<UnitStaf />} />
            <Route path="/staf/permintaan" element={<PermintaanStaf />} />
            <Route path="/staf/pengembalian" element={<PengembalianStaf />} />
            <Route path="/staf/barang" element={<BarangStaf />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
};

export default App;