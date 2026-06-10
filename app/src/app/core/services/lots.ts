import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase';
import { Claim, CreateLotPayload, Lot } from 'src/app/models';

@Injectable({
  providedIn: 'root',
})
export class LotsService {

  constructor(private supabase: SupabaseService) { }

  // Crea un lote en Supabase asociado al usuario que ha iniciado sesión.
  async createLot(payload: CreateLotPayload): Promise<Lot> {
    const { data: userData, error: userError } =
      await this.supabase.client.auth.getUser();

    if (userError) throw userError;
    if (!userData.user) throw new Error('No hay usuario logueado');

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

    if (error) throw error;
    return data as Lot;
  }

  // Obtener lotes disponibles y los reclamados por el usuario
  async getAvailableLots(): Promise<Lot[]> {
    const { data: userData } = await this.supabase.client.auth.getUser();
    const userId = userData?.user?.id;

    // 1. Obtener lotes disponibles
    const { data: availableData, error: availableError } = await this.supabase.client
      .from('lots')
      .select('*')
      .eq('status', 'available');

    if (availableError) throw availableError;
    const availableLots = (availableData || []) as Lot[];

    if (!userId) {
      return availableLots;
    }

    // 2. Obtener reclamaciones del usuario para incluir sus lotes reclamados
    const { data: claimsData, error: claimsError } = await this.supabase.client
      .from('claims')
      .select('lot_id')
      .or(`pollinator_id.eq.${userId},receptor_id.eq.${userId}`);

    if (claimsError) throw claimsError;
    const claimedLotIds = (claimsData || []).map(c => c.lot_id);

    if (claimedLotIds.length === 0) {
      return availableLots;
    }

    // 3. Obtener los detalles de esos lotes reclamados por el usuario
    const { data: claimedLotsData, error: claimedLotsError } = await this.supabase.client
      .from('lots')
      .select('*')
      .in('id', claimedLotIds);

    if (claimedLotsError) throw claimedLotsError;
    const claimedLots = (claimedLotsData || []) as Lot[];

    // Combinar y evitar duplicados
    const combined = [...availableLots];
    for (const lot of claimedLots) {
      if (!combined.some(l => l.id === lot.id)) {
        combined.push(lot);
      }
    }

    return combined;
  }

  // GET /lots/:id — obtiene un lote por su ID (Feature 4)
  async getLotById(id: string): Promise<Lot> {
    const { data, error } = await this.supabase.client
      .from('lots')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data as Lot;
  }

  // Obtiene la reclamación de un lote si existe (para el usuario actual)
  async getClaimForLot(lotId: string): Promise<Claim | null> {
    const { data } = await this.supabase.client
      .from('claims')
      .select('*')
      .eq('lot_id', lotId)
      .maybeSingle();

    return (data as Claim) || null;
  }

  // POST /lots/:id/claim — reclama un lote disponible (Feature 4)
  // Inserta en la tabla `claims` y actualiza el status del lote.
  async claimLot(lotId: string): Promise<void> {
    const { data: userData, error: userError } =
      await this.supabase.client.auth.getUser();

    if (userError) throw userError;
    if (!userData.user) throw new Error('No hay usuario logueado');

    const userId = userData.user.id;

    // Obtener el rol del usuario para saber qué columna rellenar
    const { data: profile } = await this.supabase.client
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    const role = profile?.role ?? 'pollinator';
    const claimInsert: Record<string, string> = {
      lot_id: lotId,
      claimed_at: new Date().toISOString(),
    };

    if (role === 'receptor') {
      claimInsert['receptor_id'] = userId;
    } else {
      claimInsert['pollinator_id'] = userId;
    }

    // 1. Insertar la reclamación en la tabla claims
    const { error: claimError } = await this.supabase.client
      .from('claims')
      .insert(claimInsert);

    if (claimError) throw claimError;

    // 2. Actualizar el status del lote a 'claimed'
    const { error: lotError } = await this.supabase.client
      .from('lots')
      .update({ status: 'claimed' })
      .eq('id', lotId);

    if (lotError) throw lotError;
  }

  // POST /lots/:id/cancel — cancela una reclamación activa (Feature 6)
  // El pollinator/receptor cancela su claim y el lote vuelve a 'available'.
  async cancelClaim(lotId: string, reason: string, comment?: string): Promise<void> {
    const { data: userData, error: userError } =
      await this.supabase.client.auth.getUser();
    if (userError) throw userError;
    if (!userData.user) throw new Error('No hay usuario logueado');
    const userId = userData.user.id;

    const cancelNote = comment ? `${reason}: ${comment}` : reason;

    // 1. Actualizar el claim con la razón de cancelación
    const { error: claimError } = await this.supabase.client
      .from('claims')
      .update({
        cancelled_at: new Date().toISOString(),
        cancel_reason: cancelNote,
      })
      .or(`pollinator_id.eq.${userId},receptor_id.eq.${userId}`)
      .eq('lot_id', lotId);

    if (claimError) throw claimError;

    // 2. Devolver el lote a 'available'
    const { error: lotError } = await this.supabase.client
      .from('lots')
      .update({ status: 'available' })
      .eq('id', lotId);

    if (lotError) throw lotError;
  }

  // Cancela un lote completo (solo el donor puede hacerlo) (Feature 6)
  async cancelLot(lotId: string, reason: string, comment?: string): Promise<void> {
    const cancelNote = comment ? `${reason}: ${comment}` : reason;

    const { error } = await this.supabase.client
      .from('lots')
      .update({ status: 'cancelled' })
      .eq('id', lotId);

    if (error) throw error;

    // Si había un claim activo, también lo marcamos como cancelado
    await this.supabase.client
      .from('claims')
      .update({
        cancelled_at: new Date().toISOString(),
        cancel_reason: cancelNote,
      })
      .eq('lot_id', lotId)
      .is('cancelled_at', null);
  }

  // GET /lots/mine — lotes propios según rol (Feature 6)
  async getMyLots(): Promise<Lot[]> {
    const { data: userData, error: userError } =
      await this.supabase.client.auth.getUser();
    if (userError) throw userError;
    if (!userData.user) throw new Error('No hay usuario logueado');
    const userId = userData.user.id;

    const { data: profile } = await this.supabase.client
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    const role = profile?.role ?? 'pollinator';

    if (role === 'donor') {
      const { data, error } = await this.supabase.client
        .from('lots')
        .select('*')
        .eq('donor_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Lot[];
    } else {
      const { data: claims, error: claimsError } = await this.supabase.client
        .from('claims')
        .select('lot_id')
        .or(`pollinator_id.eq.${userId},receptor_id.eq.${userId}`);
      if (claimsError) throw claimsError;

      const lotIds = (claims || []).map((c: any) => c.lot_id);
      if (lotIds.length === 0) return [];

      const { data, error } = await this.supabase.client
        .from('lots')
        .select('*')
        .in('id', lotIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Lot[];
    }
  }
}