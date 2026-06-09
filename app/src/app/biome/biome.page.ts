import { Component, OnInit } from '@angular/core';
import * as L from 'leaflet';
import { GeolocationService } from 'src/app/core/services/geolocation';
import { geocode, GeocodeResult, reverseGeocode } from 'src/app/core/services/geocoding';
import { AlertController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { SupabaseService } from 'src/app/core/services/supabase';

@Component({
  selector: 'app-biome',
  templateUrl: './biome.page.html',
  styleUrls: ['./biome.page.scss'],
  standalone: false,
})
export class BiomePage implements OnInit {
  private map?: L.Map;
  private userMarker?: L.CircleMarker;
  private lotMarkers: L.Marker[] = [];
  private geocodeCache: Record<string, GeocodeResult> = {};
  private lastCenter?: { lat: number; lng: number };
  public radiusKm = 50; // default search radius in km

  ngOnInit() {}

  constructor(
    private geo: GeolocationService, 
    private alertCtrl: AlertController, 
    private lotsService: LotsService,
    private supabaseService: SupabaseService
  ) { 
    try {
      const raw = localStorage.getItem('geocodeCacheV2');
      if (raw) this.geocodeCache = JSON.parse(raw);
    } catch {}

    // Helper global temporal para el botón de reclamación
    (window as any).claimLotHelper = (lotId: string) => {
      this.claimLot(lotId);
    };
  }

  

  ionViewDidEnter() {
    this.initMap();
    // Ask user if they want to share location
    this.askForLocationPermission();
    // Leaflet needs to recalculate size when container is visible
    setTimeout(() => { try { this.map?.invalidateSize(); } catch {} }, 250);
  }

  ionViewWillLeave() {
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  private async initMap() {
    this.map = L.map('map', { center: [0, 0], zoom: 2 });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    // Do not request location here automatically — ask user explicitly first.
  }

  private async askForLocationPermission(){
    const alert = await this.alertCtrl.create({
      header: 'Ubicación Necesaria',
      message: 'Para poder ver los lotes de alimentos disponibles a tu alrededor, es necesario tener una ubicación aproximada. Por favor, comparte tu ubicación o introduce tu ciudad/barrio.',
      backdropDismiss: false,
      buttons: [
        { text: 'Introducir manualmente', handler: () => {
            void (async () => { try { await alert.dismiss(); } catch {} ; try { await this.promptForCoords(); } catch {} })();
          }
        },
        { text: 'Usar mi GPS', handler: () => {
            // Dismiss the alert before calling geolocation so the browser prompt isn't hidden
            void (async () => {
              try { await alert.dismiss(); } catch {}
              try {
                const pos = await this.geo.getCurrentPosition();
                console.log('Geolocation position:', pos);
                if (this.map) {
                  // small delay to let layout settle then invalidate size and center
                  setTimeout(() => {
                    try { this.map?.invalidateSize(); } catch (err) { console.warn('invalidateSize failed', err); }
                    try {
                      this.map?.setView([pos.lat, pos.lng], 15);
                      this.addUserMarker(pos.lat, pos.lng);
                      // open popup on user marker to confirm
                      try { this.userMarker?.openPopup(); } catch {}
                      void this.loadLotsAround(pos.lat, pos.lng, this.radiusKm);
                    } catch (err) { console.warn('setView/addMarker failed', err); }
                  }, 150);
                }
              } catch (e) {
                console.warn('user denied or error', e);
                // If permission was denied, offer instructions and manual coords input
                try {
                  const code = (e && (e as any).code) || (e && (e as any).errno);
                  if (code === 1) {
                    this.showGeoDeniedAlert();
                  } else if (code === 3) {
                    // Timeout
                    this.showGeoTimeoutAlert();
                  } else {
                    this.showGeoDeniedAlert(); // fallback
                  }
                } catch {}
              }
            })();
          }
        }
      ]
    });

    await alert.present();
  }

  private addUserMarker(lat:number,lng:number){
    if (!this.map) return;
    if (this.userMarker) this.userMarker.setLatLng([lat,lng]);
    else this.userMarker = L.circleMarker([lat,lng],{
      radius:8,color:'#2b8a3e',fillColor:'#2b8a3e',fillOpacity:0.9
    }).addTo(this.map).bindPopup('Tú estás aquí');
  }

  // Load real lots from Supabase, geocode their addresses and show markers near center
  private async loadLotsAround(lat:number,lng:number, radiusKm = 20) {
    if (!this.map) return;
    try {
      // remember last center for debug reloads
      this.lastCenter = { lat, lng };
      (window as any).__lastLotsCenter = this.lastCenter;
      // expose a helper to reload with a custom radius from the console
      (window as any).reloadLots = (r?: number) => { try { void this.loadLotsAround(lat, lng, r ?? radiusKm); } catch (e) { console.warn('reloadLots failed', e); } };
      // clear previous lot markers
      this.lotMarkers.forEach(m => m.remove()); this.lotMarkers = [];

      const lots = await this.lotsService.getAvailableLots();
      if (!lots || !lots.length) {
        console.log('loadLotsAround: no available lots returned from service');
        (window as any).__lastLotsDebug = [];
        return;
      }

      // Get address details for center (to compare city/postcode)
      let centerInfo: GeocodeResult | null = null;
      try { centerInfo = await reverseGeocode(lat, lng); } catch (e) { centerInfo = null; }

      // For each lot, geocode (with cache) and if within radius add marker
      const debug: any[] = [];
      for (const lot of lots) {
        const addr = (lot.address || '').trim();
        if (!addr) continue;

        let g: GeocodeResult | undefined = this.geocodeCache[addr];
        if (!g) {
          const r = await geocode(addr);
          if (!r) continue;
          g = r;
          this.geocodeCache[addr] = r;
          try { localStorage.setItem('geocodeCacheV2', JSON.stringify(this.geocodeCache)); } catch {}
        }

        const d = this.distanceKm(lat, lng, g.lat, g.lng);
        debug.push({ lotId: lot.id, addr, geocode: g, distanceKm: d });
        console.log('loadLotsAround: lot', lot.id, 'addr', addr, 'geocode', g, 'distanceKm', d.toFixed(3));
        // If within radius -> show
        let show = d <= radiusKm;
        // Otherwise, if center and lot share postal code or city name, show too
        try {
          const lotAddr = (g && (g as any).address) || null;
          const centerAddr = (centerInfo && (centerInfo as any).address) || null;
          if (!show && lotAddr && centerAddr) {
            const lotPost = (lotAddr.postcode || '').toString();
            const centerPost = (centerAddr.postcode || '').toString();
            const lotCity = (lotAddr.city || lotAddr.town || lotAddr.village || lotAddr.county || '').toString().toLowerCase();
            const centerCity = (centerAddr.city || centerAddr.town || centerAddr.village || centerAddr.county || '').toString().toLowerCase();
            if (lotPost && centerPost && lotPost === centerPost) show = true;
            if (!show && lotCity && centerCity && lotCity.includes(centerCity)) show = true;
            // also fallback: if displayName contains center city
            if (!show && centerCity && (g.displayName || '').toLowerCase().includes(centerCity)) show = true;
          }
        } catch (err) { /* ignore */ }

        if (show) {
          // create marker
          const getCategoryEmoji = (cat: string) => {
            const emojis: Record<string, string> = {
              'fruit': '🍎', 'vegetables': '🥦', 'bakery': '🍞', 'dairy': '🧀',
              'meat': '🥩', 'fish': '🐟', 'drinks': '🧃', 'canned': '🥫',
              'frozen': '🧊', 'other': '📦'
            };
            return emojis[cat] || '📦';
          };
          const emoji = getCategoryEmoji(lot.category);
          
          const html = `
            <div style="display:flex;flex-direction:column;align-items:center;position:relative;">
              <div style="width:48px;height:48px;border-radius:24px;background-color:#2b8a3e;color:white;display:flex;justify-content:center;align-items:center;font-size:24px;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.2);z-index:2;">
                ${emoji}
              </div>
              <div class="weight-badge" style="margin-top:-8px;background:#333;color:#fff;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:bold;z-index:3;box-shadow:0 2px 4px rgba(0,0,0,0.2);">
                ${lot.weight_kg}kg
              </div>
            </div>`;
          const icon = L.divIcon({ className: 'custom-div-icon', html, iconSize: [48, 64], iconAnchor: [24,64] });
          const marker = L.marker([g.lat, g.lng], { icon }).addTo(this.map);

          const getCategoryPhoto = (cat: string) => {
            const photos: Record<string, string> = {
              'fruit': '1610832958506-aa56368176cf',
              'vegetables': '1597362925123-77861d3fbac7',
              'bakery': '1509440159596-0249088772ff',
              'dairy': '1628088062820-0e0bd3115469',
              'meat': '1603048297172-c92544798d5e',
              'fish': '1615141982325-46f5409848bd',
              'drinks': '1556881286-fc6915169721',
              'canned': '1587049352847-81a56d773c1c',
              'frozen': '1550828520-4cb496926fc9',
              'other': '1542838132-92c53300491e'
            };
            const id = photos[cat] || '1542838132-92c53300491e';
            return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=320&h=150&q=80`;
          };
          const imageUrl = getCategoryPhoto(lot.category);
          
          const popupHtml = `
            <div style="margin:-14px -20px 10px -20px; border-radius: 12px 12px 0 0; overflow: hidden; height: 120px;">
              <img src="${imageUrl}" style="width:100%; height:100%; object-fit:cover; display:block;" onerror="this.src='https://loremflickr.com/320/150/food/all'"/>
            </div>
            <strong style="font-size:16px;">${lot.name}</strong>
            <div style="margin-top:6px; color:#555;">
              <span style="background:#2b8a3e; color:#fff; padding:2px 8px; border-radius:12px; font-weight:bold; font-size:12px;">${lot.weight_kg} kg</span>
              <span style="background:#f0f0f0; padding:2px 8px; border-radius:12px; font-size:12px; margin-left:4px; text-transform:capitalize;">${lot.category}</span>
            </div>
            <div style="margin-top:10px; font-size:13px; line-height:1.4;">${lot.address}</div>
            <div style="margin-top:4px; font-size:11px; color:#888; line-height:1.3;">${g.displayName}</div>
            <div style="margin-top:8px; font-size:12px; font-weight:bold; color:#2b8a3e;">A ${d.toFixed(2)} km de ti</div>
            <button onclick="window.claimLotHelper('${lot.id}')" style="margin-top:12px; background:#2b8a3e; color:white; border:none; padding:8px 12px; border-radius:6px; cursor:pointer; font-weight:bold; width:100%;">
              Reclamar Lote 📦
            </button>
          `;
          marker.bindPopup(popupHtml, { minWidth: 220 });
          this.lotMarkers.push(marker);
        }
      }
      (window as any).__lastLotsDebug = debug;
    } catch (err) {
      console.warn('loadLotsAround failed', err);
    }
  }

  // Haversine distance in km
  private distanceKm(lat1:number, lon1:number, lat2:number, lon2:number){
    const toRad = (v:number) => v * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(lat2-lat1);
    const dLon = toRad(lon2-lon1);
    const a = Math.sin(dLat/2)*Math.sin(dLat/2) + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)*Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  async recenter() {
    if (!this.map) return;
    try {
      const pos = await this.geo.getCurrentPosition();
      // ensure layout settled
      setTimeout(() => {
        try { this.map?.invalidateSize(); } catch (err) { console.warn('invalidateSize failed', err); }
        try { this.map?.setView([pos.lat, pos.lng], 15); } catch (err) { console.warn('setView failed', err); }
        if (this.userMarker) {
          this.userMarker.setLatLng([pos.lat, pos.lng]);
        } else {
          this.userMarker = L.circleMarker([pos.lat, pos.lng], {
            radius: 8,
            color: '#2b8a3e',
            fillColor: '#2b8a3e',
            fillOpacity: 0.9,
          }).addTo(this.map!);
        }
        try { this.userMarker?.openPopup(); } catch {}
        try { void this.loadLotsAround(pos.lat, pos.lng, this.radiusKm); } catch {}
      }, 120);
    } catch (err) {
      console.warn('Recenter failed', err);
      // if permission denied, show helper
      try { if ((err as any).code === 1) this.showGeoDeniedAlert(); } catch {}
    }
  }

  private async showGeoDeniedAlert(){
    const alert = await this.alertCtrl.create({
      header: 'Permiso de ubicación denegado',
      message: `No hemos podido acceder a tu ubicación. Para ver los lotes necesitas introducirla manualmente.`,
      backdropDismiss: false,
      buttons: [
        { text: 'Atrás', role: 'cancel', handler: () => { this.askForLocationPermission(); } },
        { text: 'Introducir manualmente', handler: () => { this.promptForCoords(); } }
      ]
    });
    await alert.present();
  }

  public async promptForCoords(){
    const alert = await this.alertCtrl.create({
      header: 'Introducir ubicación',
      message: 'Introduce latitud,longitud (ej: 38.345,-0.483) o Ciudad, País (ej: Valencia, España)',
      backdropDismiss: false,
      inputs: [
        { name: 'location', type: 'text', placeholder: 'lat,lng o Ciudad, País' },
      ],
      buttons: [
        { text: 'Atrás', role: 'cancel', handler: () => { this.askForLocationPermission(); } },
        { text: 'Ir', handler: async (data) => {
            const raw = (data.location || '').toString().trim();
            if (!raw) {
              this.promptForCoords();
              return;
            }
            // try parse as numeric pair
            const numericMatch = raw.match(/\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*/);
            if (numericMatch) {
              const lat = parseFloat(numericMatch[1]);
              const lng = parseFloat(numericMatch[2]);
              if (!isNaN(lat) && !isNaN(lng)){
                try { this.map?.setView([lat, lng], 15); this.addUserMarker(lat,lng); void this.loadLotsAround(lat,lng, this.radiusKm); } catch (e){ console.warn('manual setView failed', e); }
              }
              return;
            }

            // otherwise treat as address (city, country) and geocode
            try {
              const res = await geocode(raw);
              if (res) {
                try { this.map?.setView([res.lat, res.lng], 13); this.addUserMarker(res.lat,res.lng); void this.loadLotsAround(res.lat,res.lng, this.radiusKm); } catch (e){ console.warn('geocode setView failed', e); }
                return;
              } else {
                const fail = await this.alertCtrl.create({ header: 'No encontrado', message: 'No se ha encontrado la ubicación. Inténtalo de nuevo.', backdropDismiss: false, buttons: [{ text: 'OK', handler: () => this.promptForCoords() }] });
                await fail.present();
              }
            } catch (err) {
              console.warn('geocoding error', err);
              const fail = await this.alertCtrl.create({ header: 'Error', message: 'Error al buscar la ubicación. Comprueba tu conexión e inténtalo de nuevo.', backdropDismiss: false, buttons: [{ text: 'OK', handler: () => this.promptForCoords() }] });
              await fail.present();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  private async showGeoTimeoutAlert(){
    const alert = await this.alertCtrl.create({
      header: 'Tiempo de espera agotado',
      message: 'No se ha podido obtener tu ubicación a tiempo. Asegúrate de que el dispositivo tiene activada la localización y prueba de nuevo.',
      backdropDismiss: false,
      buttons: [
        { text: 'Atrás', role: 'cancel', handler: () => { this.askForLocationPermission(); } },
        { text: 'Reintentar GPS', handler: async () => { try { await this.recenter(); } catch {} } },
        { text: 'Introducir manualmente', handler: () => { this.promptForCoords(); } }
      ]
    });
    await alert.present();
  }

  async claimLot(lotId: string) {
    try {
      const { data: userData, error: userError } = await this.supabaseService.client.auth.getUser();
      if (userError || !userData?.user) {
        const authAlert = await this.alertCtrl.create({
          header: 'Sesión Requerida',
          message: 'Debes iniciar sesión con una cuenta de Polinizador para reclamar lotes.',
          buttons: ['OK']
        });
        await authAlert.present();
        return;
      }

      // Buscar el perfil para verificar rol de pollinator
      const { data: profile, error: profileError } = await this.supabaseService.client
        .from('profiles')
        .select('role')
        .eq('id', userData.user.id)
        .single();

      if (profileError || !profile || profile.role !== 'pollinator') {
        const roleAlert = await this.alertCtrl.create({
          header: 'Acceso Denegado',
          message: 'Solo los usuarios con rol de Polinizador pueden reclamar lotes.',
          buttons: ['OK']
        });
        await roleAlert.present();
        return;
      }

      // Obtener la lista de ONGs (receptores) activas para asignar el lote
      const { data: receptors, error: receptorsError } = await this.supabaseService.client
        .from('profiles')
        .select('id, name, email')
        .eq('role', 'receptor');

      if (receptorsError || !receptors || receptors.length === 0) {
        const noReceptorAlert = await this.alertCtrl.create({
          header: 'Sin Receptores',
          message: 'No hay ONGs (receptores) en el sistema para entregar el lote. Crea un usuario con rol "receptor" primero.',
          buttons: ['OK']
        });
        await noReceptorAlert.present();
        return;
      }

      // Crear las opciones para el diálogo de selección de ONG
      const inputs = receptors.map((r, index) => ({
        name: 'receptor',
        type: 'radio' as const,
        label: r.name || r.email || `ONG ${index + 1}`,
        value: r.id,
        checked: index === 0
      }));

      const claimConfirmAlert = await this.alertCtrl.create({
        header: 'Seleccionar ONG de Destino',
        message: 'Selecciona la ONG a la que vas a entregar este lote:',
        inputs,
        buttons: [
          { text: 'Cancelar', role: 'cancel' },
          {
            text: 'Confirmar Reclamación',
            handler: async (receptorId) => {
              if (!receptorId) return;

              // Insertar la reclamación en public.claims
              const { error: insertError } = await this.supabaseService.client
                .from('claims')
                .insert({
                  lot_id: lotId,
                  pollinator_id: userData.user.id,
                  receptor_id: receptorId
                });

              if (insertError) {
                console.error('Error al insertar reclamación:', insertError);
                const errAlert = await this.alertCtrl.create({
                  header: 'Error al Reclamar',
                  message: insertError.message,
                  buttons: ['OK']
                });
                await errAlert.present();
                return;
              }

              // Actualizar el estado del lote a 'claimed' en public.lots
              const { error: updateError } = await this.supabaseService.client
                .from('lots')
                .update({ status: 'claimed' })
                .eq('id', lotId);

              if (updateError) {
                console.error('Error al actualizar estado del lote:', updateError);
                const errAlert = await this.alertCtrl.create({
                  header: 'Error al Actualizar Lote',
                  message: updateError.message,
                  buttons: ['OK']
                });
                await errAlert.present();
                return;
              }

              // Mensaje de éxito
              const successAlert = await this.alertCtrl.create({
                header: '¡Reclamado!',
                message: 'Lote reclamado con éxito. Ahora puedes gestionarlo en la pestaña de Handshake.',
                buttons: ['OK']
              });
              await successAlert.present();

              // Forzar recarga del mapa en la última ubicación para refrescar marcadores
              if (this.lastCenter) {
                this.loadLotsAround(this.lastCenter.lat, this.lastCenter.lng, this.radiusKm);
              }
            }
          }
        ]
      });

      await claimConfirmAlert.present();
    } catch (error: any) {
      console.error('Error en el flujo de reclamación:', error);
    }
  }

}
