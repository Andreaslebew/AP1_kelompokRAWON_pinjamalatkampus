/** Kode badan/unit dari database (BAA, BAUK, KTI, KEMAHASISWAAN, ...). */
export type UnitCode = string;
export type ItemStatus = 'tersedia' | 'dipinjam' | 'perawatan' | 'rusak' | 'hilang';
export type RequestStage = 'menunggu' | 'dipinjam' | 'dikembalikan' | 'ditolak' | 'dibatalkan';
export type FacilityIconKey = 'monitor' | 'projector' | 'camera' | 'palette' | 'dumbbell' | 'door';
export type JenisSurat = 'kemahasiswaan' | 'bauk';
export type StatusVerifikasi = 'belum' | 'valid' | 'tidak_valid';
export type StatusPermohonan = 'menunggu' | 'disetujui' | 'ditolak';
export type KondisiSarana = 'baik' | 'rusak' | 'hilang';

export interface Unit {
    code: UnitCode;
    name: string;
    kelolaSarana: boolean;
    /** Jenis surat yang diterbitkan badan ini (null = tidak menerbitkan surat). */
    jenisSuratTerbit: JenisSurat | null;
    /** Surat yang wajib dilampirkan untuk meminjam sarana milik badan ini. */
    syaratSurat: JenisSurat[];
    perluPenyerahan: boolean;
}

export interface Facility {
    id: string;
    name: string;
    unit: UnitCode;
    icon: FacilityIconKey;
    location: string;
    status: ItemStatus;
    jenis?: 'elektronik' | 'inventaris';
    kondisi?: string;
    deskripsi?: string;
    merk?: string;
    spesifikasi?: string;
    jumlahStok?: number;
    estimasiKembali?: { date: string; end: string };
}

export interface LampiranSurat {
    id: number;
    suratId: number;
    jenis: JenisSurat;
    nomorSurat: string;
    status: StatusVerifikasi;
    catatan?: string;
}

export interface BookingRequest {
    id: string;
    facilityId: string;
    requester: string;
    nim: string;
    date: string;   // yyyy-mm-dd
    start: string;  // HH:mm
    end: string;    // HH:mm
    purpose: string;
    stage: RequestStage;
    /** Waktu pengajuan dalam bentuk teks, mis. "5 Okt, 08.10". */
    diajukan: string;
    catatan?: string;
    lampiran: LampiranSurat[];
    penyerahan?: { kunciRuangan: string; atk?: string; keterangan?: string; tanggal: string };
    pengembalian?: { status: 'menunggu' | 'terverifikasi'; kondisi: KondisiSarana; catatan?: string; tanggal: string };
}

export interface AppNotification {
    id: string;
    title: string;
    body: string;
    waktu: string;
    read: boolean;
}

export interface SuratTerbit {
    id: number;
    jenis: JenisSurat;
    nomorSurat: string;
    /** Hanya terisi untuk pemilik surat. */
    kodeVerifikasi?: string;
    tanggalTerbit: string;
    fileSurat: string;
    namaKegiatan: string;
}

export interface PermohonanSurat {
    id: string;
    jenis: JenisSurat;
    requester: string;
    nim: string;
    namaKegiatan: string;
    tanggalKegiatan: string;
    deskripsi: string;
    facilityId?: string;
    facilityName?: string;
    berkasNama?: string;
    status: StatusPermohonan;
    catatan?: string;
    diajukan: string;
    lampiran: LampiranSurat[];
    surat?: SuratTerbit;
}

export interface BerkasUnggah {
    nama: string;
    /** Isi berkas dalam base64 (tanpa prefix data URL). */
    data: string;
}

export interface NewRequestInput {
    facilityId: string;
    date: string;
    start: string;
    end: string;
    purpose: string;
    /** Id surat terbit untuk tiap jenis surat yang diwajibkan badan pengelola. */
    lampiran: Partial<Record<JenisSurat, number>>;
}

export interface SaranaInput {
    name: string;
    jenis: 'elektronik' | 'inventaris';
    icon: FacilityIconKey;
    location: string;
    kondisi?: string;
    deskripsi?: string;
    merk?: string;
    spesifikasi?: string;
    jumlahStok?: number;
}

export interface KegiatanInput {
    namaKegiatan: string;
    tanggalKegiatan: string;
    deskripsi: string;
    berkas?: BerkasUnggah;
}

export interface BaukInput {
    namaKegiatan: string;
    tanggalKegiatan: string;
    deskripsi: string;
    facilityId: string;
    suratKemahasiswaanId: number;
}
