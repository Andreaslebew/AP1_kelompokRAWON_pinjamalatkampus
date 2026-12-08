import { useState, type FC } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { LampiranList } from '../../components/LampiranList';
import { LoanTimeline } from '../../components/LoanTimeline';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { formatTanggal, rentangJam, stageStep } from '../../lib/schedule';
import { useAppData } from '../../store/useAppData';
import type { Hasil } from '../../services/api';

type Tab = 'aktif' | 'menunggu';

export const PeminjamanMhs: FC = () => {
    const { facilities, requests, cancelRequest, requestReturn } = useAppData();
    const location = useLocation();
    const baru = (location.state as { diajukan?: string } | null)?.diajukan;
    const [tab, setTab] = useState<Tab>(baru ? 'menunggu' : 'aktif');
    const [error, setError] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const daftar = requests.filter((r) => (tab === 'aktif' ? r.stage === 'dipinjam' : r.stage === 'menunggu'));

    const jalankan = async (id: string, aksi: () => Promise<Hasil>) => {
        setBusyId(id);
        const hasil = await aksi();
        setBusyId(null);
        setError(hasil.ok ? null : hasil.error);
    };

    return (
        <div className="flex flex-col gap-4 px-4 pb-6">
            <PageHeader title="Peminjaman" />

            <Link to="/mahasiswa/surat" className="text-caption font-semibold text-primary">
                Ajukan atau lihat surat persetujuan →
            </Link>

            {baru && (
                <div role="status" className="rounded-lg border border-info bg-info-tint p-4">
                    <p className="text-body font-semibold text-info">Permintaan terkirim</p>
                    <p className="text-caption text-gray-600">Menunggu verifikasi staf. Statusmu tampil di tab Menunggu.</p>
                </div>
            )}

            {error && (
                <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">
                    {error}
                </p>
            )}

            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-white p-1">
                {(['aktif', 'menunggu'] as const).map((t) => (
                    <button
                        key={t}
                        type="button"
                        role="tab"
                        aria-selected={tab === t}
                        onClick={() => setTab(t)}
                        className={`h-10 rounded-md text-body font-semibold transition-colors ${
                            tab === t ? 'bg-gray-100 text-gray-800' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                    >
                        {t === 'aktif' ? 'Aktif' : 'Menunggu'}
                    </button>
                ))}
            </div>

            {daftar.length === 0 && (
                <p className="py-8 text-center text-body text-gray-500">
                    {tab === 'aktif' ? 'Tidak ada peminjaman aktif.' : 'Tidak ada pengajuan yang menunggu.'}
                </p>
            )}

            {daftar.map((r) => {
                const f = facilities.find((x) => x.id === r.facilityId);
                if (!f) return null;
                const sibuk = busyId === r.id;
                return (
                    <Card key={r.id} className="flex flex-col gap-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-caption font-semibold text-gray-500">{f.unit}</p>
                                <p className="text-h5 font-semibold">{f.name}</p>
                            </div>
                            <StatusBadge status={r.stage === 'menunggu' ? 'menunggu' : 'dipinjam'} />
                        </div>

                        <LoanTimeline step={stageStep(r.stage)} />

                        <div className="flex items-center justify-between text-body">
                            <span className="flex items-center gap-2 text-gray-500">
                                <Calendar className="size-4" aria-hidden />
                                Periode
                            </span>
                            <span className="font-semibold">
                                {formatTanggal(r.date)} · {rentangJam(r.start, r.end)}
                            </span>
                        </div>

                        <LampiranList lampiran={r.lampiran} />

                        {r.penyerahan && (
                            <div className="rounded-lg bg-success-tint p-3 text-caption text-success">
                                <p className="font-semibold">Kunci & ATK sudah diserahkan</p>
                                <p>
                                    Kunci: {r.penyerahan.kunciRuangan}
                                    {r.penyerahan.atk && ` · ATK: ${r.penyerahan.atk}`}
                                </p>
                            </div>
                        )}

                        <Link
                            to={`/mahasiswa/fasilitas/${f.id}`}
                            className="flex h-12 items-center justify-center rounded-lg border border-gray-200 bg-white font-semibold hover:bg-gray-50"
                        >
                            Lihat detail
                        </Link>

                        {r.stage === 'menunggu' && (
                            <Button
                                variant="secondary"
                                disabled={sibuk}
                                onClick={() => jalankan(r.id, () => cancelRequest(r.id))}
                            >
                                Batalkan pengajuan
                            </Button>
                        )}

                        {r.stage === 'dipinjam' && (
                            <>
                                {r.pengembalian ? (
                                    <p className="rounded-lg bg-info-tint p-3 text-caption text-info">
                                        Pengembalian diajukan. Menunggu verifikasi staf.
                                    </p>
                                ) : (
                                    <Button disabled={sibuk} onClick={() => jalankan(r.id, () => requestReturn(r.id))}>
                                        Kembalikan sarana
                                    </Button>
                                )}
                                <Link to={`/mahasiswa/kerusakan/${r.id}`} className="text-center text-body font-semibold text-primary">
                                    Lapor kerusakan
                                </Link>
                            </>
                        )}
                    </Card>
                );
            })}
        </div>
    );
};
