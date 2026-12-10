import { useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { PermohonanCard } from '../../components/PermohonanCard';
import { NAMA_JENIS } from '../../components/LampiranList';
import { useAppData } from '../../store/useAppData';
import type { StatusPermohonan } from '../../types';

const TABS: { value: StatusPermohonan; label: string }[] = [
    { value: 'menunggu', label: 'Menunggu' },
    { value: 'disetujui', label: 'Disetujui' },
    { value: 'ditolak', label: 'Ditolak' },
];

/**
 * Permohonan surat yang diputuskan badan ini.
 * Kemahasiswaan memutuskan permohonan kegiatan; BAUK memutuskan permohonan surat BAUK.
 */
export const SuratStaf: FC = () => {
    const { units, me, permohonan, verifyAttachment, decidePermohonan } = useAppData();
    const [tab, setTab] = useState<StatusPermohonan>('menunggu');
    const jenis = units.find((u) => u.code === me.unit)?.jenisSuratTerbit ?? null;
    const daftar = permohonan.filter((p) => p.status === tab);

    if (!jenis) {
        return (
            <div className="flex flex-col gap-3 px-4 pb-6">
                <PageHeader title="Surat" />
                <p className="text-body text-gray-500">Badan Anda tidak menerbitkan surat.</p>
                <Link to="/staf/permintaan" className="font-semibold text-primary">
                    Kembali ke permintaan
                </Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 px-4 pb-6">
            <PageHeader title="Surat" subtitle={`Permohonan surat ${NAMA_JENIS[jenis]}`} />

            <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg border border-gray-200 bg-white p-1">
                {TABS.map((t) => (
                    <button
                        key={t.value}
                        type="button"
                        role="tab"
                        aria-selected={tab === t.value}
                        onClick={() => setTab(t.value)}
                        className={`h-10 rounded-md text-body font-semibold transition-colors ${
                            tab === t.value ? 'bg-gray-100 text-gray-800' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                    >
                        {t.label} {permohonan.filter((p) => p.status === t.value).length}
                    </button>
                ))}
            </div>

            {daftar.length === 0 && <p className="py-8 text-center text-body text-gray-500">Tidak ada permohonan.</p>}

            {daftar.map((p) => (
                <PermohonanCard
                    key={p.id}
                    permohonan={p}
                    tampilkanPemohon
                    onVerify={verifyAttachment}
                    onDecide={(keputusan, alasan) => decidePermohonan(p.id, keputusan, alasan)}
                />
            ))}
        </div>
    );
};
