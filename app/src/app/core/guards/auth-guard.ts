import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

/**
 * Guard que protege rutas que requieren sesión activa.
 * Si no hay usuario logueado, redirige a /auth/login.
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticatedSync()) {
    return true;
  }

  router.navigate(['/auth/login']);
  return false;
};

/**
 * Guard inverso: solo deja pasar si NO hay sesión.
 * Útil para /auth/login y /auth/register: si el usuario ya está logueado,
 * no tiene sentido enseñarle el login otra vez, lo mandamos a la app.
 */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticatedSync()) {
    return true;
  }

  router.navigate(['/tabs/biome']);
  return false;
};