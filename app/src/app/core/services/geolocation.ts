import { Injectable } from '@angular/core';

export interface LatLng { lat: number; lng: number }

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  async getCurrentPosition(options?: PositionOptions): Promise<LatLng> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation no está disponible en este navegador'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => reject(err),
        // Increase default timeout to 30s (some devices take longer to resolve)
        options || { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }
      );
    });
  }

  watchPosition(success: (pos: LatLng) => void, error?: (err: any) => void, options?: PositionOptions) {
    if (!navigator.geolocation) {
      error?.(new Error('Geolocation no está disponible'));
      return undefined;
    }

    const id = navigator.geolocation.watchPosition(
      (p) => success({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => error?.(e),
      options || { enableHighAccuracy: true }
    );

    return id;
  }

  clearWatch(id?: number) {
    if (id !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(id);
  }
}
