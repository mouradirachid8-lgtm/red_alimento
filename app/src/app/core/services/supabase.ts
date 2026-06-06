import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private readonly _client: SupabaseClient;

  constructor() {
    this._client = createClient(
      environment.supabase.url,
      environment.supabase.anonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }

  /**
   * Cliente raw de Supabase. Usar para queries directas, storage, realtime, etc.
   * Los servicios de cada feature lo inyectan y lo usan a su gusto.
   */
  get client(): SupabaseClient {
    return this._client;
  }
}