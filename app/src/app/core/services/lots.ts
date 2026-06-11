import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase';
import { Claim, CreateLotPayload, Lot, NgoLocation } from 'src/app/models';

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

  // Obtener lotes disponibles que no han caducado
  async getAvailableLots(): Promise<Lot[]> {
    const now = new Date().toISOString();

    const { data, error } = await this.supabase.client
      .from('lots')
      .select('*')
      .eq('status', 'available')
      .gte('expires_at', now);

    if (error) throw error;
    return (data || []) as Lot[];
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
      .is('cancelled_at', null)
      .maybeSingle();

    return (data as Claim) || null;
  }

  // POST /lots/:id/claim — reclama un lote disponible (Feature 4)
  // Inserta en la tabla `claims` y actualiza el status del lote.
  async claimLot(lotId: string, ngoLocationId?: string): Promise<void> {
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
      if (ngoLocationId) {
        claimInsert['ngo_location_id'] = ngoLocationId;
        // Obtenemos el ong_id de esa location para guardarlo como receptor_id
        const { data: loc } = await this.supabase.client
          .from('ngo_locations')
          .select('ong_id')
          .eq('id', ngoLocationId)
          .single();
        if (loc && loc.ong_id) {
          claimInsert['receptor_id'] = loc.ong_id;
        }
      }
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

    // 2. Comprobar si el lote ya ha caducado
    const { data: lotData } = await this.supabase.client
      .from('lots')
      .select('expires_at')
      .eq('id', lotId)
      .single();

    const isExpired = lotData && new Date(lotData.expires_at) < new Date();
    const newStatus = isExpired ? 'expired' : 'available';

    // 3. Actualizar el lote a 'available' o 'expired'
    const { error: lotError } = await this.supabase.client
      .from('lots')
      .update({ status: newStatus })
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
        .or(`pollinator_id.eq.${userId},receptor_id.eq.${userId}`)
        .is('cancelled_at', null);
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

  private distance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Obtener ONGs cercanas
  async getNearbyNgoLocations(userLat: number, userLng: number, radiusKm: number = 10): Promise<NgoLocation[]> {
    const { data, error } = await this.supabase.client
      .from('ngo_locations')
      .select('*');

    if (error) throw error;
    if (!data) return [];

    const locations: NgoLocation[] = data;
    
    // Filtrar por distancia localmente (Haversine)
    const nearbyLocations = locations.map(loc => {
      loc.distanceKm = this.distance(userLat, userLng, loc.lat, loc.lng);
      return loc;
    }).filter(loc => loc.distanceKm !== undefined && loc.distanceKm <= 40)
      .sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));

    return nearbyLocations;
  }

  // Obtener mis sedes (Para ONGs)
  async getMyNgoLocations(): Promise<NgoLocation[]> {
    const { data: userData, error: userError } = await this.supabase.client.auth.getUser();
    if (userError || !userData.user) throw new Error('No hay usuario logueado');

    const { data, error } = await this.supabase.client
      .from('ngo_locations')
      .select('*')
      .eq('ong_id', userData.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []) as NgoLocation[];
  }

  // Crear una nueva sede
  async createNgoLocation(name: string, address: string, contactPhone: string, lat: number, lng: number): Promise<void> {
    const { data: userData, error: userError } = await this.supabase.client.auth.getUser();
    if (userError || !userData.user) throw new Error('No hay usuario logueado');

    const { error } = await this.supabase.client
      .from('ngo_locations')
      .insert({
        ong_id: userData.user.id,
        name: name,
        address: address,
        lat: lat,
        lng: lng,
        contact_phone: contactPhone
      });

    if (error) throw error;
  }

  // Eliminar una sede
  async deleteNgoLocation(id: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('ngo_locations')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
  // Actualizar una sede
  async updateNgoLocation(id: string, name: string, address: string, contactPhone: string, lat: number, lng: number): Promise<void> {
    const { error } = await this.supabase.client
      .from('ngo_locations')
      .update({
        name: name,
        address: address,
        lat: lat,
        lng: lng,
        contact_phone: contactPhone
      })
      .eq('id', id);

    if (error) throw error;
  }
}