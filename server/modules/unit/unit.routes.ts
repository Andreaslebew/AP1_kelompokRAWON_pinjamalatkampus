import type { Router } from '../../http/router.ts';
import type { UnitRepository } from './unit.repository.ts';

export function unitRoutes(r: Router, repo: UnitRepository) {
  r.get('/unit', 'user', () => repo.daftar());
}
