import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';

import { AuthService } from './core/services/auth';
import { PushService } from './core/services/push';
import { SupabaseService } from './core/services/supabase';
import { NotificationsService } from './core/services/notifications';
import { ToastController } from '@ionic/angular';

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
  private newNotifSub?: Subscription;
  private authUnsub?: () => void;

  constructor(
    private authService: AuthService,
    private router: Router,
    private supabase: SupabaseService,
    private pushService: PushService,
    private notificationsService: NotificationsService,
    private toastController: ToastController,
  ) {
    this.ready$ = this.authService.ready$;
  }

  ngOnInit() {
    // Re-suscribe push silenciosamente si el permiso ya estaba concedido.
    // Cubre tanto INITIAL_SESSION (usuario ya logueado al arrancar) como
    // SIGNED_IN (login fresco).
    const { data } = this.supabase.client.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          if (this.pushService.getPermissionState() === 'granted') {
            try {
              await this.pushService.subscribe(session.user.id);
            } catch (e) {
              console.warn('Push re-subscribe failed', e);
            }
          }

          // In-app notifications toast
          if (!this.newNotifSub) {
            this.newNotifSub = this.notificationsService
              .onNewNotification(session.user.id)
              .subscribe(async (notif) => {
                const toast = await this.toastController.create({
                  header: notif.title,
                  message: notif.body,
                  duration: 5000,
                  position: 'top',
                  icon: 'trophy',
                  cssClass: 'premium-toast achievement-toast',
                  buttons: [
                    {
                      text: 'Ver',
                      role: 'cancel',
                      handler: () => {
                        this.router.navigateByUrl('/tabs/impact');
                      }
                    }
                  ]
                });
                await toast.present();
              });
          }
        } else {
          this.newNotifSub?.unsubscribe();
          this.newNotifSub = undefined;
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
