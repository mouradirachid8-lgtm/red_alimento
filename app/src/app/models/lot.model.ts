export type LotUrgency = 'low' | 'medium' | 'high';

export type LotStatus = 'available' | 'claimed' | 'delivered' | 'cancelled' | 'expired' | 'lost';

export const CATEGORY_MAP: Record<string, string> = {
  fruit: 'Frutas',
  vegetables: 'Verduras',
  bakery: 'Panadería',
  dairy: 'Lácteos',
  meat: 'Carne',
  fish: 'Pescado',
  drinks: 'Bebidas',
  canned: 'Conservas',
  frozen: 'Congelados',
  other: 'Otros'
};

export interface Lot {
  id: string;
  donor_id: string;
  name: string;
  description: string | null;
  weight_kg: number;
  category: string;
  urgency: LotUrgency;
  expires_at: string;
  address: string;
  status: LotStatus;
  created_at: string;
  expired_at: string | null;
}

export interface Claim {
  id: string;
  lot_id: string;
  pollinator_id: string | null;
  receptor_id: string | null;
  ngo_location_id: string | null;
  claimed_at: string;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
}

export interface CreateLotPayload {
  name: string;
  description: string;
  weight_kg: number;
  category: string;
  urgency: LotUrgency;
  expires_at: string;
  address: string;
}