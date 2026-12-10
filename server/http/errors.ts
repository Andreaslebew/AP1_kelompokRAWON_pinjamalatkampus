/** Error yang diterjemahkan langsung menjadi respons HTTP dengan pesan berbahasa Indonesia. */
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (pesan: string) => new HttpError(400, pesan);
export const unauthorized = (pesan = 'Silakan login terlebih dahulu.') => new HttpError(401, pesan);
export const forbidden = (pesan = 'Anda tidak memiliki akses untuk aksi ini.') => new HttpError(403, pesan);
export const notFound = (pesan = 'Data tidak ditemukan.') => new HttpError(404, pesan);
export const conflict = (pesan: string) => new HttpError(409, pesan);
