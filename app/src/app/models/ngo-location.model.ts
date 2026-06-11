export interface NgoLocation {
  id: string;
  ong_id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  contact_phone: string | null;
  created_at: string;
  
  // Campo opcional para UI
  distanceKm?: number;
}
