import { Injectable } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase';
import { environment } from '../../../environments/environment';

export type PushPermissionState =
  | 'default'
  | 'granted'
  | 'denied'
  | 'unsupported';

@Injectable({ providedIn: 'root' })
export class PushService {
  constructor(
    private swPush: SwPush,
    private supabase: SupabaseService,
  ) {}

  // Stream de "el usuario ha tapeado un push". La app.component se suscribe
  // y enruta a notification.data.url (lo set la Edge Function: /tabs/waggle).
  get notificationClicks$() {
    return this.swPush.notificationClicks;
  }

  isSupported(): boolean {
    return this.swPush.isEnabled && !!(environment as any).vapidPublicKey;
  }

  getPermissionState(): PushPermissionState {
    if (!this.isSupported()) return 'unsupported';
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  }

  async subscribe(userId: string): Promise<void> {
    if (!this.isSupported()) return;

    const subscription = await this.swPush.requestSubscription({
      serverPublicKey: (environment as any).vapidPublicKey,
    });

    const json = subscription.toJSON();
    const { error } = await this.supabase.client
      .from('push_subscriptions')
      .upsert(
        {
          user_id: userId,
          endpoint: json.endpoint!,
          p256dh: json.keys!['p256dh']!,
          auth: json.keys!['auth']!,
          user_agent: navigator.userAgent,
        },
        { onConflict: 'endpoint' },
      );

    if (error) throw error;
  }

  async unsubscribe(): Promise<void> {
    if (!this.isSupported()) return;

    const sub = await firstValueFrom(this.swPush.subscription);
    if (!sub) return;

    await this.swPush.unsubscribe();

    await this.supabase.client
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', sub.endpoint);
  }
}
