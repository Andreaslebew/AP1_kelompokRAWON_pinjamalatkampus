import { useState, type FC } from 'react';
import { Button } from './Button/Button';
import { FormField } from './FormField/FormField';
import type { Hasil } from '../services/api';

interface DecisionButtonsProps {
    onSetuju: () => Promise<Hasil>;
    /** Penolakan wajib disertai alasan. */
    onTolak: (alasan: string) => Promise<Hasil>;
    labelSetuju?: string;
}

/** Tombol Tolak/Setuju. Menolak meminta alasan lebih dulu; error dari server tampil di bawah tombol. */
export const DecisionButtons: FC<DecisionButtonsProps> = ({ onSetuju, onTolak, labelSetuju = 'Setuju' }) => {
    const [menolak, setMenolak] = useState(false);
    const [alasan, setAlasan] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const proses = async (aksi: () => Promise<Hasil>) => {
        setBusy(true);
        setError(null);
        const hasil = await aksi();
        setBusy(false);
        if (!hasil.ok) setError(hasil.error);
    };

    return (
        <div className="flex flex-col gap-2">
            {menolak ? (
                <>
                    <FormField
                        label="Alasan penolakan"
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        placeholder="Contoh: jadwal sudah terpakai"
                        required
                    />
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="secondary" disabled={busy} onClick={() => setMenolak(false)}>
                            Batal
                        </Button>
                        <Button disabled={busy || !alasan.trim()} onClick={() => proses(() => onTolak(alasan.trim()))}>
                            Kirim penolakan
                        </Button>
                    </div>
                </>
            ) : (
                <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" disabled={busy} onClick={() => setMenolak(true)}>
                        Tolak
                    </Button>
                    <Button disabled={busy} onClick={() => proses(onSetuju)}>
                        {labelSetuju}
                    </Button>
                </div>
            )}
            {error && (
                <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">
                    {error}
                </p>
            )}
        </div>
    );
};
