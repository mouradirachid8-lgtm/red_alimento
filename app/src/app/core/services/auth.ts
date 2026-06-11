import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, filter, firstValueFrom, from, map } from 'rxjs';
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { SupabaseService } from './supabase';
import { LoginPayload, SignupPayload, UserProfile } from 'src/app/models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  /**
   * Sesión actual (null si no hay usuario logueado).
   */
  private readonly _session$ = new BehaviorSubject<Session | null>(null);
  readonly session$: Observable<Session | null> = this._session$.asObservable();

  /**
   * Flag interno: true cuando ya hemos consultado la sesión inicial de
   * Supabase (sea cual sea el resultado). Antes de eso, los guards deben
   * esperar.
   */
  private readonly _ready$ = new BehaviorSubject<boolean>(false);
  readonly ready$: Observable<boolean> = this._ready$.asObservable();

  readonly isAuthenticated$: Observable<boolean> = this.session$.pipe(
    map((session) => !!session)
  );

  constructor(private supabase: SupabaseService) {
    this.initSessionTracking();
  }

  private async initSessionTracking(): Promise<void> {
    const { data } = await this.supabase.client.auth.getSession();
    this._session$.next(data.session);
    this._ready$.next(true);

    this.supabase.client.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        this._session$.next(session);
      }
    );
  }

  /**
   * Espera a que la sesión inicial esté lista y devuelve si hay usuario
   * autenticado. Lo usan los guards.
   */
  async waitUntilReady(): Promise<boolean> {
    await firstValueFrom(this._ready$.pipe(filter((ready) => ready)));
    return !!this._session$.value;
  }

  signup(payload: SignupPayload): Observable<User | null> {
    const request = this.supabase.client.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: {
          name: payload.name,
          role: payload.role,
          location: payload.location,
        },
      },
    });

    return from(request).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        const user = data.user;

        const tryUpsertProfile = async () => {
          if (!user) return;
          const profile = {
            id: user.id,
            email: payload.email,
            name: payload.name || '',
            role: payload.role || 'pollinator',
            location: payload.location || '',
          };
          try {
            const { error: upsertError } = await this.supabase.client
              .from('profiles')
              .upsert(profile, { onConflict: 'id' });
            if (upsertError) console.warn('profiles upsert failed', upsertError);
          } catch (e) {
            console.warn('profiles upsert exception', e);
          }
        };

        // If signup returned a session (authed immediately), upsert now.
        if ((data as any).session && (data as any).session.user) {
          void tryUpsertProfile();
        } else {
          // Otherwise the user may need to confirm email; listen once for auth state change
          const sub = this.supabase.client.auth.onAuthStateChange((event, session) => {
            if (session && session.user && user && session.user.id === user.id) {
              void tryUpsertProfile();
              try { sub.data?.subscription.unsubscribe(); } catch {}
            }
          });
        }

        return user;
      })
    );
  }

  login(payload: LoginPayload): Observable<Session> {
    const request = this.supabase.client.auth.signInWithPassword({
      email: payload.email,
      password: payload.password,
    });

    return from(request).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        return data.session;
      })
    );
  }

  logout(): Observable<void> {
    return from(this.supabase.client.auth.signOut()).pipe(
      map(({ error }) => {
        if (error) throw error;
      })
    );
  }

  getCurrentProfile(): Observable<UserProfile | null> {
    const session = this._session$.value;
    if (!session) {
      return from(Promise.resolve(null));
    }

    const request = this.supabase.client
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    return from(request).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        return data as UserProfile;
      })
    );
  }

  isAuthenticatedSync(): boolean {
    return !!this._session$.value;
  }
  /**
 * Envía un email con un enlace para restablecer la contraseña.
 */
sendPasswordRecovery(email: string): Observable<void> {
  const request = this.supabase.client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset`,
  });

  return from(request).pipe(
    map(({ error }) => {
      if (error) throw error;
    })
  );
}

/**
 * Actualiza la contraseña del usuario autenticado.
 * Se usa en la pantalla /auth/reset, después de que Supabase haya
 * validado el token del email y creado una sesión temporal.
 */
updatePassword(newPassword: string): Observable<void> {
  const request = this.supabase.client.auth.updateUser({
    password: newPassword,
  });

  return from(request).pipe(
    map(({ error }) => {
      if (error) throw error;
    })
  );
}
}