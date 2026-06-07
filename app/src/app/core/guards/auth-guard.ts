import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

/**
 * Guard que protege rutas que requieren sesión activa.
 * Espera a que el AuthService haya terminado de inicializar antes de decidir.
 */
export const authGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const authenticated = await authService.waitUntilReady();
  if (authenticated) {
    return true;
  }

  router.navigate(['/auth/login']);
  return false;
};

/**
 * Guard inverso: solo deja pasar si NO hay sesión.
 */
export const guestGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const authenticated = await authService.waitUntilReady();
  if (!authenticated) {
    return true;
  }

  router.navigate(['/tabs/biome']);
  return false;
};