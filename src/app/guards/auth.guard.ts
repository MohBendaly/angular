import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Bloque l'accès à /admin pour tout utilisateur qui n'a pas le rôle ADMIN. */
export const adminGuard: CanActivateFn = () => {
  const auth   = inject(AuthService);
  const router = inject(Router);

  if (auth.isAdmin()) {
    return true;
  }

  // Redirige vers /home sans exposer la raison
  router.navigate(['/home']);
  return false;
};
