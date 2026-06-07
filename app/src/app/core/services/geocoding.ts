export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
  address?: any;
}

/**
 * Minimal geocoding helper using Nominatim (OpenStreetMap).
 * Returns the first result or null.
 */
export async function geocode(query: string): Promise<GeocodeResult | null> {
  if (!query || typeof query !== 'string') return null;
  const q = query.trim();
  if (!q) return null;
  
  // prefer results inside Spain and request address details
  const buildUrl = (qq: string) => 'https://nominatim.openstreetmap.org/search?format=json&limit=10&addressdetails=1&countrycodes=es&q=' + encodeURIComponent(qq);

  const postalMatch = q.match(/\b(\d{5})\b/);
  const postal = postalMatch ? postalMatch[1] : null;

  try {
    let url = buildUrl(q);
    let resp = await fetch(url, { headers: { 'Accept': 'application/json' } });
    
    if (!resp.ok) {
      console.warn('Geocode fetch failed', resp.status);
      return null;
    }
    
    let items = await resp.json();
    let best = null;

    if (items && items.length > 0) {
      if (postal) {
        // Try exact postal code
        best = items.find((it: any) => it.address && it.address.postcode && it.address.postcode.includes(postal));
        // If no exact match, try matching the first 3 digits of the postal code (same city/area)
        if (!best) {
          const prefix = postal.substring(0, 3);
          best = items.find((it: any) => it.address && it.address.postcode && it.address.postcode.startsWith(prefix));
        }
      }
      
      if (!best) {
        best = items[0];
      }
    }

    // Fallback: if we had a postal code but the best result is in a completely different area (different prefix),
    // we query just the postal code to ensure we at least drop the pin in the right city/neighborhood.
    if (postal && (!best || (best.address && best.address.postcode && !best.address.postcode.startsWith(postal.substring(0, 3))))) {
      const fallbackUrl = buildUrl(postal + ' España');
      const resp2 = await fetch(fallbackUrl, { headers: { 'Accept': 'application/json' } });
      if (resp2.ok) {
        const items2 = await resp2.json();
        if (items2 && items2.length > 0) {
          best = items2[0];
        }
      }
    }

    // If still no result, retry by appending country
    if (!best) {
      url = buildUrl(q + ', España');
      resp = await fetch(url, { headers: { 'Accept': 'application/json' } });
      if (resp.ok) {
        items = await resp.json();
        best = items && items.length > 0 ? items[0] : null;
      }
    }

    if (!best) return null;
    const lat = parseFloat(best.lat);
    const lng = parseFloat(best.lon || best.lng);
    if (isNaN(lat) || isNaN(lng)) return null;
    return { lat, lng, displayName: best.display_name || '', address: best.address || null };
  } catch (err) {
    console.warn('Geocode failed', err);
    return null;
  }
}

// Reverse geocode lat/lng to get address details (uses same Nominatim service)
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const resp = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!resp.ok) return null;
    const it = await resp.json();
    if (!it) return null;
    const parsedLat = parseFloat(it.lat || it.latitude || lat as any);
    const parsedLng = parseFloat(it.lon || it.longitude || lng as any);
    return { lat: parsedLat, lng: parsedLng, displayName: it.display_name || '', address: it.address || null };
  } catch (err) {
    console.warn('Reverse geocode failed', err);
    return null;
  }
}
