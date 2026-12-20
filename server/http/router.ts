import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Pengguna } from '../types.ts';
import { HttpError, badRequest, forbidden, unauthorized } from './errors.ts';

export type Akses = 'user' | 'mahasiswa' | 'admin';

export interface Konteks {
  req: IncomingMessage;
  params: Record<string, string>;
  query: URLSearchParams;
  /** Body JSON yang sudah di-parse (undefined bila kosong). */
  body: unknown;
}

export interface KonteksUser extends Konteks {
  user: Pengguna;
  token: string;
}

/** Hasil handler berupa berkas (unduhan) alih-alih JSON. */
export class FileResponse {
  data: Buffer;
  contentType: string;
  fileName: string;

  constructor(data: Buffer, contentType: string, fileName: string) {
    this.data = data;
    this.contentType = contentType;
    this.fileName = fileName;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface Daftarkan {
  (path: string, akses: 'public', handler: (k: Konteks) => unknown): void;
  (path: string, akses: Akses, handler: (k: KonteksUser) => unknown): void;
}

interface Rute {
  method: Method;
  pola: RegExp;
  namaParam: string[];
  akses: Akses | 'public';
  handler: (k: KonteksUser) => unknown;
}

export interface RouterOptions {
  /** Mengubah token Bearer menjadi pengguna, atau null bila tidak valid. */
  authenticate: (token: string) => Pengguna | null;
  maxBodyBytes: number;
}

const kompilasi = (path: string) => {
  const namaParam: string[] = [];
  const pola = path.replace(/:([A-Za-z]+)/g, (_, nama: string) => {
    namaParam.push(nama);
    return '([^/]+)';
  });
  return { pola: new RegExp(`^${pola}$`), namaParam };
};

async function bacaBody(req: IncomingMessage, batas: number): Promise<unknown> {
  const potongan: Buffer[] = [];
  let total = 0;
  for await (const bagian of req) {
    total += (bagian as Buffer).length;
    if (total > batas) throw new HttpError(413, 'Ukuran data terlalu besar.');
    potongan.push(bagian as Buffer);
  }
  if (total === 0) {
    const parsed = (req as IncomingMessage & { body?: unknown }).body;
    return parsed === undefined ? undefined : parsed;
  }
  try {
    return JSON.parse(Buffer.concat(potongan).toString('utf8'));
  } catch {
    throw badRequest('Format data (JSON) tidak valid.');
  }
}

export function createRouter(options: RouterOptions) {
  const daftarRute: Rute[] = [];

  const buat = (method: Method): Daftarkan =>
    ((path: string, akses: Akses | 'public', handler: (k: KonteksUser) => unknown) => {
      daftarRute.push({ method, ...kompilasi(path), akses, handler });
    }) as Daftarkan;

  const periksaAkses = (akses: Akses | 'public', user: Pengguna | null): void => {
    if (akses === 'public') return;
    if (!user) throw unauthorized();
    if (akses === 'mahasiswa' && user.role !== 'mahasiswa') throw forbidden('Aksi ini khusus mahasiswa.');
    if (akses === 'admin' && user.role !== 'admin') throw forbidden('Aksi ini khusus admin.');
  };

  const kirim = (res: ServerResponse, status: number, hasil: unknown) => {
    if (hasil instanceof FileResponse) {
      res.writeHead(status, {
        'Content-Type': hasil.contentType,
        'Content-Disposition': `attachment; filename="${hasil.fileName}"`,
        'Content-Length': hasil.data.length,
        'Access-Control-Expose-Headers': 'Content-Disposition',
      });
      res.end(hasil.data);
      return;
    }
    if (hasil === undefined) {
      res.writeHead(204).end();
      return;
    }
    const json = JSON.stringify(hasil);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(json);
  };

  async function tangani(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const method = (req.method ?? 'GET') as Method;
      const path = url.pathname.replace(/^\/api/, '') || '/';

      for (const rute of daftarRute) {
        if (rute.method !== method) continue;
        const cocok = rute.pola.exec(path);
        if (!cocok) continue;

        const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
        const user = token ? options.authenticate(token) : null;
        periksaAkses(rute.akses, user);

        const params = Object.fromEntries(
          rute.namaParam.map((nama, i) => [nama, decodeURIComponent(cocok[i + 1])]),
        );
        const body = method === 'GET' || method === 'DELETE' ? undefined : await bacaBody(req, options.maxBodyBytes);
        const hasil = await rute.handler({
          req,
          params,
          query: url.searchParams,
          body,
          user: user as Pengguna,
          token,
        });
        kirim(res, 200, hasil);
        return;
      }
      throw new HttpError(404, 'Endpoint tidak ditemukan.');
    } catch (error) {
      if (error instanceof HttpError) {
        kirim(res, error.status, { error: error.message });
        return;
      }
      console.error(error);
      kirim(res, 500, { error: 'Terjadi kesalahan pada server.' });
    }
  }

  return {
    get: buat('GET'),
    post: buat('POST'),
    put: buat('PUT'),
    patch: buat('PATCH'),
    delete: buat('DELETE'),
    /** Handler siap pakai untuk http.createServer / pengujian. */
    handler: (req: IncomingMessage, res: ServerResponse) => void tangani(req, res),
    listen(port: number): Server {
      return createServer((req, res) => void tangani(req, res)).listen(port);
    },
  };
}

export type Router = ReturnType<typeof createRouter>;
