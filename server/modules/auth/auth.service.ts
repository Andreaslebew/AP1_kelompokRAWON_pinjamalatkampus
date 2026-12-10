import { createHash, randomBytes } from 'node:crypto';
import { badRequest, unauthorized } from '../../http/errors.ts';
import { verifyPassword } from '../../lib/password.ts';
import { bodyObjek, teks } from '../../lib/validasi.ts';
import type { Jam, Pengguna } from '../../types.ts';
import type { AuthRepository, PenggunaRow } from './auth.repository.ts';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const toPengguna = (r: PenggunaRow): Pengguna => ({
  id: r.id_user,
  name: r.nama,
  email: r.email,
  role: r.peran,
  ...(r.nim && { nim: r.nim }),
  ...(r.program_studi && { programStudi: r.program_studi }),
  ...(r.no_hp && { noHp: r.no_hp }),
  ...(r.unit_kerja && { unit: r.unit_kerja }),
});

export function createAuthService(repo: AuthRepository, jam: Jam, sessionDays: number) {
  return {
    /** User.login() */
    login(body: unknown): { token: string; user: Pengguna } {
      const data = bodyObjek(body);
      const email = teks(data.email);
      const password = typeof data.password === 'string' ? data.password : '';
      if (!email || !password) throw badRequest('Email dan password wajib diisi.');

      const row = repo.cariByEmail(email);
      if (!row || !verifyPassword(password, row.password_hash)) {
        throw unauthorized('Email atau password salah.');
      }

      const sekarang = jam.now();
      const token = randomBytes(32).toString('hex');
      const kedaluwarsa = new Date(sekarang.getTime() + sessionDays * 86_400_000);
      repo.hapusSesiKedaluwarsa(sekarang.toISOString());
      repo.simpanSesi(hashToken(token), row.id_user, sekarang.toISOString(), kedaluwarsa.toISOString());
      return { token, user: toPengguna(row) };
    },

    /** User.logout() */
    logout(token: string) {
      repo.hapusSesi(hashToken(token));
    },

    /** Dipakai router untuk mengubah token menjadi pengguna. */
    authenticate(token: string): Pengguna | null {
      const sesi = repo.cariSesi(hashToken(token));
      if (!sesi || sesi.kedaluwarsa_pada < jam.now().toISOString()) return null;
      const row = repo.cariById(sesi.id_user);
      return row ? toPengguna(row) : null;
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
