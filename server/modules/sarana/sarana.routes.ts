import type { Router } from '../../http/router.ts';
import { idParam } from '../../lib/validasi.ts';
import type { SaranaService } from './sarana.service.ts';

export function saranaRoutes(r: Router, service: SaranaService) {
  r.get('/sarana', 'user', () => service.daftar());
  r.get('/sarana/:id', 'user', ({ params }) => service.detail(idParam(params.id)));
  r.get('/sarana/:id/jadwal', 'user', ({ params }) => service.jadwal(idParam(params.id)));

  r.post('/sarana', 'admin', ({ user, body }) => service.tambah(user, body));
  r.put('/sarana/:id', 'admin', ({ user, params, body }) => service.ubah(user, idParam(params.id), body));
  r.patch('/sarana/:id/status', 'admin', ({ user, params, body }) =>
    service.ubahStatus(user, idParam(params.id), body),
  );
  r.delete('/sarana/:id', 'admin', ({ user, params }) => service.hapus(user, idParam(params.id)));

  r.post('/sarana/:id/jadwal-tutup', 'admin', ({ user, params, body }) =>
    service.tambahJadwalTutup(user, idParam(params.id), body),
  );
  r.delete('/sarana/:id/jadwal-tutup/:idTutup', 'admin', ({ user, params }) =>
    service.hapusJadwalTutup(user, idParam(params.id), idParam(params.idTutup)),
  );
}
