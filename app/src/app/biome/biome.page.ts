import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { GeolocationService } from 'src/app/core/services/geolocation';
import { geocode, GeocodeResult, reverseGeocode } from 'src/app/core/services/geocoding';
import { AlertController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { Lot, CATEGORY_MAP } from 'src/app/models';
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

  // ── Preview card state ──
  selectedLot: Lot | null = null;
  selectedLotGeo: GeocodeResult | null = null;
  selectedLotDistKm: number | null = null;

  ngOnInit() { }

  translateCategory(category: string): string {
    return CATEGORY_MAP[category] || category;
  }

  constructor(
    private geo: GeolocationService,
    private alertCtrl: AlertController,
    private lotsService: LotsService,
    private router: Router,
    private supabaseService: SupabaseService
  ) {
    try {
      const raw = localStorage.getItem('geocodeCacheV2');
      if (raw) this.geocodeCache = JSON.parse(raw);
    } catch { }

    // Helper global temporal para el botón de reclamación
    (window as any).claimLotHelper = (lotId: string) => {
      this.claimLot(lotId);
    };
  }

  ionViewDidEnter() {
    this.closePreview(); // Clear any stale selected lot state
    this.initMap();
    
    const savedLat = localStorage.getItem('userLat');
    const savedLng = localStorage.getItem('userLng');
    
    if (savedLat && savedLng) {
      const lat = parseFloat(savedLat);
      const lng = parseFloat(savedLng);
      setTimeout(() => {
        try { this.map?.invalidateSize(); } catch (err) { console.warn('invalidateSize failed', err); }
        try {
          this.map?.setView([lat, lng], 15);
          this.addUserMarker(lat, lng);
          try { this.userMarker?.openPopup(); } catch { }
          void this.loadLotsAround(lat, lng, this.radiusKm);
        } catch (err) { console.warn('setView/addMarker failed', err); }
      }, 150);
    } else {
      // Ask user if they want to share location
      this.askForLocationPermission();
    }
    
    // Leaflet needs to recalculate size when container is visible
    setTimeout(() => { try { this.map?.invalidateSize(); } catch { } }, 250);
  }

  ionViewWillLeave() {
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
    this.userMarker = undefined;
    this.lotMarkers = [];
    this.selectedLot = null;
  }

  private async initMap() {
    this.map = L.map('map', { center: [0, 0], zoom: 2 });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);
  }

  private async askForLocationPermission() {
    const alert = await this.alertCtrl.create({
      header: 'Ubicación Necesaria',
      message: 'Para poder ver los lotes de alimentos disponibles a tu alrededor, es necesario tener una ubicación aproximada. Por favor, comparte tu ubicación o introduce tu ciudad/barrio.',
      backdropDismiss: false,
      buttons: [
        {
          text: 'Introducir manualmente', handler: () => {
            void (async () => { try { await alert.dismiss(); } catch { }; try { await this.promptForCoords(); } catch { } })();
          }
        },
        {
          text: 'Usar mi GPS', handler: () => {
            void (async () => {
              try { await alert.dismiss(); } catch { }
              try {
                const pos = await this.geo.getCurrentPosition();
                console.log('Geolocation position:', pos);
                localStorage.setItem('userLat', pos.lat.toString());
                localStorage.setItem('userLng', pos.lng.toString());
                if (this.map) {
                  setTimeout(() => {
                    try { this.map?.invalidateSize(); } catch (err) { console.warn('invalidateSize failed', err); }
                    try {
                      this.map?.setView([pos.lat, pos.lng], 15);
                      this.addUserMarker(pos.lat, pos.lng);
                      try { this.userMarker?.openPopup(); } catch { }
                      void this.loadLotsAround(pos.lat, pos.lng, this.radiusKm);
                    } catch (err) { console.warn('setView/addMarker failed', err); }
                  }, 150);
                }
              } catch (e) {
                console.warn('user denied or error', e);
                try {
                  const code = (e && (e as any).code) || (e && (e as any).errno);
                  if (code === 1) {
                    this.showGeoDeniedAlert();
                  } else if (code === 3) {
                    this.showGeoTimeoutAlert();
                  } else {
                    this.showGeoDeniedAlert();
                  }
                } catch { }
              }
            })();
          }
        }
      ]
    });

    await alert.present();
  }

  private addUserMarker(lat: number, lng: number) {
    if (!this.map) return;
    if (this.userMarker) this.userMarker.setLatLng([lat, lng]);
    else this.userMarker = L.circleMarker([lat, lng], {
      radius: 8, color: '#2b8a3e', fillColor: '#2b8a3e', fillOpacity: 0.9
    }).addTo(this.map).bindPopup('Tú estás aquí');
  }

  private async loadLotsAround(lat: number, lng: number, radiusKm = 20) {
    if (!this.map) return;
    try {
      this.lastCenter = { lat, lng };
      (window as any).__lastLotsCenter = this.lastCenter;
      (window as any).reloadLots = (r?: number) => { try { void this.loadLotsAround(lat, lng, r ?? radiusKm); } catch (e) { console.warn('reloadLots failed', e); } };
      this.lotMarkers.forEach(m => m.remove()); this.lotMarkers = [];

      const lots = await this.lotsService.getAvailableLots();
      if (!lots || !lots.length) {
        console.log('loadLotsAround: no available lots returned from service');
        (window as any).__lastLotsDebug = [];
        return;
      }

      let centerInfo: GeocodeResult | null = null;
      try { centerInfo = await reverseGeocode(lat, lng); } catch (e) { centerInfo = null; }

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
          try { localStorage.setItem('geocodeCacheV2', JSON.stringify(this.geocodeCache)); } catch { }
        }

        const d = this.distanceKm(lat, lng, g.lat, g.lng);
        debug.push({ lotId: lot.id, addr, geocode: g, distanceKm: d });
        console.log('loadLotsAround: lot', lot.id, 'addr', addr, 'geocode', g, 'distanceKm', d.toFixed(3));
        let show = d <= radiusKm;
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
            if (!show && centerCity && (g.displayName || '').toLowerCase().includes(centerCity)) show = true;
          }
        } catch (err) { /* ignore */ }

        if (show) {
          const isClaimed = lot.status === 'claimed';
          const urgencyColor = isClaimed ? '#6200ea' : (lot.urgency === 'high' ? '#e67e22' : lot.urgency === 'medium' ? '#f39c12' : '#2b8a3e');
          const getCategoryEmoji = (cat: string) => {
            const emojis: Record<string, string> = {
              'fruit': '🍎', 'vegetables': '🥦', 'bakery': '🍞', 'dairy': '🧀',
              'meat': '🥩', 'fish': '🐟', 'drinks': '🧃', 'canned': '🥫',
              'frozen': '🧊', 'other': '📦'
            };
            return emojis[cat] || '📦';
          };
          const emoji = getCategoryEmoji(lot.category);
          const badgeHtml = isClaimed
            ? `<div style="position:absolute;top:0;right:0;width:18px;height:18px;background:#4caf50;color:white;border-radius:9px;font-size:11px;display:flex;justify-content:center;align-items:center;border:1.5px solid white;font-weight:bold;z-index:4;">✓</div>`
            : '';

          const html = `
            <div style="display:flex;flex-direction:column;align-items:center;position:relative;">
              <div style="width:52px;height:52px;border-radius:26px;background-color:${urgencyColor};color:white;display:flex;justify-content:center;align-items:center;font-size:26px;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.2);z-index:2;position:relative;">
                ${emoji}
                ${badgeHtml}
              </div>
              <div class="weight-badge" style="margin-top:-8px;background:#333;color:#fff;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:bold;z-index:3;box-shadow:0 2px 4px rgba(0,0,0,0.2);">
                ${lot.weight_kg}kg
              </div>
            </div>`;
          const icon = L.divIcon({ className: 'custom-div-icon', html, iconSize: [52, 68], iconAnchor: [26, 68] });
          const marker = L.marker([g.lat, g.lng], { icon }).addTo(this.map);

          // On click: open the preview card instead of a popup
          const capturedLot = lot;
          const capturedGeo = g;
          const capturedDist = d;
          marker.on('click', () => {
            this.openPreview(capturedLot, capturedGeo, capturedDist);
          });

          this.lotMarkers.push(marker);
        }
      }
      (window as any).__lastLotsDebug = debug;
    } catch (err) {
      console.warn('loadLotsAround failed', err);
    }
  }

  // ── Preview card ──

  openPreview(lot: Lot, geo: GeocodeResult, distKm: number) {
    this.selectedLot = lot;
    this.selectedLotGeo = geo;
    this.selectedLotDistKm = distKm;
  }

  closePreview() {
    this.selectedLot = null;
    this.selectedLotGeo = null;
    this.selectedLotDistKm = null;
  }

  get selectedLotImage(): string {
    if (!this.selectedLot) return '';
    const photos: Record<string, string> = {
      'fruit': '1488459716781-31db52582fe9',
      'vegetables': '1512621776951-a57141f2eefd',
      'bakery': '1546069901-ba6e2a865bc1',
      'dairy': '1550583724-b2692b85b150',
      'meat': '1529692236671-f1f6cf9683ba',
      'fish': '1519708227418-c8fd9a32b7a2',
      'drinks': '1513558161293-cdaf765ed2fd',
      'canned': '1553531384-397c80973a15',
      'frozen': '1574513685419-27a3c3ce1363',
      'other': '1493770348161-369560ae357d'
    };
    const id = photos[this.selectedLot.category] || '1493770348161-369560ae357d';
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=320&h=140&q=80`;
  }

  handleImageError(event: any) {
    event.target.src = 'https://images.unsplash.com/photo-1493770348161-369560ae357d?auto=format&fit=crop&w=320&h=140&q=80';
  }

  get selectedLotDistance(): string {
    if (this.selectedLotDistKm == null) return '—';
    const m = Math.round(this.selectedLotDistKm * 1000);
    return m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`;
  }

  get selectedLotExpiry(): string {
    if (!this.selectedLot) return '—';
    const now = new Date().getTime();
    const exp = new Date(this.selectedLot.expires_at).getTime();
    const diffMs = exp - now;
    if (diffMs <= 0) return 'Cad.';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h`;
  }

  goToDetail() {
    if (!this.selectedLot) return;
    const distLabel = this.selectedLotDistance;
    const params: any = { dist: distLabel };
    if (this.lastCenter) {
      params['lat'] = this.lastCenter.lat;
      params['lng'] = this.lastCenter.lng;
    }
    this.router.navigate(['/tabs/biome/lot', this.selectedLot.id], { queryParams: params });
  }

  // ── Haversine distance in km ──
  private distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const toRad = (v: number) => v * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  async recenter() {
    if (!this.map) return;
    try {
      const pos = await this.geo.getCurrentPosition();
      localStorage.setItem('userLat', pos.lat.toString());
      localStorage.setItem('userLng', pos.lng.toString());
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
        try { this.userMarker?.openPopup(); } catch { }
        try { void this.loadLotsAround(pos.lat, pos.lng, this.radiusKm); } catch { }
      }, 120);
    } catch (err) {
      console.warn('Recenter failed', err);
      try { if ((err as any).code === 1) this.showGeoDeniedAlert(); } catch { }
    }
  }

  private async showGeoDeniedAlert() {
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

  public async promptForCoords() {
    const alert = await this.alertCtrl.create({
      header: 'Introducir ubicación',
      message: 'Introduce latitud,longitud (ej: 38.345,-0.483) o Ciudad, País (ej: Valencia, España)',
      backdropDismiss: false,
      inputs: [
        { name: 'location', type: 'text', placeholder: 'lat,lng o Ciudad, País' },
      ],
      buttons: [
        { text: 'Atrás', role: 'cancel', handler: () => { this.askForLocationPermission(); } },
        {
          text: 'Ir', handler: async (data) => {
            const raw = (data.location || '').toString().trim();
            if (!raw) {
              this.promptForCoords();
              return;
            }
            const numericMatch = raw.match(/\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*/);
            if (numericMatch) {
              const lat = parseFloat(numericMatch[1]);
              const lng = parseFloat(numericMatch[2]);
              if (!isNaN(lat) && !isNaN(lng)) {
                localStorage.setItem('userLat', lat.toString());
                localStorage.setItem('userLng', lng.toString());
                try { this.map?.setView([lat, lng], 15); this.addUserMarker(lat, lng); try { this.userMarker?.openPopup(); } catch { } void this.loadLotsAround(lat, lng, this.radiusKm); } catch (e) { console.warn('manual setView failed', e); }
              }
              return;
            }

            try {
              const res = await geocode(raw);
              if (res) {
                localStorage.setItem('userLat', res.lat.toString());
                localStorage.setItem('userLng', res.lng.toString());
                try { this.map?.setView([res.lat, res.lng], 13); this.addUserMarker(res.lat, res.lng); try { this.userMarker?.openPopup(); } catch { } void this.loadLotsAround(res.lat, res.lng, this.radiusKm); } catch (e) { console.warn('geocode setView failed', e); }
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

  private async showGeoTimeoutAlert() {
    const alert = await this.alertCtrl.create({
      header: 'Tiempo de espera agotado',
      message: 'No se ha podido obtener tu ubicación a tiempo. Asegúrate de que el dispositivo tiene activada la localización y prueba de nuevo.',
      backdropDismiss: false,
      buttons: [
        { text: 'Atrás', role: 'cancel', handler: () => { this.askForLocationPermission(); } },
        { text: 'Reintentar GPS', handler: async () => { try { await this.recenter(); } catch { } } },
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
      const inputs = receptors.map((r: { id: string; name?: string; email?: string }, index: number) => ({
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
