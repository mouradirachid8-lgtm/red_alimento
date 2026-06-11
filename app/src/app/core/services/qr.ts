import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase';
import { Lot } from 'src/app/models';

export interface QRGenerateResponse {
  token: string;
  qr_payload: string;
  expires_at: string;
}

export interface QRValidateResponse {
  message: string;
  lot: Lot;
  delivered_at: string;
}

@Injectable({
  providedIn: 'root',
})
export class QRService {
  constructor(private supabase: SupabaseService) {}

  /**
   * Genera un token QR firmado (solo rol receptor).
   */
  async generateQRToken(): Promise<QRGenerateResponse> {
    const { data, error } = await this.supabase.client.functions.invoke<QRGenerateResponse>(
      'qr-generate',
      { method: 'POST' }
    );

    if (error) {
      throw error;
    }
    if (!data) {
      throw new Error('No data returned from qr-generate');
    }

    return data;
  }

  /**
   * Valida un token QR escaneado (solo rol pollinator).
   */
  async validateQRToken(lotId: string, qrPayload: string): Promise<QRValidateResponse> {
    const { data, error } = await this.supabase.client.functions.invoke<QRValidateResponse>(
      'qr-validate',
      {
        method: 'POST',
        body: { lot_id: lotId, qr_payload: qrPayload },
      }
    );

    if (error) {
      throw error;
    }
    if (!data) {
      throw new Error('No data returned from qr-validate');
    }

    return data;
  }

  /**
   * Obtiene los lotes reclamados por el pollinator autenticado que están pendientes de entrega.
   */
  async getMyClaimedLots(): Promise<any[]> {
    const { data: userData, error: userError } = await this.supabase.client.auth.getUser();
    if (userError || !userData.user) {
      throw new Error('No hay usuario autenticado');
    }

    // Consulta las reclamaciones activas del pollinator e incluye los detalles del lote y el destino
    const { data, error } = await this.supabase.client
      .from('claims')
      .select('*, lots(*), ngo_locations(*)')
      .eq('pollinator_id', userData.user.id)
      .is('delivered_at', null)
      .is('cancelled_at', null);

    if (error) {
      throw error;
    }

    return data || [];
  }
}
