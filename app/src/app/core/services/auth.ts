import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, from, map } from 'rxjs';
import { Session, User, AuthChangeEvent } from '@supabase/supabase-js';
import { SupabaseService } from './supabase';
import { LoginPayload, SignupPayload, UserProfile } from 'src/app/models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  /**
   * Sesión actual (null si no hay usuario logueado).
   * Las pantallas y guards se suscriben aquí para reaccionar a cambios.
   */
  private readonly _session$ = new BehaviorSubject<Session | null>(null);
  readonly session$: Observable<Session | null> = this._session$.asObservable();

  /**
   * Indica si hay un usuario logueado. Útil para guards y *ngIf en templates.
   */
  readonly isAuthenticated$: Observable<boolean> = this.session$.pipe(
    map((session) => !!session)
  );

  constructor(private supabase: SupabaseService) {
    this.initSessionTracking();
  }

  /**
   * Recupera la sesión que persistió Supabase en localStorage y
   * se suscribe a cambios (login, logout, refresh de token).
   */
  private async initSessionTracking(): Promise<void> {
    const { data } = await this.supabase.client.auth.getSession();
    this._session$.next(data.session);

    this.supabase.client.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        this._session$.next(session);
      }
    );
  }

  /**
   * Registra un usuario nuevo (Join the Symbiosis).
   * Los campos extra (name, role, location) van en raw_user_meta_data
   * y el trigger handle_new_user los copia a public.profiles.
   */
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
        return data.user;
      })
    );
  }

  /**
   * Login con email y contraseña.
   */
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

  /**
   * Cierra sesión y limpia el estado local.
   */
  logout(): Observable<void> {
    return from(this.supabase.client.auth.signOut()).pipe(
      map(({ error }) => {
        if (error) throw error;
      })
    );
  }

  /**
   * Devuelve el profile (desde public.profiles) del usuario autenticado.
   * Útil para mostrar nombre, rol, etc. en la app.
   */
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

  /**
   * Helper síncrono: ¿hay sesión activa ahora mismo?
   * Útil para guards que necesitan responder al instante.
   */
  isAuthenticatedSync(): boolean {
    return !!this._session$.value;
  }
}