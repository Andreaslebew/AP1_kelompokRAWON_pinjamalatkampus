import type { Router } from '../../http/router.ts';
import type { AuthService } from './auth.service.ts';

export function authRoutes(r: Router, service: AuthService) {
  r.post('/auth/login', 'public', ({ body }) => service.login(body));
  r.post('/auth/logout', 'user', ({ token }) => service.logout(token));
  r.get('/auth/me', 'user', ({ user }) => user);
}
