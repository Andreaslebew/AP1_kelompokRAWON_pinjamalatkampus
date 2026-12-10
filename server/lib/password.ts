import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Format tersimpan: scrypt$<salt>$<hash> (hex). */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(plain: string, tersimpan: string): boolean {
  const [skema, salt, hash] = tersimpan.split('$');
  if (skema !== 'scrypt' || !salt || !hash) return false;
  const kandidat = scryptSync(plain, salt, 64);
  const asli = Buffer.from(hash, 'hex');
  return kandidat.length === asli.length && timingSafeEqual(kandidat, asli);
}
