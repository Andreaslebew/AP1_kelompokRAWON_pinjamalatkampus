import { waktuLabel } from '../lib/schedule';
import type {
  AppNotification, BookingRequest, Facility, FacilityIconKey, LampiranSurat, PermohonanSurat, Unit,
} from '../types';

/** Bentuk data yang dikirim API (lihat server/modules/*). */
export interface UnitDto {
  code: string; name: string; kelolaSarana: boolean; jenisSuratTerbit: 'kemahasiswaan' | 'bauk' | null;
  syaratSurat: ('kemahasiswaan' | 'bauk')[]; perluPenyerahan: boolean;
}
export interface FacilityDto {
  id: number; name: string; unit: string; icon: string; location: string; status: Facility['status'];
  jenis: 'elektronik' | 'inventaris'; kondisi: string; deskripsi?: string; merk?: string; spesifikasi?: string;
  jumlahStok?: number; estimasiKembali?: { date: string; end: string };
}
export interface LampiranDto {
  id: number; suratId: number; jenis: 'kemahasiswaan' | 'bauk'; nomorSurat: string;
  status: LampiranSurat['status']; catatan?: string;
}
export interface PeminjamanDto {
  id: number; facilityId: number; requester: string; nim: string; date: string; start: string; end: string;
  purpose: string; stage: BookingRequest['stage']; diajukanPada: string; catatan?: string; lampiran: LampiranDto[];
  penyerahan?: BookingRequest['penyerahan']; pengembalian?: BookingRequest['pengembalian'];
}
export interface NotifikasiDto { id: number; title: string; body: string; createdAt: string; read: boolean }
export interface PermohonanDto {
  id: number; jenis: 'kemahasiswaan' | 'bauk'; requester: string; nim: string; namaKegiatan: string;
  tanggalKegiatan: string; deskripsi: string; facilityId?: number; facilityName?: string; berkasNama?: string;
  status: PermohonanSurat['status']; catatan?: string; diajukanPada: string; lampiran: LampiranDto[];
  surat?: PermohonanSurat['surat'];
}
export interface SuratDto {
  id: number; jenis: 'kemahasiswaan' | 'bauk'; nomorSurat: string; kodeVerifikasi?: string;
  tanggalTerbit: string; fileSurat: string; namaKegiatan: string;
}

export const toUnit = (u: UnitDto): Unit => ({ ...u });

export const toFacility = (f: FacilityDto): Facility => ({
  id: String(f.id), name: f.name, unit: f.unit, icon: f.icon as FacilityIconKey, location: f.location,
  status: f.status, jenis: f.jenis, kondisi: f.kondisi, deskripsi: f.deskripsi, merk: f.merk,
  spesifikasi: f.spesifikasi, jumlahStok: f.jumlahStok, estimasiKembali: f.estimasiKembali,
});

export const toLampiran = (l: LampiranDto): LampiranSurat => ({
  id: l.id, suratId: l.suratId, jenis: l.jenis, nomorSurat: l.nomorSurat, status: l.status, catatan: l.catatan,
});

export const toRequest = (p: PeminjamanDto): BookingRequest => ({
  id: String(p.id), facilityId: String(p.facilityId), requester: p.requester, nim: p.nim, date: p.date,
  start: p.start, end: p.end, purpose: p.purpose, stage: p.stage, diajukan: waktuLabel(p.diajukanPada),
  catatan: p.catatan, lampiran: p.lampiran.map(toLampiran), penyerahan: p.penyerahan, pengembalian: p.pengembalian,
});

export const toNotif = (n: NotifikasiDto): AppNotification => ({
  id: String(n.id), title: n.title, body: n.body, waktu: waktuLabel(n.createdAt), read: n.read,
});

export const toPermohonan = (p: PermohonanDto): PermohonanSurat => ({
  id: String(p.id), jenis: p.jenis, requester: p.requester, nim: p.nim, namaKegiatan: p.namaKegiatan,
  tanggalKegiatan: p.tanggalKegiatan, deskripsi: p.deskripsi,
  facilityId: p.facilityId === undefined ? undefined : String(p.facilityId), facilityName: p.facilityName,
  berkasNama: p.berkasNama, status: p.status, catatan: p.catatan, diajukan: waktuLabel(p.diajukanPada),
  lampiran: p.lampiran.map(toLampiran), surat: p.surat,
});
