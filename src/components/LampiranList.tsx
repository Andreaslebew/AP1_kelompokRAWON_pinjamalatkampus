import { useState, type FC } from 'react';
import { Button } from './Button/Button';
import { FormField } from './FormField/FormField';
import { StatusBadge } from './StatusBadge/StatusBadge';
import { type Hasil } from '../services/api';
import type { JenisSurat, LampiranSurat } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
export const NAMA_JENIS: Record<JenisSurat, string> = {
    kemahasiswaan: 'Kemahasiswaan',
    bauk: 'BAUK',
};

interface LampiranItemProps {
    lampiran: LampiranSurat;
    onVerify?: (lampiranId: number, kode: string) => Promise<Hasil>;
}

const LampiranItem: FC<LampiranItemProps> = ({ lampiran: l, onVerify }) => {
    const [kode, setKode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const verifikasi = async () => {
        if (!onVerify) return;
        setBusy(true);
        setError(null);
        const hasil = await onVerify(l.id, kode.trim());
        setBusy(false);
        if (!hasil.ok) setError(hasil.error);
    };

    return (
        <li className="flex flex-col gap-2 rounded-lg bg-white p-3">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-caption font-semibold text-gray-500">Surat {NAMA_JENIS[l.jenis]}</p>
                    <p className="break-all text-body font-semibold">{l.nomorSurat}</p>
                </div>
                <StatusBadge status={l.status} />
            </div>
            {l.status === 'tidak_valid' && l.catatan && <p className="text-caption text-danger">{l.catatan}</p>}
            {onVerify && l.status !== 'valid' && (
                <div className="flex items-end gap-2">
                    <FormField
                        label="Kode verifikasi"
                        value={kode}
                        onChange={(e) => setKode(e.target.value)}
                        placeholder="Kode pada surat"
                        autoCapitalize="characters"
                    />
                    <Button disabled={busy || !kode.trim()} onClick={verifikasi}>
                        Verifikasi
                    </Button>
                </div>
            )}
            {error && (
                <p role="alert" className="text-caption text-danger">
                    {error}
                </p>
            )}
        </li>
    );
};

/** Daftar surat yang dilampirkan beserta status verifikasinya. Admin dapat memverifikasi dengan kode. */
export const LampiranList: FC<{ lampiran: LampiranSurat[]; onVerify?: (id: number, kode: string) => Promise<Hasil> }> = ({
    lampiran,
    onVerify,
}) => {
    if (lampiran.length === 0) return null;
    return (
        <section aria-label="Surat terlampir" className="flex flex-col gap-2 rounded-lg bg-gray-100 p-3">
            <h3 className="text-caption font-semibold text-gray-600">Surat terlampir</h3>
            <ul className="flex flex-col gap-2">
                {lampiran.map((l) => (
                    <LampiranItem key={l.id} lampiran={l} onVerify={onVerify} />
                ))}
            </ul>
        </section>
    );
};

