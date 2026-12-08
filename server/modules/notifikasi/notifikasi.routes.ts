import type { Router } from '../../http/router.ts';
import type { NotifikasiService } from './notifikasi.service.ts';

export function notifikasiRoutes(r: Router, service: NotifikasiService) {
  r.get('/notifikasi', 'user', ({ user }) => service.daftar(user.id));
  r.post('/notifikasi/baca-semua', 'user', ({ user }) => service.bacaSemua(user.id));
}
