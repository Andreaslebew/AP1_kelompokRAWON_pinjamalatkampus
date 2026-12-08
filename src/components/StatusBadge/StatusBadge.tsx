import type { FC } from 'react';

export type StatusKey =
    | 'tersedia' | 'dipinjam' | 'perawatan' | 'rusak' | 'hilang'
    | 'menunggu' | 'dikembalikan' | 'ditolak' | 'dibatalkan' | 'terlambat'
    | 'disetujui' | 'belum' | 'valid' | 'tidak_valid' | 'verifikasi';

const STYLE: Record<StatusKey, { label: string; text: string; bg: string; dot: string }> = {
    tersedia: { label: 'Tersedia', text: 'text-success', bg: 'bg-success-tint', dot: 'bg-success' },
    dipinjam: { label: 'Sedang dipinjam', text: 'text-warning', bg: 'bg-warning-tint', dot: 'bg-warning' },
    perawatan: { label: 'Perawatan', text: 'text-gray-600', bg: 'bg-gray-100', dot: 'bg-gray-500' },
    rusak: { label: 'Rusak', text: 'text-danger', bg: 'bg-danger-tint', dot: 'bg-danger' },
    hilang: { label: 'Hilang', text: 'text-danger', bg: 'bg-danger-tint', dot: 'bg-danger' },
    menunggu: { label: 'Menunggu', text: 'text-info', bg: 'bg-info-tint', dot: 'bg-info' },
    dikembalikan: { label: 'Dikembalikan', text: 'text-success', bg: 'bg-success-tint', dot: 'bg-success' },
    ditolak: { label: 'Ditolak', text: 'text-danger', bg: 'bg-danger-tint', dot: 'bg-danger' },
    dibatalkan: { label: 'Dibatalkan', text: 'text-gray-600', bg: 'bg-gray-100', dot: 'bg-gray-500' },
    terlambat: { label: 'Terlambat', text: 'text-danger', bg: 'bg-danger-tint', dot: 'bg-danger' },
    disetujui: { label: 'Disetujui', text: 'text-success', bg: 'bg-success-tint', dot: 'bg-success' },
    belum: { label: 'Belum diverifikasi', text: 'text-info', bg: 'bg-info-tint', dot: 'bg-info' },
    valid: { label: 'Valid', text: 'text-success', bg: 'bg-success-tint', dot: 'bg-success' },
    tidak_valid: { label: 'Tidak valid', text: 'text-danger', bg: 'bg-danger-tint', dot: 'bg-danger' },
    verifikasi: { label: 'Menunggu verifikasi', text: 'text-info', bg: 'bg-info-tint', dot: 'bg-info' },
};

export const StatusBadge: FC<{ status: StatusKey }> = ({ status }) => {
    const s = STYLE[status];
    return (
        <span
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ${s.bg} ${s.text}`}
        >
        <span aria-hidden className={`size-1.5 rounded-full ${s.dot}`} />
        {s.label}
        </span>
    );
};
