import type { Router } from '../../http/router.ts';
import { idParam } from '../../lib/validasi.ts';
import type { SuratService } from './surat.service.ts';

export function suratRoutes(r: Router, service: SuratService) {
  r.get('/permohonan-surat', 'user', ({ user }) => service.daftarPermohonan(user));
  r.post('/permohonan-surat/kegiatan', 'mahasiswa', ({ user, body }) => service.ajukanKegiatan(user, body));
  r.post('/permohonan-surat/bauk', 'mahasiswa', ({ user, body }) => service.ajukanSuratBauk(user, body));
  r.post('/permohonan-surat/:id/setujui', 'admin', ({ user, params }) => service.setujui(user, idParam(params.id)));
  r.post('/permohonan-surat/:id/tolak', 'admin', ({ user, params, body }) =>
    service.tolak(user, idParam(params.id), body),
  );
  r.get('/permohonan-surat/:id/berkas', 'user', ({ user, params }) => service.unduhBerkas(user, idParam(params.id)));

  r.get('/surat', 'mahasiswa', ({ user, query }) => service.daftarSurat(user, query.get('jenis')));
  r.get('/surat/:id/unduh', 'user', ({ user, params }) => service.unduhSurat(user, idParam(params.id)));

  r.post('/lampiran/:id/verifikasi', 'admin', ({ user, params, body }) =>
    service.verifikasiLampiran(user, idParam(params.id), body),
  );
}
