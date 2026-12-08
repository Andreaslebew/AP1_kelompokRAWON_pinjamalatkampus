import { useState, type FC, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button, Card, FileField, TextAreaField } from '../../components';
import { bacaBerkas, pesanError } from '../../services/api';
import { useAppData } from '../../store/useAppData';

export const LaporKerusakanMhs: FC = () => {
  const { id = '' } = useParams();
  const { requests, facilities, reportDamage } = useAppData();
  const [deskripsi, setDeskripsi] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [terkirim, setTerkirim] = useState(false);
  const [busy, setBusy] = useState(false);

  const peminjaman = requests.find((r) => r.id === id);
  const facility = facilities.find((f) => f.id === peminjaman?.facilityId);
  const bisaDilapor = peminjaman?.stage === 'dipinjam' || peminjaman?.stage === 'dikembalikan';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!peminjaman) return;
    if (!deskripsi.trim()) {
      setError('Deskripsi kerusakan wajib diisi.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const fotoData = foto ? await bacaBerkas(foto) : undefined;
      const hasil = await reportDamage(peminjaman.id, { deskripsi: deskripsi.trim(), foto: fotoData });
      if (!hasil.ok) {
        setError(hasil.error);
      } else {
        setTerkirim(true);
      }
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 px-4 pb-6">
      <header className="flex items-center gap-3 pt-6">
        <Link to="/mahasiswa/peminjaman" aria-label="Kembali" className="flex size-10 items-center justify-center rounded-lg hover:bg-gray-200">
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
        <h1 className="text-h4 font-bold">Lapor kerusakan</h1>
      </header>

      {!peminjaman || !facility ? (
        <p className="text-body">Peminjaman tidak ditemukan.</p>
      ) : !bisaDilapor ? (
        <p className="rounded-lg bg-warning-tint p-3 text-caption text-warning">
          Laporan hanya bisa dibuat untuk peminjaman yang sudah dikonfirmasi atau selesai.
        </p>
      ) : terkirim ? (
        <div role="status" className="rounded-lg border border-success bg-success-tint p-4">
          <p className="text-body font-semibold text-success">Laporan berhasil dikirim</p>
          <p className="text-caption text-gray-600">Admin {facility.unit} akan menindaklanjuti laporanmu.</p>
        </div>
      ) : (
        <Card>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <p className="text-body text-gray-600">
              Kerusakan pada <span className="font-semibold">{facility.name}</span>
            </p>
            <TextAreaField
              label="Deskripsi kerusakan"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan bagian yang rusak"
              required
            />
            <FileField label="Foto kerusakan" accept="image/png,image/jpeg,image/webp" onFile={setFoto} />
            {error && (
              <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">
                {error}
              </p>
            )}
            <Button type="submit" fullWidth disabled={busy}>
              Kirim laporan
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
};
