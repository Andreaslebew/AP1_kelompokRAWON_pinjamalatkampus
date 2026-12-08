export type UserRole = 'mahasiswa' | 'staf';

/** Sesi tersimpan di browser. Token dipakai untuk setiap panggilan API. */
export interface AuthSession {
  email: string;
  role: UserRole;
  token: string;
  nama: string;
  nim?: string;
  unit?: string;
}

export const AUTH_STORAGE_KEY = 'rawon_auth_session';

export function getAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.token === 'string' &&
      typeof parsed.nama === 'string' &&
      (parsed.role === 'mahasiswa' || parsed.role === 'staf')
    ) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
