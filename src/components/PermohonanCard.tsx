import { useState, type FC } from 'react';
import { Button } from './Button/Button';
import { Card } from './Card/Card';
import { DecisionButtons } from './DecisionButtons';
import { LampiranList } from './LampiranList';
import { NAMA_JENIS } from '../lib/suratLabels';
import { StatusBadge } from './StatusBadge/StatusBadge';
import { formatTanggalLengkap } from '../lib/schedule';
import { pesanError, unduhBerkas, type Hasil } from '../services/api';
import type { PermohonanSurat } from '../types';

interface PermohonanCardProps {
    permohonan: PermohonanSurat;
    /** Tampilkan nama dan NIM pemohon (tampilan staf). */
    tampilkanPemohon?: boolean;
    onVerify?: (lampiranId: number, kode: string) => Promise<Hasil>;
    onDecide?: (keputusan: 'setujui' | 'tolak', alasan?: string) => Promise<Hasil>;
}

/** Kartu permohonan surat kegiatan atau BAUK, dipakai mahasiswa maupun staf penerbit surat. */
export const PermohonanCard: FC<PermohonanCardProps> = ({ permohonan: p, tampilkanPemohon, onVerify, onDecide }) => {
    const [error, setError] = useState<string | null>(null);

    const unduh = async (path: string, nama: string) => {
        setError(null);
        try {
            await unduhBerkas(path, nama);
        } catch (e) {
            setError(pesanError(e));
        }
    };

    return (
        <Card className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-caption font-semibold text-gray-500">
                        {p.jenis === 'kemahasiswaan' ? 'Permohonan kegiatan' : `Permohonan surat ${NAMA_JENIS[p.jenis]}`}
                    </p>
                    <p className="text-h5 font-semibold">{p.namaKegiatan}</p>
                    {tampilkanPemohon && (
                        <p className="text-caption text-gray-500">
                            {p.requester} · {p.nim}
                        </p>
                    )}
                </div>
                <StatusBadge status={p.status} />
            </div>

            <p className="text-body text-gray-600">{p.deskripsi}</p>
            <p className="text-caption text-gray-500">
                Kegiatan {formatTanggalLengkap(p.tanggalKegiatan)}
                {p.facilityName && ` · Sarana: ${p.facilityName}`} · Diajukan {p.diajukan}
            </p>

            {p.berkasNama && (
                <Button variant="secondary" onClick={() => unduh(`/permohonan-surat/${p.id}/berkas`, p.berkasNama ?? 'berkas')}>
                    Unduh berkas: {p.berkasNama}
                </Button>
            )}

            <LampiranList lampiran={p.lampiran} onVerify={p.status === 'menunggu' ? onVerify : undefined} />

            {p.status === 'ditolak' && p.catatan && (
                <p className="rounded-lg bg-danger-tint p-3 text-caption text-danger">Alasan penolakan: {p.catatan}</p>
            )}

            {p.surat && (
                <div className="flex flex-col gap-2 rounded-lg bg-success-tint p-3">
                    <p className="text-caption font-semibold text-success">Surat terbit</p>
                    <p className="break-all text-body font-semibold">{p.surat.nomorSurat}</p>
                    {p.surat.kodeVerifikasi && (
                        <p className="text-caption text-gray-600">
                            Kode verifikasi: <span className="font-bold tracking-wider">{p.surat.kodeVerifikasi}</span>
                        </p>
                    )}
                    <Button variant="secondary" onClick={() => unduh(`/surat/${p.surat?.id}/unduh`, p.surat?.fileSurat ?? 'surat.pdf')}>
                        Unduh surat
                    </Button>
                </div>
            )}

            {onDecide && p.status === 'menunggu' && (
                <DecisionButtons
                    labelSetuju="Terbitkan surat"
                    onSetuju={() => onDecide('setujui')}
                    onTolak={(alasan) => onDecide('tolak', alasan)}
                />
            )}

            {error && (
                <p role="alert" className="text-caption text-danger">
                    {error}
                </p>
            )}
        </Card>
    );
};
