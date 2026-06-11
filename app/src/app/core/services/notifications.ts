import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { SupabaseService } from './supabase';
import { AppNotification } from '../../models';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  constructor(private supabase: SupabaseService) {}

  async list(): Promise<AppNotification[]> {
    const { data, error } = await this.supabase.client
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async unreadCount(): Promise<number> {
    const { count, error } = await this.supabase.client
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .is('read_at', null);

    if (error) throw error;
    return count ?? 0;
  }

  async markRead(id: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .is('read_at', null);

    if (error) throw error;
  }

  async markAllRead(): Promise<void> {
    const { error } = await this.supabase.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .is('read_at', null);

    if (error) throw error;
  }

  // Stream de notificaciones nuevas para este usuario, vía Supabase Realtime.
  // El canal se cierra automáticamente cuando el Observable se da de baja.
  onNewNotification(userId: string): Observable<AppNotification> {
    return new Observable<AppNotification>(subscriber => {
      const channel = this.supabase.client
        .channel(`notifications-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          payload => {
            subscriber.next(payload.new as AppNotification);
          }
        )
        .subscribe();

      return () => {
        this.supabase.client.removeChannel(channel);
      };
    });
  }
}
