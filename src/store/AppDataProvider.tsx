import { useCallback, useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { AppDataContext, type AppData, type SubmitResult } from './appDataContext';
import { api, jalankan, pesanError, SESSION_EXPIRED, type Hasil } from '../services/api';
import {
  toFacility, toNotif, toPermohonan, toRequest, toUnit,
  type FacilityDto, type NotifikasiDto, type PeminjamanDto, type PermohonanDto, type SuratDto, type UnitDto,
} from '../services/mapper';
import { getAuthSession } from '../utils/auth';
import type { BookingRequest, Facility, SuratTerbit, Unit, PermohonanSurat, AppNotification } from '../types';

interface Snapshot {
    units: Unit[];
    facilities: Facility[];
    requests: BookingRequest[];
    notifications: AppNotification[];
    permohonan: PermohonanSurat[];
    suratSaya: SuratTerbit[];
}

/** Seluruh data halaman diambil dari API (database). Server adalah satu-satunya sumber kebenaran. */
async function ambilSemua(isMahasiswa: boolean): Promise<Snapshot> {
    const [units, facilities, requests, notifications, permohonan, surat] = await Promise.all([
        api.get<UnitDto[]>('/unit'),
        api.get<FacilityDto[]>('/sarana'),
        api.get<PeminjamanDto[]>('/peminjaman'),
        api.get<NotifikasiDto[]>('/notifikasi'),
        api.get<PermohonanDto[]>('/permohonan-surat'),
        isMahasiswa ? api.get<SuratDto[]>('/surat') : Promise.resolve([] as SuratDto[]),
    ]);
    return {
        units: units.map(toUnit),
        facilities: facilities.map(toFacility),
        requests: requests.map(toRequest),
        notifications: notifications.map(toNotif),
        permohonan: permohonan.map(toPermohonan),
        suratSaya: surat,
    };
}

export const AppDataProvider: FC<{ children: ReactNode }> = ({ children }) => {
    const session = getAuthSession();
    const isMahasiswa = session?.role === 'mahasiswa';
    const [data, setData] = useState<Snapshot | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [percobaan, setPercobaan] = useState(0);

    useEffect(() => {
        let batal = false;
        ambilSemua(isMahasiswa)
            .then((snapshot) => {
                if (!batal) setData(snapshot);
            })
            .catch((e) => {
                if (!batal) setError(pesanError(e));
            });
        return () => {
            batal = true;
        };
    }, [isMahasiswa, percobaan]);

    useEffect(() => {
        const sesiHabis = () => window.location.replace('/login');
        window.addEventListener(SESSION_EXPIRED, sesiHabis);
        return () => window.removeEventListener(SESSION_EXPIRED, sesiHabis);
    }, []);

    const refresh = useCallback(async () => {
        setData(await ambilSemua(isMahasiswa));
    }, [isMahasiswa]);

    /** Menjalankan aksi ke server; bila berhasil, data dimuat ulang dari database. */
    const jalankanLalu = useCallback(
        async function <T>(aksi: () => Promise<T>): Promise<Hasil<T>> {
            const hasil = await jalankan(aksi);
            if (hasil.ok) await refresh().catch(() => undefined);
            return hasil;
        },
        [refresh],
    );

    const aksi = useMemo(
        () => ({
            submitRequest: async (input: Parameters<AppData['submitRequest']>[0]): Promise<SubmitResult> => {
                const hasil = await jalankanLalu(() =>
                    api.post<PeminjamanDto>('/peminjaman', {
                        facilityId: Number(input.facilityId),
                        date: input.date,
                        start: input.start,
                        end: input.end,
                        purpose: input.purpose,
                        lampiran: input.lampiran,
                    }),
                );
                return hasil.ok ? { ok: true, id: String(hasil.data.id) } : { ok: false, error: hasil.error };
            },
            cancelRequest: (id: string) => jalankanLalu(() => api.post(`/peminjaman/${id}/batalkan`)),
            decideRequest: (id: string, keputusan: 'setujui' | 'tolak', alasan = '') =>
                jalankanLalu(() =>
                    keputusan === 'setujui'
                        ? api.post(`/peminjaman/${id}/setujui`)
                        : api.post(`/peminjaman/${id}/tolak`, { alasan }),
                ),
            verifyAttachment: (lampiranId: number, kode: string) =>
                jalankanLalu(() => api.post(`/lampiran/${lampiranId}/verifikasi`, { kode })),
            handOver: (id: string, input: { kunciRuangan: string; atk?: string; keterangan?: string }) =>
                jalankanLalu(() => api.post(`/peminjaman/${id}/penyerahan`, input)),
            remindReturn: (id: string) => jalankanLalu(() => api.post(`/peminjaman/${id}/pengingat`)),
            requestReturn: (id: string) => jalankanLalu(() => api.post(`/peminjaman/${id}/pengembalian`, {})),
            markReturned: (id: string, input: { kondisi: string; catatan?: string }) =>
                jalankanLalu(() => api.post(`/peminjaman/${id}/verifikasi-pengembalian`, input)),
            reportDamage: (id: string, input: { deskripsi: string; foto?: { nama: string; data: string } }) =>
                jalankanLalu(() => api.post(`/peminjaman/${id}/laporan-kerusakan`, input)),
            setItemStatus: (facilityId: string, status: string) =>
                jalankanLalu(() => api.patch(`/sarana/${facilityId}/status`, { status })),
            saveFacility: (id: string | null, input: object) =>
                jalankanLalu(() => (id === null ? api.post('/sarana', input) : api.put(`/sarana/${id}`, input))),
            deleteFacility: (id: string) => jalankanLalu(() => api.delete(`/sarana/${id}`)),
            addClosure: (facilityId: string, input: object) =>
                jalankanLalu(() => api.post(`/sarana/${facilityId}/jadwal-tutup`, input)),
            removeClosure: (facilityId: string, closureId: number) =>
                jalankanLalu(() => api.delete(`/sarana/${facilityId}/jadwal-tutup/${closureId}`)),
            submitKegiatan: (input: object) => jalankanLalu(() => api.post('/permohonan-surat/kegiatan', input)),
            submitBauk: (input: object) => jalankanLalu(() => api.post('/permohonan-surat/bauk', input)),
            decidePermohonan: (id: string, keputusan: 'setujui' | 'tolak', alasan = '') =>
                jalankanLalu(() =>
                    keputusan === 'setujui'
                        ? api.post(`/permohonan-surat/${id}/setujui`)
                        : api.post(`/permohonan-surat/${id}/tolak`, { alasan }),
                ),
            markAllNotificationsRead: () => jalankanLalu(() => api.post('/notifikasi/baca-semua')),
        }),
        [jalankanLalu],
    );

    const value = useMemo<AppData | null>(() => {
        if (!data || !session) return null;
        return {
            ...data,
            me: { name: session.nama, nim: session.nim, unit: session.unit, role: session.role },
            refresh,
            ...aksi,
        } as AppData;
    }, [data, session, refresh, aksi]);

    if (!value) {
        return error ? (
            <div role="alert" className="flex flex-col items-start gap-3 px-4 py-6">
                <p className="text-body text-danger">{error}</p>
                <button
                    type="button"
                    className="font-semibold text-primary"
                    onClick={() => {
                        setError(null);
                        setPercobaan((n) => n + 1);
                    }}
                >
                    Coba lagi
                </button>
            </div>
        ) : (
            <p role="status" className="px-4 py-6 text-body text-gray-500">
                Memuat data…
            </p>
        );
    }

    return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};
