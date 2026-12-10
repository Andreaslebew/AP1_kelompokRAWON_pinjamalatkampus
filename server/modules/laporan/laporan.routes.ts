import { badRequest, forbidden } from '../../http/errors.ts';
import type { Router } from '../../http/router.ts';
import { isTanggal } from '../../lib/validasi.ts';
import type { UnitRepository } from '../unit/unit.repository.ts';
import type { LaporanRepository } from './laporan.repository.ts';

/** Use case "Melihat laporan peminjaman per badan" (admin badan pengelola sarana). */
export function laporanRoutes(r: Router, repo: LaporanRepository, unitRepo: UnitRepository) {
  r.get('/laporan/peminjaman', 'admin', ({ user, query }) => {
    if (!user.unit || !unitRepo.cari(user.unit)?.kelolaSarana) throw forbidden('Laporan hanya untuk badan pengelola sarana.');
    const dari = query.get('dari') || null;
    const sampai = query.get('sampai') || null;
    if ((dari && !isTanggal(dari)) || (sampai && !isTanggal(sampai))) throw badRequest('Rentang tanggal tidak valid.');
    return repo.rekapPerUnit(dari, sampai);
  });
}
