import { queryAll, queryOne, type Db } from '../../db/database.ts';
import type { JenisSurat } from '../../types.ts';

interface UnitRow {
  kode: string;
  nama: string;
  kelola_sarana: number;
  jenis_surat_terbit: JenisSurat | null;
  perlu_penyerahan: number;
}

export interface UnitDto {
  code: string;
  name: string;
  kelolaSarana: boolean;
  jenisSuratTerbit: JenisSurat | null;
  /** Surat yang wajib dilampirkan untuk meminjam sarana milik unit ini. */
  syaratSurat: JenisSurat[];
  perluPenyerahan: boolean;
}

export function createUnitRepository(db: Db) {
  const syaratSurat = (kode: string) =>
    queryAll<{ jenis_surat: JenisSurat }>(
      db,
      'SELECT jenis_surat FROM unit_syarat_surat WHERE unit_kode = ? ORDER BY jenis_surat',
      kode,
    ).map((r) => r.jenis_surat);

  const toDto = (r: UnitRow): UnitDto => ({
    code: r.kode,
    name: r.nama,
    kelolaSarana: r.kelola_sarana === 1,
    jenisSuratTerbit: r.jenis_surat_terbit,
    syaratSurat: syaratSurat(r.kode),
    perluPenyerahan: r.perlu_penyerahan === 1,
  });

  return {
    daftar: (): UnitDto[] => queryAll<UnitRow>(db, 'SELECT * FROM unit ORDER BY rowid').map(toDto),
    cari(kode: string): UnitDto | undefined {
      const row = queryOne<UnitRow>(db, 'SELECT * FROM unit WHERE kode = ?', kode);
      return row ? toDto(row) : undefined;
    },
    syaratSurat,
  };
}

export type UnitRepository = ReturnType<typeof createUnitRepository>;
