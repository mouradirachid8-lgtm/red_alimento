export type LotUrgency = 'low' | 'medium' | 'high';

export type LotStatus = 'available' | 'claimed' | 'delivered' | 'cancelled';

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