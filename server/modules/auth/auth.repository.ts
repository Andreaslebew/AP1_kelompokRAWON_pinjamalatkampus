import { execute, queryOne, type Db } from '../../db/database.ts';

export interface PenggunaRow {
  id_user: number;
  nama: string;
  email: string;
  password_hash: string;
  peran: 'mahasiswa' | 'admin';
  nim: string | null;
  program_studi: string | null;
  no_hp: string | null;
  unit_kerja: string | null;
}

export function createAuthRepository(db: Db) {
  return {
    cariByEmail: (email: string) =>
      queryOne<PenggunaRow>(db, 'SELECT * FROM pengguna WHERE lower(email) = lower(?)', email),

    cariById: (id: number) => queryOne<PenggunaRow>(db, 'SELECT * FROM pengguna WHERE id_user = ?', id),

    simpanSesi(tokenHash: string, idUser: number, dibuat: string, kedaluwarsa: string) {
      execute(
        db,
        'INSERT INTO sesi (token_hash, id_user, dibuat_pada, kedaluwarsa_pada) VALUES (?, ?, ?, ?)',
        tokenHash, idUser, dibuat, kedaluwarsa,
      );
    },

    cariSesi: (tokenHash: string) =>
      queryOne<{ id_user: number; kedaluwarsa_pada: string }>(
        db,
        'SELECT id_user, kedaluwarsa_pada FROM sesi WHERE token_hash = ?',
        tokenHash,
      ),

    hapusSesi(tokenHash: string) {
      execute(db, 'DELETE FROM sesi WHERE token_hash = ?', tokenHash);
    },

    hapusSesiKedaluwarsa(sekarang: string) {
      execute(db, 'DELETE FROM sesi WHERE kedaluwarsa_pada < ?', sekarang);
    },
  };
}

export type AuthRepository = ReturnType<typeof createAuthRepository>;
