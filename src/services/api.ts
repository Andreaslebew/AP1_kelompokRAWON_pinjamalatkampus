import { clearAuthSession, getAuthSession } from '../utils/auth';

/** Alamat dasar API. Dalam development diteruskan oleh proxy Vite ke server backend. */
const BASE = '/api';

/** Dipancarkan saat server menolak sesi (token habis/tidak valid). */
export const SESSION_EXPIRED = 'rawon:session-expired';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Hasil aksi yang bisa ditampilkan di UI tanpa try/catch di setiap halaman. */
export type Hasil<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export const pesanError = (error: unknown): string =>
  error instanceof Error ? error.message : 'Terjadi kesalahan.';

async function kirim(method: string, path: string, body?: unknown): Promise<Response> {
  const token = getAuthSession()?.token;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.');
  }
  if (!res.ok) {
    if (res.status === 401 && token) {
      clearAuthSession();
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(res.status, data?.error ?? 'Terjadi kesalahan pada server.');
  }
  return res;
}

async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await kirim(method, path, body);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => json<T>('GET', path),
  post: <T>(path: string, body?: unknown) => json<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => json<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => json<T>('PATCH', path, body),
  delete: <T>(path: string) => json<T>('DELETE', path),
};

/** Mengunduh berkas dengan header Authorization (tidak bisa lewat <a href> biasa). */
export async function unduhBerkas(path: string, namaCadangan: string): Promise<void> {
  const res = await kirim('GET', path);
  const blob = await res.blob();
  const nama = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? namaCadangan;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Menjalankan aksi dan mengubah error menjadi Hasil { ok:false, error }. */
export async function jalankan<T>(aksi: () => Promise<T>): Promise<Hasil<T>> {
  try {
    return { ok: true, data: await aksi() };
  } catch (error) {
    return { ok: false, error: pesanError(error) };
  }
}

/** Membaca berkas dari <input type="file"> menjadi format yang diterima API (base64). */
export function bacaBerkas(file: File): Promise<{ nama: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ nama: file.name, data: String(reader.result).split(',')[1] ?? '' });
    reader.onerror = () => reject(new Error('Berkas tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}
