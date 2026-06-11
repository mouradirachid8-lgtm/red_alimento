import { Component, OnInit, ViewChild, ElementRef, NgZone } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NavController, ToastController, ModalController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { AuthService } from 'src/app/core/services/auth';
import { Lot, CATEGORY_MAP } from 'src/app/models';
import { geocode, GeocodeResult } from 'src/app/core/services/geocoding';
import { SelectReceptorModalComponent } from './select-receptor-modal/select-receptor-modal.component';

@Component({
  selector: 'app-lot-detail',
  templateUrl: './lot-detail.page.html',
  styleUrls: ['./lot-detail.page.scss'],
  standalone: false,
})
export class LotDetailPage implements OnInit {
  @ViewChild('sliderTrack') sliderTrack!: ElementRef<HTMLElement>;

  lot: Lot | null = null;
  isLoading = true;
  error: string | null = null;
  isClaiming = false;
  claimed = false;
  isOwner = false;
  donorName = 'Logística Simbiótica';

  // Slider state
  sliderPos = 0;
  sliderFill = 0;
  public sliderDragging = false;
  private sliderStartX = 0;
  private sliderTrackWidth = 0;
  private readonly THUMB_SIZE = 60; // px (44px thumb + 8px each side padding)
  private readonly CLAIM_THRESHOLD = 0.85; // 85% of track width

  // Coordenadas del usuario (pasadas como query params desde BiomePage)
  private userLat?: number;
  private userLng?: number;
  private lotGeo: GeocodeResult | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private lotsService: LotsService,
    private authService: AuthService,
    private toastCtrl: ToastController,
    private ngZone: NgZone,
    private navCtrl: NavController,
    private modalCtrl: ModalController
  ) { }

  ionViewWillEnter() {
    const id = this.route.snapshot.paramMap.get('id');
    const lat = this.route.snapshot.queryParamMap.get('lat') || localStorage.getItem('userLat');
    const lng = this.route.snapshot.queryParamMap.get('lng') || localStorage.getItem('userLng');
    if (lat) this.userLat = parseFloat(lat);
    if (lng) this.userLng = parseFloat(lng);

    if (!id) {
      this.error = 'ID de lote no encontrado.';
      this.isLoading = false;
      return;
    }
    this.loadLot(id);
  }

  ngOnInit() {}

  translateCategory(category: string): string {
    return CATEGORY_MAP[category] || category;
  }

  private async loadLot(id: string) {
    try {
      this.lot = await this.lotsService.getLotById(id);

      const profile = await this.authService.getCurrentProfile().toPromise();
      if (profile && profile.id === this.lot.donor_id) {
        this.isOwner = true;
      }

      // Check if already claimed by looking at the claims table
      if (this.lot.status === 'claimed' || this.lot.status === 'delivered') {
        const claim = await this.lotsService.getClaimForLot(id);
        if (claim) {
          // Get current user to check if they are the claimer
          if (profile && (claim.pollinator_id === profile.id || claim.receptor_id === profile.id)) {
            this.claimed = true;
          }
        }
      }

      // Obtener coords del lote para distancia
      try {
        const raw = localStorage.getItem('geocodeCacheV2');
        let cache = raw ? JSON.parse(raw) : {};
        const addr = this.lot.address.trim();
        this.lotGeo = cache[addr];
        if (!this.lotGeo) {
          this.lotGeo = await geocode(addr);
          if (this.lotGeo) {
            cache[addr] = this.lotGeo;
            localStorage.setItem('geocodeCacheV2', JSON.stringify(cache));
          }
        }
      } catch (e) { console.warn('Geocode lot error', e); }
    } catch (e: any) {
      this.error = 'No se pudo cargar el lote. Inténtalo de nuevo.';
      console.error('loadLot error', e);
    } finally {
      this.isLoading = false;
    }
  }

  get categoryImage(): string {
    if (!this.lot) return '';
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
    const id = photos[this.lot.category] || '1493770348161-369560ae357d';
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&h=440&q=80`;
  }

  handleImageError(event: any) {
    event.target.src = 'https://images.unsplash.com/photo-1493770348161-369560ae357d?auto=format&fit=crop&w=800&h=440&q=80';
  }

  get expiryLabel(): string {
    if (!this.lot) return '';
    const now = new Date().getTime();
    const exp = new Date(this.lot.expires_at).getTime();
    const diffMs = exp - now;
    if (diffMs <= 0) return 'Caducado';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${mins} minutos`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} horas`;
    return `${Math.floor(hours / 24)} días`;
  }

  get distanceLabel(): string {
    if (this.userLat == null || this.userLng == null || !this.lot || !this.lotGeo) return '—';
    // Distance is calculated in BiomePage but we receive it via query param as label
    const d = this.route.snapshot.queryParamMap.get('dist');
    if (d) return d;

    const R = 6371; // km
    const lat1 = this.userLat;
    const lon1 = this.userLng;
    const lat2 = this.lotGeo.lat;
    const lon2 = this.lotGeo.lng;

    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distKm = R * c;

    return distKm < 1 ? `${Math.round(distKm * 1000)}m` : `${distKm.toFixed(1)}km`;
  }

  goBack() {
    this.navCtrl.back();
  }

  // ── Slider: Touch events ──

  onSliderTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    this.startDrag(touch.clientX);
  }

  onSliderTouchMove(event: TouchEvent) {
    if (!this.sliderDragging) return;
    event.preventDefault();
    const touch = event.touches[0];
    this.moveDrag(touch.clientX);
  }

  onSliderTouchEnd(_event: TouchEvent) {
    this.endDrag();
  }

  // ── Slider: Mouse events (desktop testing) ──

  onSliderMouseDown(event: MouseEvent) {
    this.startDrag(event.clientX);
    const moveHandler = (e: MouseEvent) => this.ngZone.run(() => this.moveDrag(e.clientX));
    const upHandler = () => {
      this.ngZone.run(() => this.endDrag());
      window.removeEventListener('mousemove', moveHandler);
      window.removeEventListener('mouseup', upHandler);
    };
    window.addEventListener('mousemove', moveHandler);
    window.addEventListener('mouseup', upHandler);
  }

  private startDrag(clientX: number) {
    if (this.isClaiming) return;
    this.sliderDragging = true;
    this.sliderStartX = clientX;
    const el = this.sliderTrack?.nativeElement;
    this.sliderTrackWidth = el ? el.getBoundingClientRect().width : 300;
  }

  private moveDrag(clientX: number) {
    if (!this.sliderDragging) return;
    const delta = clientX - this.sliderStartX;
    const maxPos = this.sliderTrackWidth - this.THUMB_SIZE;
    const newPos = Math.max(0, Math.min(delta, maxPos));
    this.sliderPos = newPos;
    this.sliderFill = newPos;
  }

  private async endDrag() {
    if (!this.sliderDragging) return;
    this.sliderDragging = false;

    const maxPos = this.sliderTrackWidth - this.THUMB_SIZE;
    const progress = this.sliderPos / maxPos;

    if (progress >= this.CLAIM_THRESHOLD) {
      if (this.claimed) {
        // ── Cancel the claim ──
        await this.doCancel();
      } else {
        // ── Claim the lot ──
        await this.doClaim();
      }
    } else {
      // ── Snap back ──
      this.sliderPos = 0;
      this.sliderFill = 0;
    }
  }

  private doCancel() {
    if (!this.lot) return;
    this.sliderPos = 0;
    this.sliderFill = 0;
    this.router.navigate(['/tabs/cancel-lot'], {
      queryParams: {
        lotId:    this.lot.id,
        name:     this.lot.name,
        weight:   this.lot.weight_kg,
        isDonor:  'false',
      }
    });
  }

  private async doClaim() {
    if (!this.lot || this.isClaiming) return;

    // Verificar el rol del usuario
    const { data: userData } = await (this.lotsService as any).supabase.client.auth.getUser();
    const uid = userData?.user?.id;
    let ngoLocationId: string | undefined = undefined;

    if (uid) {
      const { data: profile } = await (this.lotsService as any).supabase.client
        .from('profiles')
        .select('role')
        .eq('id', uid)
        .single();
        
      // Si es polinizador, necesita seleccionar una ONG destino
      if (profile?.role !== 'receptor' && profile?.role !== 'donor') {
        const modal = await this.modalCtrl.create({
          component: SelectReceptorModalComponent,
          componentProps: {
            userLat: this.userLat || 40.4168, // Default Madrid si no hay coords
            userLng: this.userLng || -3.7038
          },
          breakpoints: [0, 0.6, 0.9],
          initialBreakpoint: 0.6,
          cssClass: 'receptor-modal'
        });

        await modal.present();

        const { data } = await modal.onWillDismiss();
        if (data && data.selectedLocation) {
          ngoLocationId = data.selectedLocation.id;
        } else {
          // El usuario canceló la selección, restauramos el slider
          this.sliderPos = 0;
          this.sliderFill = 0;
          return;
        }
      }
    }

    this.isClaiming = true;

    try {
      await this.lotsService.claimLot(this.lot.id, ngoLocationId);
      this.lot.status = 'claimed';
      this.claimed = true;
      this.sliderPos = 0;
      this.sliderFill = 0;

      const toast = await this.toastCtrl.create({
        message: '¡Lote reclamado! ✓',
        duration: 2500,
        position: 'top',
        cssClass: 'premium-toast success-toast',
      });
      await toast.present();
    } catch (e: any) {
      console.error('claimLot error', e);
      const toast = await this.toastCtrl.create({
        message: 'Error al reclamar el lote. Inténtalo de nuevo.',
        duration: 3000,
        position: 'top',
        cssClass: 'premium-toast error-toast',
      });
      await toast.present();
      // Snap slider back
      this.sliderPos = 0;
      this.sliderFill = 0;
    } finally {
      this.isClaiming = false;
    }
  }
}