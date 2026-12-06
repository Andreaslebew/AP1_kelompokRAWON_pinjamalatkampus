export type UserRole = 'mahasiswa' | 'staf';

export interface AuthSession {
  email: string;
  role: UserRole;
}

export const AUTH_STORAGE_KEY = 'rawon_auth_session';

export function detectRoleFromEmail(email: string): UserRole | null {
  const normalized = email.trim().toLowerCase();
  if (normalized.endsWith('@mhs.ubhinus.ac.id')) {
    return 'mahasiswa';
  }
  if (normalized.endsWith('@ubhinus.ac.id') || normalized.endsWith('@staf.ubhinus.ac.id')) {
    return 'staf';
  }
  return null;
}

export function getAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.email === 'string' &&
      (parsed.role === 'mahasiswa' || parsed.role === 'staf')
    ) {
      return { email: parsed.email, role: parsed.role };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
