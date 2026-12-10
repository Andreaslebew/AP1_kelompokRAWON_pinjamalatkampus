import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookingRequest } from '../types';
import { DEMO_NOW, DEMO_TODAY, isLate } from './schedule';

describe('schedule', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('DEMO_NOW() mengikuti waktu asli, tidak beku di panggilan pertama', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 9, 4, 8, 0));

        const pertama = DEMO_NOW();
        vi.setSystemTime(new Date(2026, 9, 4, 12, 0));
        const kedua = DEMO_NOW();

        expect(kedua.getTime()).toBeGreaterThan(pertama.getTime());
    });

    it('DEMO_TODAY() mengikuti tanggal asli saat melewati tengah malam', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 9, 4, 23, 59));

        const hariPertama = DEMO_TODAY();
        vi.setSystemTime(new Date(2026, 9, 5, 0, 1));
        const hariKedua = DEMO_TODAY();

        expect(hariKedua).not.toBe(hariPertama);
    });

    it('isLate() mendeteksi keterlambatan berdasarkan waktu saat ini, bukan waktu page-load pertama', () => {
        const request: BookingRequest = {
            id: 'r-test',
            facilityId: 'proyektor',
            requester: 'Mahasiswa Demo',
            nim: '251-111-012',
            date: '2026-10-04',
            start: '08:00',
            end: '09:00',
            purpose: 'Pengujian',
            stage: 'dipinjam',
            diajukan: '4 Okt, 08.00',
            lampiran: [],
        };

        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 9, 4, 8, 59));
        expect(isLate(request)).toBe(false);

        vi.setSystemTime(new Date(2026, 9, 4, 9, 1));
        expect(isLate(request)).toBe(true);
    });
});
