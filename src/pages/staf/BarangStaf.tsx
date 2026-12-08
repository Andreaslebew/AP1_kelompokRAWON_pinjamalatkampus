import { useEffect, useState, type FC, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FacilityIcon } from '../../components/FacilityIcon';
import { FormField } from '../../components/FormField/FormField';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { formatTanggal, hariIni, rentangJam } from '../../lib/schedule';
import { api, pesanError, type Hasil } from '../../services/api';
import { useAppData } from '../../store/useAppData';
import type { Facility, FacilityIconKey, ItemStatus, SaranaInput } from '../../types';

const STATUS_LABEL: Record<Exclude<ItemStatus, 'dipinjam'>, string> = {
    tersedia: 'Tersedia',
    perawatan: 'Perawatan',
    rusak: 'Rusak',
    hilang: 'Hilang',
};

const IKON: { value: FacilityIconKey; label: string }[] = [
    { value: 'door', label: 'Ruangan' },
    { value: 'monitor', label: 'Komputer / layar' },
    { value: 'projector', label: 'Proyektor' },
    { value: 'camera', label: 'Kamera' },
    { value: 'palette', label: 'Studio kreatif' },
    { value: 'dumbbell', label: 'Olahraga' },
];

interface Closure { id: number; date: string; start: string; end: string; alasan?: string; stage: string }

/** Form tambah/ubah barang. Elektronik memakai merk & spesifikasi; inventaris memakai jumlah stok. */
const BarangForm: FC<{ awal?: Facility; unit: string; onSubmit: (input: SaranaInput) => Promise<Hasil>; onBatal: () => void }> = ({ awal, onSubmit, onBatal }) => {
    const [name, setName] = useState(awal?.name ?? '');
    const [jenis, setJenis] = useState<'elektronik' | 'inventaris'>(awal?.jenis ?? 'inventaris');
    const [icon, setIcon] = useState<FacilityIconKey>(awal?.icon ?? 'door');
    const [location, setLocation] = useState(awal?.location ?? '');
    const [kondisi, setKondisi] = useState(awal?.kondisi ?? 'baik');
    const [merk, setMerk] = useState(awal?.merk ?? '');
    const [spesifikasi, setSpesifikasi] = useState(awal?.spesifikasi ?? '');
    const [jumlahStok, setJumlahStok] = useState(String(awal?.jumlahStok ?? 1));
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !location.trim()) {
            setError('Nama dan lokasi wajib diisi.');
            return;
        }
        setBusy(true);
        setError(null);
        const hasil = await onSubmit({
            name: name.trim(), jenis, icon, location: location.trim(), kondisi: kondisi.trim() || 'baik',
            ...(jenis === 'elektronik' ? { merk: merk.trim() || undefined, spesifikasi: spesifikasi.trim() || undefined } : { jumlahStok: Number(jumlahStok) }),
        });
        setBusy(false);
        if (!hasil.ok) setError(hasil.error);
    };

    return (
        <Card>
            <form onSubmit={submit} noValidate className="flex flex-col gap-3">
                <h2 className="text-h5 font-semibold">{awal ? `Ubah ${awal.name}` : 'Tambah barang'}</h2>
                <FormField label="Nama" value={name} onChange={(e) => setName(e.target.value)} required />
                <label className="flex flex-col gap-1 text-sm font-semibold text-gray-800">
                    Jenis
                    <select value={jenis} onChange={(e) => setJenis(e.target.value as 'elektronik' | 'inventaris')} className="h-10 rounded-lg border border-gray-200 bg-white px-3 font-normal">
                        <option value="inventaris">Inventaris / ruangan</option>
                        <option value="elektronik">Elektronik</option>
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold text-gray-800">
                    Ikon
                    <select value={icon} onChange={(e) => setIcon(e.target.value as FacilityIconKey)} className="h-10 rounded-lg border border-gray-200 bg-white px-3 font-normal">
                        {IKON.map((i) => (
                            <option key={i.value} value={i.value}>{i.label}</option>
                        ))}
                    </select>
                </label>
                <FormField label="Lokasi" value={location} onChange={(e) => setLocation(e.target.value)} required />
                <FormField label="Kondisi" value={kondisi} onChange={(e) => setKondisi(e.target.value)} />
                {jenis === 'elektronik' ? (
                    <>
                        <FormField label="Merk" value={merk} onChange={(e) => setMerk(e.target.value)} />
                        <FormField label="Spesifikasi" value={spesifikasi} onChange={(e) => setSpesifikasi(e.target.value)} />
                    </>
                ) : (
                    <FormField label="Jumlah stok" type="number" min={0} value={jumlahStok} onChange={(e) => setJumlahStok(e.target.value)} />
                )}
                {error && <p role="alert" className="text-caption text-danger">{error}</p>}
                <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" disabled={busy} onClick={onBatal}>Batal</Button>
                    <Button type="submit" disabled={busy}>Simpan</Button>
                </div>
            </form>
        </Card>
    );
};

/** Jadwal tutup: menutup sarana pada rentang waktu tertentu. */
const JadwalTutup: FC<{ facility: Facility; onChanged: () => void }> = ({ facility, onChanged }) => {
    const { addClosure, removeClosure } = useAppData();
    const [daftar, setDaftar] = useState<Closure[] | null>(null);
    const [tanggal, setTanggal] = useState(hariIni());
    const [mulai, setMulai] = useState('08:00');
    const [selesai, setSelesai] = useState('17:00');
    const [alasan, setAlasan] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [versi, setVersi] = useState(0);

    useEffect(() => {
        let batal = false;
        api.get<Closure[]>(`/sarana/${facility.id}/jadwal`)
            .then((data) => { if (!batal) setDaftar(data.filter((j) => j.stage === 'tutup')); })
            .catch((e) => { if (!batal) setError(pesanError(e)); });
        return () => { batal = true; };
    }, [facility.id, versi]);

    const tambah = async (e: FormEvent) => {
        e.preventDefault();
        if (!alasan.trim()) { setError('Alasan penutupan wajib diisi.'); return; }
        const hasil = await addClosure(facility.id, { date: tanggal, start: mulai, end: selesai, alasan: alasan.trim() });
        if (!hasil.ok) { setError(hasil.error); return; }
        setAlasan('');
        setError(null);
        setVersi((v) => v + 1);
        onChanged();
    };

    const hapus = async (id: number) => {
        const hasil = await removeClosure(facility.id, id);
        if (!hasil.ok) { setError(hasil.error); return; }
        setVersi((v) => v + 1);
    };

    return (
        <Card className="flex flex-col gap-3">
            <h2 className="text-h5 font-semibold">Jadwal tutup · {facility.name}</h2>
            {daftar?.length === 0 && <p className="text-body text-gray-500">Belum ada jadwal tutup.</p>}
            <ul className="flex flex-col gap-2">
                {daftar?.map((j) => (
                    <li key={j.id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-100 p-3">
                        <div>
                            <p className="text-body font-semibold">{formatTanggal(j.date)} · {rentangJam(j.start, j.end)}</p>
                            <p className="text-caption text-gray-500">{j.alasan}</p>
                        </div>
                        <Button variant="secondary" onClick={() => hapus(j.id)}>Hapus</Button>
                    </li>
                ))}
            </ul>
            <form onSubmit={tambah} noValidate className="flex flex-col gap-3">
                <FormField label="Tanggal" type="date" min={hariIni()} value={tanggal} onChange={(e) => setTanggal(e.target.value)} required />
                <div className="grid grid-cols-2 gap-3">
                    <FormField label="Jam mulai" type="time" value={mulai} onChange={(e) => setMulai(e.target.value)} required />
                    <FormField label="Jam selesai" type="time" value={selesai} onChange={(e) => setSelesai(e.target.value)} required />
                </div>
                <FormField label="Alasan" value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: servis berkala" required />
                {error && <p role="alert" className="text-caption text-danger">{error}</p>}
                <Button type="submit">Tutup pada jadwal ini</Button>
            </form>
        </Card>
    );
};

/** Pengelolaan data sarana milik badan admin: status, tambah, ubah, hapus, dan jadwal tutup. */
export const BarangStaf: FC = () => {
    const { facilities, me, setItemStatus, saveFacility, deleteFacility } = useAppData();
    const [query, setQuery] = useState('');
    const [panel, setPanel] = useState<{ mode: 'tambah' } | { mode: 'ubah' | 'jadwal' | 'hapus'; id: string } | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const q = query.trim().toLowerCase();
    const milik = facilities.filter((f) => f.unit === me.unit && (!q || f.name.toLowerCase().includes(q)));
    const aktif = (mode: 'ubah' | 'jadwal' | 'hapus', id: string) => panel !== null && 'id' in panel && panel.mode === mode && panel.id === id;

    const ubahStatus = async (id: string, status: ItemStatus) => {
        const hasil = await setItemStatus(id, status);
        setNotice(hasil.ok ? null : hasil.error);
    };

    const hapus = async (id: string) => {
        const hasil = await deleteFacility(id);
        if (hasil.ok) {
            setPanel(null);
            setNotice(null);
        } else {
            setNotice(hasil.error);
        }
    };

    return (
        <div className="flex flex-col gap-4 px-4 pb-6">
            <PageHeader title="Barang" />

            <label className="flex h-12 items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-tint">
                <Search className="size-5 text-gray-400" aria-hidden />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari barang" className="flex-1 bg-transparent text-body outline-none placeholder:text-gray-400" />
            </label>

            {notice && <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">{notice}</p>}

            {milik.map((f) => (
                <div key={f.id} className="flex flex-col gap-2">
                    <Card className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                            <IconTile>
                                <FacilityIcon icon={f.icon} />
                            </IconTile>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-h5 font-semibold">{f.name}</p>
                                <p className="text-caption text-gray-500">{f.location}</p>
                                <div className="mt-1"><StatusBadge status={f.status} /></div>
                            </div>
                            <label className="sr-only" htmlFor={`status-${f.id}`}>Ubah status {f.name}</label>
                            <select
                                id={`status-${f.id}`}
                                value={f.status}
                                onChange={(e) => ubahStatus(f.id, e.target.value as ItemStatus)}
                                className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-caption font-semibold text-gray-700"
                            >
                                {f.status === 'dipinjam' && <option value="dipinjam" disabled>Sedang dipinjam</option>}
                                {(Object.keys(STATUS_LABEL) as Exclude<ItemStatus, 'dipinjam'>[]).map((s) => (
                                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                                ))}
                            </select>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            <Button variant="secondary" onClick={() => setPanel({ mode: 'ubah', id: f.id })}>Ubah</Button>
                            <Button variant="secondary" onClick={() => setPanel({ mode: 'jadwal', id: f.id })}>Jadwal</Button>
                            <Button variant="secondary" onClick={() => setPanel({ mode: 'hapus', id: f.id })}>Hapus</Button>
                        </div>
                    </Card>

                    {aktif('ubah', f.id) && (
                        <BarangForm
                            awal={f}
                            unit={me.unit ?? ''}
                            onSubmit={async (input) => {
                                const hasil = await saveFacility(f.id, input);
                                if (hasil.ok) setPanel(null);
                                return hasil;
                            }}
                            onBatal={() => setPanel(null)}
                        />
                    )}
                    {aktif('jadwal', f.id) && <JadwalTutup facility={f} onChanged={() => setNotice(null)} />}
                    {aktif('hapus', f.id) && (
                        <div role="alertdialog" aria-label={`Hapus ${f.name}`} className="flex flex-col gap-3 rounded-lg border border-gray-300 bg-gray-50 p-3">
                            <p className="text-body font-semibold">Hapus {f.name}?</p>
                            <p className="text-caption text-gray-500">Riwayat peminjaman sebelumnya tetap tersimpan.</p>
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="secondary" onClick={() => setPanel(null)}>Batal</Button>
                                <Button onClick={() => hapus(f.id)}>Ya, hapus</Button>
                            </div>
                        </div>
                    )}
                </div>
            ))}
            {milik.length === 0 && <p className="py-8 text-center text-body text-gray-500">Tidak ada barang.</p>}

            {panel?.mode === 'tambah' ? (
                <BarangForm
                    unit={me.unit ?? ''}
                    onSubmit={async (input) => {
                        const hasil = await saveFacility(null, input);
                        if (hasil.ok) setPanel(null);
                        return hasil;
                    }}
                    onBatal={() => setPanel(null)}
                />
            ) : (
                <Button fullWidth onClick={() => setPanel({ mode: 'tambah' })}>
                    <Plus className="size-5" aria-hidden />
                    Tambah Barang
                </Button>
            )}
        </div>
    );
};
