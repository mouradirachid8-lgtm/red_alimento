import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth-guard';

const routes: Routes = [
  // Rutas de auth protegidas por guestGuard (no acceder si ya hay sesión)
  {
    path: 'auth',
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        loadChildren: () => import('./auth/login/login.module').then(m => m.LoginPageModule)
      },
      {
        path: 'register',
        loadChildren: () => import('./auth/register/register.module').then(m => m.RegisterPageModule)
      },
      {
        path: 'recover',
        loadChildren: () => import('./auth/recover/recover.module').then(m => m.RecoverPageModule)
      },
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      }
    ]
  },

  // Ruta de reset: SIN guestGuard, porque Supabase crea una sesión
  // temporal al validar el token del email y guestGuard nos echaría.
  {
    path: 'auth/reset',
    loadChildren: () => import('./auth/reset/reset.module').then(m => m.ResetPageModule)
  },

  // Resto de la app (tabs)
  {
    path: '',
    canActivate: [authGuard],
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule)
  }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}