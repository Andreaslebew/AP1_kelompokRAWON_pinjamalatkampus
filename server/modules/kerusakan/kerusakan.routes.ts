import type { Router } from '../../http/router.ts';
import { idParam } from '../../lib/validasi.ts';
import type { KerusakanService } from './kerusakan.service.ts';

export function kerusakanRoutes(r: Router, service: KerusakanService) {
  r.post('/peminjaman/:id/laporan-kerusakan', 'mahasiswa', ({ user, params, body }) =>
    service.lapor(user, idParam(params.id), body),
  );
  r.get('/laporan-kerusakan', 'admin', ({ user }) => service.daftar(user));
  r.post('/laporan-kerusakan/:id/tangani', 'admin', ({ user, params }) => service.tangani(user, idParam(params.id)));
  r.get('/laporan-kerusakan/:id/foto', 'admin', ({ user, params }) => service.foto(user, idParam(params.id)));
}
