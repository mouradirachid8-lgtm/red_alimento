import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase';
import { CreateLotPayload, Lot } from 'src/app/models';

@Injectable({
  providedIn: 'root',
})
export class LotsService {

  // Inyecta el cliente de Supabase para poder usar la base de datos.
  constructor(private supabase: SupabaseService) {}

  // Crea un lote en Supabase asociado al usuario que ha iniciado sesión.
  async createLot(payload: CreateLotPayload): Promise<Lot> {
    const { data: userData, error: userError } =
      await this.supabase.client.auth.getUser();

    if (userError) {
      throw userError;
    }

    if (!userData.user) {
      throw new Error('No hay usuario logueado');
    }

    const { data, error } = await this.supabase.client
      .from('lots')
      .insert({
        donor_id: userData.user.id,
        name: payload.name.trim(),
        description: payload.description.trim() || null,
        weight_kg: payload.weight_kg,
        category: payload.category,
        urgency: payload.urgency,
        expires_at: payload.expires_at,
        address: payload.address.trim(),
        status: 'available',
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Lot;
  }

  // Obtener lotes disponibles
  async getAvailableLots(): Promise<Lot[]> {
    const { data, error } = await this.supabase.client
      .from('lots')
      .select('*')
      .eq('status', 'available');

    if (error) throw error;
    return (data || []) as Lot[];
  }
}