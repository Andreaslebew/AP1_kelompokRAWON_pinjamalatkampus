import type { FC, ReactNode } from 'react';
import { Button } from './Button/Button';
import { Card } from './Card/Card';
import { DecisionButtons } from './DecisionButtons';
import { FacilityIcon } from './FacilityIcon';
import { LampiranList } from './LampiranList';
import { StatusBadge, type StatusKey } from './StatusBadge/StatusBadge';
import { formatJam, formatTanggal, initials } from '../lib/schedule';
import type { Hasil } from '../services/api';
import type { BookingRequest, Facility, RequestStage } from '../types';

const badgeFor = (stage: RequestStage): StatusKey => {
    if (stage === 'menunggu') return 'menunggu';
    if (stage === 'dikembalikan') return 'dikembalikan';
    if (stage === 'ditolak') return 'ditolak';
    if (stage === 'dibatalkan') return 'dibatalkan';
    return 'dipinjam';
};

interface RequestCardProps {
    request: BookingRequest;
    facility: Facility;
    /** Bila diberikan dan permintaan masih menunggu, tombol Tolak/Setuju tampil. */
    onDecide?: (keputusan: 'setujui' | 'tolak', alasan?: string) => Promise<Hasil>;
    /** Bila diberikan, admin dapat memverifikasi surat yang dilampirkan. */
    onVerify?: (lampiranId: number, kode: string) => Promise<Hasil>;
    /** Konten tambahan di bawah detail (mis. form serah kunci). */
    children?: ReactNode;
}

export const RequestCard: FC<RequestCardProps> = ({ request: r, facility: f, onDecide, onVerify, children }) => (
    <Card className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
            <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-info-tint text-body font-bold text-info"
            >
                {initials(r.requester)}
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-body font-semibold">{r.requester}</p>
                <p className="text-caption text-gray-500">Mahasiswa · {r.nim}</p>
            </div>
            <StatusBadge status={badgeFor(r.stage)} />
        </div>

        <p className="text-caption text-gray-500">
            {r.diajukan} · Keperluan: {r.purpose}
        </p>

        <div className="flex items-center gap-3 rounded-lg bg-gray-100 p-3">
            <FacilityIcon icon={f.icon} className="size-5 text-primary" />
            <div>
                <p className="text-body font-semibold">{f.name}</p>
                <p className="text-caption text-gray-500">
                    {f.unit} · {formatTanggal(r.date)} · {formatJam(r.start)}
                </p>
            </div>
        </div>

        <LampiranList lampiran={r.lampiran} onVerify={r.stage === 'menunggu' ? onVerify : undefined} />

        {r.stage === 'ditolak' && r.catatan && (
            <p className="rounded-lg bg-danger-tint p-3 text-caption text-danger">Alasan penolakan: {r.catatan}</p>
        )}

        {children}

        {onDecide && r.stage === 'menunggu' && (
            <DecisionButtons onSetuju={() => onDecide('setujui')} onTolak={(alasan) => onDecide('tolak', alasan)} />
        )}
    </Card>
);

