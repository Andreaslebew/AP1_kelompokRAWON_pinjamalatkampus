import type { AppNotification, BookingRequest, Facility, Unit } from '../types';

export const MAHASISWA = { name: 'Andrean Satria Bagaskara', nim: '251-111-012' };
export const STAF = { name: 'Devan Aldo Vobiscum', unit: 'KTI' as const };

export const UNITS: Unit[] = [
    { code: 'BAA', name: 'Biro Administrasi Akademik' },
    { code: 'BAUK', name: 'Biro Administrasi Umum & Kepegawaian' },
    { code: 'KTI', name: 'Komputasi dan Teknologi Informasi' },
];

// Katalog mengikuti tabel `ruangan` pada pinjam_kampus.sql (proyek Laravel).
// Pemetaan unit pengelola dan ikon merupakan asumsi prototipe; divalidasi ulang dengan staf.
export const FACILITIES: Facility[] = [
    // ── Ruangan ──────────────────────────────────────────────
    { id: 'a-1-1', name: 'A 1.1', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'perawatan' },
    { id: 'a-1-2', name: 'A 1.2', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'tersedia' },
    { id: 'a-1-3', name: 'A 1.3', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'perawatan' },
    { id: 'a-1-4', name: 'A 1.4', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'tersedia' },
    { id: 'a-1-5', name: 'A 1.5', unit: 'BAA', icon: 'door', location: 'Gedung A, Lantai 1', status: 'tersedia' },
    { id: 'sport-hall', name: 'Sport Hall', unit: 'BAUK', icon: 'dumbbell', location: 'Gedung A, Lantai 3', status: 'tersedia' },
    { id: 'ruang-seminar', name: 'Ruang Seminar', unit: 'BAA', icon: 'door', location: 'Gedung A', status: 'tersedia' },
    { id: 'aula-e', name: 'AULA E', unit: 'BAUK', icon: 'door', location: 'Gedung E', status: 'tersedia' },
    { id: 'creative-zone', name: 'Creative Zone', unit: 'BAA', icon: 'palette', location: 'Gedung B, Lantai 2', status: 'tersedia' },
    { id: 'perpustakaan', name: 'Perpustakaan', unit: 'BAA', icon: 'door', location: 'Gedung A', status: 'tersedia' },

    // ── Inventaris ───────────────────────────────────────────
    { id: 'meja-panjang', name: 'Meja Panjang', unit: 'BAUK', icon: 'door', location: 'Belum ditentukan', status: 'tersedia' },
    { id: 'kursi', name: 'Kursi', unit: 'BAUK', icon: 'door', location: 'Belum ditentukan', status: 'tersedia' },
    { id: 'proyektor', name: 'Proyektor', unit: 'KTI', icon: 'projector', location: 'Belum ditentukan', status: 'tersedia' },
    { id: 'sound-system', name: 'Sound System', unit: 'KTI', icon: 'monitor', location: 'Belum ditentukan', status: 'tersedia' },
];

export const REQUESTS: BookingRequest[] = [
    {
        id: 'r-001', facilityId: 'a-1-2', requester: "Jovan Ni'am Fairuz Zaky", nim: '251-111-015',
        date: '2026-10-05', start: '13:00', end: '15:00', purpose: 'Pemrograman Web I',
        stage: 'menunggu', diajukan: '5 menit lalu',
    },
    {
        id: 'r-002', facilityId: 'proyektor', requester: MAHASISWA.name, nim: MAHASISWA.nim,
        date: '2026-10-04', start: '09:00', end: '16:00', purpose: 'Presentasi kelompok',
        stage: 'dipinjam', diajukan: '4 Okt, 08.10',
    },
    {
        id: 'r-004', facilityId: 'a-1-2', requester: MAHASISWA.name, nim: MAHASISWA.nim,
        date: '2026-10-02', start: '08:00', end: '10:00', purpose: 'Praktikum Basis Data',
        stage: 'dikembalikan', diajukan: '1 Okt', catatan: 'Dikembalikan tepat waktu',
    },
    {
        id: 'r-005', facilityId: 'sport-hall', requester: MAHASISWA.name, nim: MAHASISWA.nim,
        date: '2026-09-18', start: '16:00', end: '18:00', purpose: 'Turnamen futsal',
        stage: 'dikembalikan', diajukan: '15 Sep', catatan: 'Selesai · 18.00 WIB',
    },
    {
        id: 'r-006', facilityId: 'a-1-2', requester: 'Devan Aldo Vobiscum', nim: '251-111-016',
        date: '2026-10-04', start: '08:00', end: '14:00', purpose: 'Praktikum Multimedia',
        stage: 'dipinjam', diajukan: '4 Okt, 07.30',
    },
];

export const NOTIFICATIONS: AppNotification[] = [
    {
        id: 'n-001',
        title: 'Pengajuan disetujui',
        body: 'Creative Zone tersedia pada 8 Oktober, 13.00–15.00.',
        waktu: '10 menit lalu',
        read: false,
    },
];