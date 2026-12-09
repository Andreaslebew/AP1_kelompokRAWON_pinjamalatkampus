import { useEffect, useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button, Card, FormField } from '../../components';
import { SelectField } from '../../components/FormField/SelectField';
import { FacilityIcon } from '../../components/FacilityIcon';
import { IconTile } from '../../components/IconTile';
import { NAMA_JENIS } from '../../components/LampiranList';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { DEMO_TODAY, formatTanggal, rentangJam } from '../../lib/schedule';
import { api, pesanError } from '../../services/api';
import { useAppData } from '../../store/useAppData';
import type { ItemStatus, JenisSurat, NewRequestInput } from '../../types';

type FormState = { date: string; start: string; end: string; purpose: string };

interface JadwalItem {
    id: number;
    date: string;
    start: string;
    end: string;
    stage: 'menunggu' | 'dipinjam' | 'tutup';
    alasan?: string;
}

/** Status yang membuat fasilitas belum bisa diajukan (sesuai aturan di server). */
const PESAN_TIDAK_BISA: Partial<Record<ItemStatus, string>> = {
    perawatan: 'Fasilitas sedang dalam perawatan sehingga belum bisa diajukan.',
    rusak: 'Fasilitas dalam kondisi rusak sehingga belum bisa diajukan.',
    hilang: 'Fasilitas berstatus hilang sehingga tidak bisa diajukan.',
};

export const DetailFasilitasMhs: FC = () => {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { facilities, units, suratSaya, submitRequest } = useAppData();

    const [form, setForm] = useState<FormState>({ date: DEMO_TODAY(), start: '09:00', end: '11:00', purpose: '' });
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormState, string>>>({});
    const [lampiran, setLampiran] = useState<Partial<Record<JenisSurat, string>>>({});
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [jadwal, setJadwal] = useState<JadwalItem[] | null>(null);
    const [jadwalError, setJadwalError] = useState<string | null>(null);

    useEffect(() => {
        let batal = false;
        api
            .get<JadwalItem[]>(`/sarana/${id}/jadwal`)
            .then((data) => {
                if (!batal) setJadwal(data);
            })
            .catch((e) => {
                if (!batal) setJadwalError(pesanError(e));
            });
        return () => {
            batal = true;
        };
    }, [id]);

    const facility = facilities.find((f) => f.id === id);

    if (!facility) {
        return (
            <div className="flex flex-col gap-3 px-4 py-6">
                <p className="text-body">Fasilitas tidak ditemukan.</p>
                <Link to="/mahasiswa/katalog" className="font-semibold text-primary">
                    Kembali ke katalog
                </Link>
            </div>
        );
    }

    const pesanTidakBisa = PESAN_TIDAK_BISA[facility.status];
    const unit = units.find((u) => u.code === facility.unit);
    const unitName = unit?.name ?? facility.unit;
    // Surat yang wajib dilampirkan ditentukan badan pengelola di database.
    const syaratSurat = unit?.syaratSurat ?? [];

    const ubah = (key: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) => {
        setError(null);
        setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
        setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

    const pilihSurat = (jenis: JenisSurat) => (e: ChangeEvent<HTMLSelectElement>) => {
        setError(null);
        setLampiran((prev) => ({ ...prev, [jenis]: e.target.value }));
    };

    const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const nextErrors: Partial<Record<keyof FormState, string>> = {};
        if (!form.date.trim()) nextErrors.date = 'Tanggal belum diisi.';
        if (!form.start.trim()) nextErrors.start = 'Jam mulai belum diisi.';
        if (!form.end.trim()) {
            nextErrors.end = 'Jam selesai belum diisi.';
        } else if (form.start.trim() && form.end <= form.start) {
            nextErrors.end = 'Jam selesai harus lebih dari jam mulai.';
        }
        if (!form.purpose.trim()) nextErrors.purpose = 'Keperluan belum diisi.';
        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            setError(null);
            return;
        }
        const suratKurang = syaratSurat.find((jenis) => !lampiran[jenis]);
        if (suratKurang) {
            setError(`Pilih surat persetujuan ${NAMA_JENIS[suratKurang]} terlebih dahulu. Jika belum ada, ajukan di menu Surat.`);
            return;
        }

        const dipilih = Object.fromEntries(
            Object.entries(lampiran)
                .filter(([, nilai]) => nilai)
                .map(([jenis, nilai]) => [jenis, Number(nilai)]),
        ) as NewRequestInput['lampiran'];

        setBusy(true);
        const hasil = await submitRequest({ facilityId: facility.id, ...form, lampiran: dipilih });
        setBusy(false);
        if (!hasil.ok) {
            setError(hasil.error);
            return;
        }
        navigate('/mahasiswa/peminjaman', { state: { diajukan: hasil.id } });
    };

    return (
        <div className="flex flex-col gap-6 px-4 pb-6">
            <header className="flex items-center gap-3 pt-6">
                <Link to="/mahasiswa/katalog" aria-label="Kembali" className="flex size-10 items-center justify-center rounded-lg hover:bg-gray-200">
                    <ChevronLeft className="size-6" aria-hidden />
                </Link>
                <h1 className="text-h4 font-bold">Detail</h1>
            </header>

            <Card className="flex flex-col gap-4">
                <div className="flex items-start gap-3">
                    <IconTile tone="primary">
                        <FacilityIcon icon={facility.icon} />
                    </IconTile>
                    <div className="min-w-0 flex-1">
                        <p className="text-caption font-semibold text-gray-500">
                            {facility.unit} · {unitName}
                        </p>
                        <h2 className="text-h4 font-bold">{facility.name}</h2>
                        <p className="text-body text-gray-500">{facility.location}</p>
                    </div>
                </div>
                {facility.deskripsi && <p className="text-body text-gray-600">{facility.deskripsi}</p>}
                <div className="flex items-center justify-between">
                    <span className="text-body text-gray-500">Status</span>
                    <StatusBadge status={facility.status} />
                </div>
            </Card>

            <section aria-labelledby="jadwal" className="flex flex-col gap-3">
                <h2 id="jadwal" className="text-h5 font-semibold">
                    Jadwal peminjaman
                </h2>
                {jadwalError && (
                    <p role="alert" className="text-caption text-danger">
                        {jadwalError}
                    </p>
                )}
                {!jadwal && !jadwalError && <p className="text-body text-gray-500">Memuat jadwal…</p>}
                {jadwal?.length === 0 && <p className="text-body text-gray-500">Belum ada jadwal peminjaman.</p>}
                {jadwal?.map((j) => (
                    <Card key={`${j.stage}-${j.id}`} className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-body">
                                {formatTanggal(j.date)} · <span className="font-semibold">{rentangJam(j.start, j.end)}</span>
                            </p>
                            {j.alasan && <p className="text-caption text-gray-500">{j.alasan}</p>}
                        </div>
                        {j.stage === 'tutup' ? (
                            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-caption font-semibold text-gray-600">Ditutup</span>
                        ) : (
                            <StatusBadge status={j.stage === 'menunggu' ? 'menunggu' : 'dipinjam'} />
                        )}
                    </Card>
                ))}
            </section>

            <section aria-labelledby="ajukan" className="flex flex-col gap-3">
                <h2 id="ajukan" className="text-h5 font-semibold">
                    Ajukan peminjaman
                </h2>
                <Card className="flex flex-col gap-4">
                    {pesanTidakBisa && <p className="rounded-lg bg-warning-tint p-3 text-caption text-warning">{pesanTidakBisa}</p>}
                    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
                        <FormField
                            label="Tanggal"
                            type="date"
                            min={DEMO_TODAY()}
                            value={form.date}
                            onChange={ubah('date')}
                            error={fieldErrors.date}
                            required
                            disabled={!!pesanTidakBisa}
                        />
                        <div className="grid grid-cols-2 gap-3">
                            <FormField label="Jam mulai" type="time" value={form.start} onChange={ubah('start')} error={fieldErrors.start} required disabled={!!pesanTidakBisa} />
                            <FormField label="Jam selesai" type="time" value={form.end} onChange={ubah('end')} error={fieldErrors.end} required disabled={!!pesanTidakBisa} />
                        </div>
                        <FormField
                            label="Keperluan"
                            placeholder="Contoh: Pemrograman Web I"
                            value={form.purpose}
                            onChange={ubah('purpose')}
                            error={fieldErrors.purpose}
                            disabled={!!pesanTidakBisa}
                        />

                        {syaratSurat.map((jenis) => {
                            const pilihan = suratSaya.filter((s) => s.jenis === jenis);
                            return (
                                <SelectField
                                    key={jenis}
                                    label={`Surat persetujuan ${NAMA_JENIS[jenis]}`}
                                    value={lampiran[jenis] ?? ''}
                                    onChange={pilihSurat(jenis)}
                                    required
                                    disabled={!!pesanTidakBisa}
                                    helperText={pilihan.length === 0 ? `Belum ada surat ${NAMA_JENIS[jenis]}. Ajukan dulu di menu Surat.` : undefined}
                                >
                                    <option value="">Pilih nomor surat</option>
                                    {pilihan.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.nomorSurat} · {s.namaKegiatan}
                                        </option>
                                    ))}
                                </SelectField>
                            );
                        })}
                        {syaratSurat.length > 0 && (
                            <Link to="/mahasiswa/surat" className="text-caption font-semibold text-primary">
                                Ajukan surat persetujuan →
                            </Link>
                        )}

                        {error && (
                            <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">
                                {error}
                            </p>
                        )}
                        <Button type="submit" fullWidth disabled={!!pesanTidakBisa || busy}>
                            Ajukan Peminjaman
                        </Button>
                    </form>
                </Card>
            </section>
        </div>
    );
};

