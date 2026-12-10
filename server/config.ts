import path from 'node:path';

const dariRoot = (p: string) => path.resolve(process.cwd(), p);

/** Semua pengaturan server dibaca dari environment, dengan nilai bawaan untuk development. */
export const config = {
  port: Number(process.env.PORT ?? 3001),
  dbPath: process.env.DB_PATH ?? dariRoot('server/storage/pinjam-alat.db'),
  uploadDir: process.env.UPLOAD_DIR ?? dariRoot('server/storage/uploads'),
  timezone: process.env.APP_TIMEZONE ?? 'Asia/Jakarta',
  sessionDays: 7,
  maxUploadBytes: 5 * 1024 * 1024,
  maxBodyBytes: 8 * 1024 * 1024,
};

export type Config = typeof config;
