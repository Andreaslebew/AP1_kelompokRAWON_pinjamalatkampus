import { createContext } from 'react';
import type { Hasil } from '../services/api';
import type {
  AppNotification, BaukInput, BerkasUnggah, BookingRequest, Facility, ItemStatus, KegiatanInput,
  KondisiSarana, NewRequestInput, PermohonanSurat, SaranaInput, SuratTerbit, Unit,
} from '../types';
import type { UserRole } from '../utils/auth';

export type SubmitResult = { ok: true; id: string } | { ok: false; error: string };

export interface AppData {
    /** Pengguna yang sedang login (dari sesi, diverifikasi server saat login). */
    me: { name: string; nim?: string; unit?: string; role: UserRole };
    units: Unit[];
    facilities: Facility[];
    /** Mahasiswa: peminjaman miliknya. Staf: pengajuan untuk badannya. */
    requests: BookingRequest[];
    notifications: AppNotification[];
    /** Permohonan surat: milik mahasiswa, atau yang diterbitkan badan staf. */
    permohonan: PermohonanSurat[];
    /** Surat terbit milik mahasiswa (untuk dilampirkan saat meminjam). */
    suratSaya: SuratTerbit[];
    refresh: () => Promise<void>;
    submitRequest: (input: NewRequestInput) => Promise<SubmitResult>;
    cancelRequest: (id: string) => Promise<Hasil>;
    decideRequest: (id: string, keputusan: 'setujui' | 'tolak', alasan?: string) => Promise<Hasil>;
    verifyAttachment: (lampiranId: number, kode: string) => Promise<Hasil>;
    handOver: (id: string, input: { kunciRuangan: string; atk?: string; keterangan?: string }) => Promise<Hasil>;
    remindReturn: (id: string) => Promise<Hasil>;
    requestReturn: (id: string) => Promise<Hasil>;
    markReturned: (id: string, input: { kondisi: KondisiSarana; catatan?: string }) => Promise<Hasil>;
    reportDamage: (id: string, input: { deskripsi: string; foto?: BerkasUnggah }) => Promise<Hasil>;
    setItemStatus: (facilityId: string, status: ItemStatus) => Promise<Hasil>;
    saveFacility: (id: string | null, input: SaranaInput) => Promise<Hasil>;
    deleteFacility: (id: string) => Promise<Hasil>;
    addClosure: (facilityId: string, input: { date: string; start: string; end: string; alasan: string }) => Promise<Hasil>;
    removeClosure: (facilityId: string, closureId: number) => Promise<Hasil>;
    submitKegiatan: (input: KegiatanInput) => Promise<Hasil>;
    submitBauk: (input: BaukInput) => Promise<Hasil>;
    decidePermohonan: (id: string, keputusan: 'setujui' | 'tolak', alasan?: string) => Promise<Hasil>;
    markAllNotificationsRead: () => Promise<Hasil>;
}

export const AppDataContext = createContext<AppData | null>(null);
