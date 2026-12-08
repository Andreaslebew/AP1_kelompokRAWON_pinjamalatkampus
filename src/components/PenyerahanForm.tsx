import { useState, type FC, type FormEvent } from 'react';
import { Button } from './Button/Button';
import { FormField } from './FormField/FormField';
import type { Hasil } from '../services/api';
import type { BookingRequest } from '../types';

interface PenyerahanFormProps {
    request: BookingRequest;
    onSubmit: (input: { kunciRuangan: string; atk?: string; keterangan?: string }) => Promise<Hasil>;
}

/** Penyerahan kunci ruangan & ATK oleh badan yang menyerahkannya (BAA). Setelah diserahkan hanya menampilkan ringkasan. */
export const PenyerahanForm: FC<PenyerahanFormProps> = ({ request: r, onSubmit }) => {
    const [kunci, setKunci] = useState('');
    const [atk, setAtk] = useState('');
    const [keterangan, setKeterangan] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    if (r.penyerahan) {
        return (
            <p className="rounded-lg bg-success-tint p-3 text-caption text-success">
                Kunci & ATK sudah diserahkan: {r.penyerahan.kunciRuangan}
                {r.penyerahan.atk && ` · ${r.penyerahan.atk}`}
            </p>
        );
    }

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!kunci.trim()) {
            setError('Kunci ruangan wajib diisi.');
            return;
        }
        setBusy(true);
        setError(null);
        const hasil = await onSubmit({ kunciRuangan: kunci.trim(), atk: atk.trim() || undefined, keterangan: keterangan.trim() || undefined });
        setBusy(false);
        if (!hasil.ok) setError(hasil.error);
    };

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
            <p className="text-body font-semibold">Serahkan kunci & ATK</p>
            <FormField label="Kunci ruangan" value={kunci} onChange={(e) => setKunci(e.target.value)} required />
            <FormField label="ATK" value={atk} onChange={(e) => setAtk(e.target.value)} placeholder="Contoh: spidol 4, kertas HVS" />
            <FormField label="Keterangan" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
            {error && (
                <p role="alert" className="text-caption text-danger">
                    {error}
                </p>
            )}
            <Button type="submit" disabled={busy}>
                Serahkan
            </Button>
        </form>
    );
};
