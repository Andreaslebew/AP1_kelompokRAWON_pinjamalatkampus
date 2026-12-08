import type { Router } from '../../http/router.ts';
import { idParam } from '../../lib/validasi.ts';
import type { PeminjamanService } from './peminjaman.service.ts';
import type { PengembalianService } from './pengembalian.service.ts';

export function peminjamanRoutes(r: Router, peminjaman: PeminjamanService, pengembalian: PengembalianService) {
  r.get('/peminjaman', 'user', ({ user }) => peminjaman.daftar(user));
  r.post('/peminjaman', 'mahasiswa', ({ user, body }) => peminjaman.ajukan(user, body));
  r.post('/peminjaman/:id/batalkan', 'mahasiswa', ({ user, params }) => peminjaman.batalkan(user, idParam(params.id)));

  r.post('/peminjaman/:id/setujui', 'admin', ({ user, params }) => peminjaman.setujui(user, idParam(params.id)));
  r.post('/peminjaman/:id/tolak', 'admin', ({ user, params, body }) =>
    peminjaman.tolak(user, idParam(params.id), body),
  );
  r.post('/peminjaman/:id/penyerahan', 'admin', ({ user, params, body }) =>
    peminjaman.serahkanKunci(user, idParam(params.id), body),
  );
  r.post('/peminjaman/:id/pengingat', 'admin', ({ user, params }) => peminjaman.ingatkan(user, idParam(params.id)));

  r.post('/peminjaman/:id/pengembalian', 'mahasiswa', ({ user, params, body }) =>
    pengembalian.ajukan(user, idParam(params.id), body),
  );
  r.post('/peminjaman/:id/verifikasi-pengembalian', 'admin', ({ user, params, body }) =>
    pengembalian.verifikasi(user, idParam(params.id), body),
  );
}
