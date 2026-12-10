import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { badRequest, notFound } from '../http/errors.ts';
import { bodyObjek, teks } from './validasi.ts';

export const FORMAT_DOKUMEN = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'] as const;
export const FORMAT_GAMBAR = ['.jpg', '.jpeg', '.png', '.webp'] as const;

const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export interface BerkasTersimpan {
  nama: string;
  /** Nama file di folder upload (bukan nama asli dari pengguna). */
  path: string;
}

export const mimeDari = (nama: string) => MIME[path.extname(nama).toLowerCase()] ?? 'application/octet-stream';

/**
 * Penyimpanan berkas unggahan di disk. Klien mengirim berkas sebagai JSON
 * { nama, data } dengan `data` berupa base64 (tanpa prefix data URL).
 */
export function createBerkasStore(uploadDir: string, maxBytes: number) {
  mkdirSync(uploadDir, { recursive: true });

  return {
    /** Mengembalikan null bila pengguna tidak mengunggah berkas. */
    simpan(input: unknown, formatDiizinkan: readonly string[]): BerkasTersimpan | null {
      if (input === undefined || input === null) return null;
      const obj = bodyObjek(input);
      const nama = teks(obj.nama);
      const data = typeof obj.data === 'string' ? obj.data : '';
      if (!nama || !data) throw badRequest('Berkas tidak valid.');

      const ekstensi = path.extname(nama).toLowerCase();
      if (!formatDiizinkan.includes(ekstensi)) throw badRequest('Format berkas tidak sesuai.');

      const isi = Buffer.from(data, 'base64');
      if (isi.length === 0) throw badRequest('Berkas kosong.');
      if (isi.length > maxBytes) throw badRequest(`Ukuran berkas maksimal ${maxBytes / 1024 / 1024} MB.`);

      const namaFile = `${randomUUID()}${ekstensi}`;
      writeFileSync(path.join(uploadDir, namaFile), isi);
      return { nama: path.basename(nama), path: namaFile };
    },

    baca(namaFile: string): Buffer {
      try {
        return readFileSync(path.join(uploadDir, path.basename(namaFile)));
      } catch {
        throw notFound('Berkas tidak ditemukan.');
      }
    },
  };
}

export type BerkasStore = ReturnType<typeof createBerkasStore>;
