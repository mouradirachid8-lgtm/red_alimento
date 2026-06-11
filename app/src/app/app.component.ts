import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';

import { AuthService } from './core/services/auth';
import { PushService } from './core/services/push';
import { SupabaseService } from './core/services/supabase';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit, OnDestroy {
  /** Mientras `ready$` no emita true, mostramos el splash. */
  readonly ready$: Observable<boolean>;

  private clicksSub?: Subscription;
  private authUnsub?: () => void;

  constructor(
    private authService: AuthService,
    private router: Router,
    private supabase: SupabaseService,
    private pushService: PushService,
  ) {
    this.ready$ = this.authService.ready$;
  }

  ngOnInit() {
    // Re-suscribe push silenciosamente si el permiso ya estaba concedido.
    // Cubre tanto INITIAL_SESSION (usuario ya logueado al arrancar) como
    // SIGNED_IN (login fresco).
    const { data } = this.supabase.client.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user && this.pushService.getPermissionState() === 'granted') {
          try {
            await this.pushService.subscribe(session.user.id);
          } catch (e) {
            console.warn('Push re-subscribe failed', e);
          }
        }
      },
    );
    this.authUnsub = () => data.subscription.unsubscribe();

    // Routing al tapear un push (el SW abre la app y emite este evento)
    this.clicksSub = this.pushService.notificationClicks$.subscribe(event => {
      const url = (event.notification.data as { url?: string })?.url ?? '/tabs/waggle';
      this.router.navigateByUrl(url);
    });
  }

  ngOnDestroy() {
    this.authUnsub?.();
    this.clicksSub?.unsubscribe();
  }
}
