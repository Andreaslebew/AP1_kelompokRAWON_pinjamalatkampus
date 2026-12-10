import { config as defaultConfig, type Config } from './config.ts';
import { openDatabase, type Db } from './db/database.ts';
import { createRouter } from './http/router.ts';
import { createBerkasStore } from './lib/berkas.ts';
import { jamSistem, type Jam } from './types.ts';
import { createAuthRepository } from './modules/auth/auth.repository.ts';
import { authRoutes } from './modules/auth/auth.routes.ts';
import { createAuthService } from './modules/auth/auth.service.ts';
import { createKerusakanRepository } from './modules/kerusakan/kerusakan.repository.ts';
import { kerusakanRoutes } from './modules/kerusakan/kerusakan.routes.ts';
import { createKerusakanService } from './modules/kerusakan/kerusakan.service.ts';
import { createLaporanRepository } from './modules/laporan/laporan.repository.ts';
import { laporanRoutes } from './modules/laporan/laporan.routes.ts';
import { createNotifikasiRepository } from './modules/notifikasi/notifikasi.repository.ts';
import { notifikasiRoutes } from './modules/notifikasi/notifikasi.routes.ts';
import { createNotifier, createNotifikasiService } from './modules/notifikasi/notifikasi.service.ts';
import { createPeminjamanRepository } from './modules/peminjaman/peminjaman.repository.ts';
import { peminjamanRoutes } from './modules/peminjaman/peminjaman.routes.ts';
import { createPeminjamanAkses, createPeminjamanService } from './modules/peminjaman/peminjaman.service.ts';
import { createPengembalianRepository } from './modules/peminjaman/pengembalian.repository.ts';
import { createPengembalianService } from './modules/peminjaman/pengembalian.service.ts';
import { createSaranaRepository } from './modules/sarana/sarana.repository.ts';
import { saranaRoutes } from './modules/sarana/sarana.routes.ts';
import { createSaranaService } from './modules/sarana/sarana.service.ts';
import { createSuratRepository } from './modules/surat/surat.repository.ts';
import { suratRoutes } from './modules/surat/surat.routes.ts';
import { createSuratService } from './modules/surat/surat.service.ts';
import { createUnitRepository } from './modules/unit/unit.repository.ts';
import { unitRoutes } from './modules/unit/unit.routes.ts';

export interface AppOptions {
  db?: Db;
  config?: Config;
  jam?: Jam;
}

/**
 * Merakit seluruh aplikasi: repository -> service -> routes.
 * Menambah fitur baru = membuat modul baru di server/modules lalu mendaftarkannya di sini.
 */
export function createApp({ config = defaultConfig, jam = jamSistem, db = openDatabase(config.dbPath) }: AppOptions = {}) {
  const berkas = createBerkasStore(config.uploadDir, config.maxUploadBytes);
  const timezone = config.timezone;

  // Repository (akses SQL)
  const unitRepo = createUnitRepository(db);
  const saranaRepo = createSaranaRepository(db);
  const suratRepo = createSuratRepository(db);
  const peminjamanRepo = createPeminjamanRepository(db);
  const pengembalianRepo = createPengembalianRepository(db);

  // Layanan bersama
  const notifikasiRepo = createNotifikasiRepository(db);
  const notifier = createNotifier(notifikasiRepo, jam);
  const authService = createAuthService(createAuthRepository(db), jam, config.sessionDays);

  // Layanan domain
  const saranaService = createSaranaService({ repo: saranaRepo, unitRepo, jam, timezone });
  const suratService = createSuratService({ db, repo: suratRepo, saranaRepo, unitRepo, notifier, berkas, jam, timezone });
  const akses = createPeminjamanAkses(peminjamanRepo);
  const peminjamanService = createPeminjamanService({
    db, repo: peminjamanRepo, pengembalianRepo, saranaRepo, suratRepo, unitRepo, notifier, jam, timezone, akses,
  });
  const pengembalianService = createPengembalianService({
    db, repo: pengembalianRepo, peminjamanRepo, saranaRepo, akses, peminjaman: peminjamanService, notifier, jam, timezone,
  });
  const kerusakanService = createKerusakanService({
    repo: createKerusakanRepository(db), akses, notifier, berkas, jam,
  });

  // Routing
  const router = createRouter({
    authenticate: (token) => authService.authenticate(token),
    maxBodyBytes: config.maxBodyBytes,
  });
  authRoutes(router, authService);
  unitRoutes(router, unitRepo);
  saranaRoutes(router, saranaService);
  suratRoutes(router, suratService);
  peminjamanRoutes(router, peminjamanService, pengembalianService);
  kerusakanRoutes(router, kerusakanService);
  laporanRoutes(router, createLaporanRepository(db), unitRepo);
  notifikasiRoutes(router, createNotifikasiService(notifikasiRepo));

  return { router, db };
}
