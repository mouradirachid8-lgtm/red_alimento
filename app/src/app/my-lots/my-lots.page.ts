import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { AuthService } from 'src/app/core/services/auth';
import { Lot, LotStatus, CATEGORY_MAP } from 'src/app/models';

type CancelReason =
  | 'no_time'
  | 'not_as_expected'
  | 'transport_issue'
  | 'change_of_plans'
  | 'other';

@Component({
  selector: 'app-my-lots',
  templateUrl: './my-lots.page.html',
  styleUrls: ['./my-lots.page.scss'],
  standalone: false,
})
export class MyLotsPage implements OnInit {
  lots: Lot[] = [];
  isLoading = true;
  error: string | null = null;
  isDonor = false;
  isReceptor = false;
  isPollinator = false;

  // Filter tab: 'active' | 'lost' | 'all'
  activeFilter: 'active' | 'lost' | 'all' = 'active';

  constructor(
    private lotsService: LotsService,
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController,
  ) {}

  ngOnInit() {
    this.authService.session$.subscribe(async (session) => {
      if (session) {
        const profile = await this.authService.getCurrentProfile().toPromise();
        this.isDonor = profile?.role === 'donor';
        this.isReceptor = profile?.role === 'receptor';
        this.isPollinator = profile?.role === 'pollinator';
        await this.loadLots();
      } else {
        this.isDonor = false;
        this.isReceptor = false;
        this.isPollinator = false;
        this.lots = [];
      }
    });
  }

  async ionViewWillEnter() {
    await this.loadLots();
  }

  async loadLots() {
    this.isLoading = true;
    this.error = null;
    try {
      this.lots = await this.lotsService.getMyLots();
    } catch (e: any) {
      this.error = 'No se pudieron cargar los lotes. Inténtalo de nuevo.';
      console.error('getMyLots error', e);
    } finally {
      this.isLoading = false;
    }
  }

  get filteredLots(): Lot[] {
    switch (this.activeFilter) {
      case 'active':
        return this.lots.filter(l =>
          ['available', 'claimed'].includes(l.status)
        );
      case 'lost':
        return this.lots.filter(l =>
          ['lost', 'expired', 'cancelled'].includes(l.status)
        );
      default:
        return this.lots;
    }
  }

  translateCategory(category: string): string {
    return CATEGORY_MAP[category] || category;
  }

  get lostCount(): number {
    return this.lots.filter(l =>
      ['lost', 'expired', 'cancelled'].includes(l.status)
    ).length;
  }

  statusLabel(status: LotStatus): string {
    const labels: Record<LotStatus, string> = {
      available: 'Disponible',
      claimed: 'Reclamado',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
      expired: 'Expirado',
      lost: 'Perdido',
    };
    return labels[status] ?? status;
  }

  statusColor(status: LotStatus): string {
    const colors: Record<LotStatus, string> = {
      available: 'success',
      claimed: 'primary',
      delivered: 'medium',
      cancelled: 'warning',
      expired: 'warning',
      lost: 'danger',
    };
    return colors[status] ?? 'medium';
  }

  statusIcon(status: LotStatus): string {
    const icons: Record<LotStatus, string> = {
      available: 'leaf-outline',
      claimed: 'bicycle-outline',
      delivered: 'checkmark-circle-outline',
      cancelled: 'close-circle-outline',
      expired: 'hourglass-outline',
      lost: 'skull-outline',
    };
    return icons[status] ?? 'ellipse-outline';
  }

  canCancel(lot: Lot): boolean {
    if (this.isDonor) {
      return lot.status === 'available' || lot.status === 'claimed';
    }
    return lot.status === 'claimed';
  }

  goToDetail(lot: Lot) {
    this.router.navigate(['/tabs/biome/lot', lot.id]);
  }

  async onCancelTap(lot: Lot) {
    this.router.navigate(['/tabs/cancel-lot'], {
      queryParams: {
        lotId:   lot.id,
        name:    lot.name,
        weight:  lot.weight_kg,
        isDonor: this.isDonor ? 'true' : 'false',
      }
    });
  }

  async doRefresh(event: any) {
    await this.loadLots();
    event.target.complete();
  }
}