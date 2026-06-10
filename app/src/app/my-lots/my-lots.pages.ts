import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  AlertController,
  ToastController,
  ActionSheetController,
} from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { AuthService } from 'src/app/core/services/auth';
import { Lot, LotStatus } from 'src/app/models';

type CancelReason =
  | 'no_time'
  | 'not_as_expected'
  | 'transport_issue'
  | 'change_of_plans'
  | 'other';

const CANCEL_REASON_LABELS: Record<CancelReason, string> = {
  no_time: 'No tengo tiempo',
  not_as_expected: 'El lote no era lo esperado',
  transport_issue: 'Problema de transporte',
  change_of_plans: 'Cambio de planes',
  other: 'Otro motivo',
};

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

  // Filter tab: 'active' | 'lost' | 'all'
  activeFilter: 'active' | 'lost' | 'all' = 'active';

  constructor(
    private lotsService: LotsService,
    private authService: AuthService,
    private router: Router,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private actionSheetCtrl: ActionSheetController
  ) {}

  async ngOnInit() {
    const profile = await this.authService.getCurrentProfile().toPromise();
    this.isDonor = profile?.role === 'donor';
    await this.loadLots();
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
    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Cancelar lote',
      subHeader: lot.name,
      buttons: [
        {
          text: CANCEL_REASON_LABELS['no_time'],
          icon: 'time-outline',
          handler: () => this.confirmCancel(lot, 'no_time'),
        },
        {
          text: CANCEL_REASON_LABELS['transport_issue'],
          icon: 'car-outline',
          handler: () => this.confirmCancel(lot, 'transport_issue'),
        },
        {
          text: CANCEL_REASON_LABELS['change_of_plans'],
          icon: 'refresh-outline',
          handler: () => this.confirmCancel(lot, 'change_of_plans'),
        },
        {
          text: CANCEL_REASON_LABELS['not_as_expected'],
          icon: 'alert-circle-outline',
          handler: () => this.confirmCancel(lot, 'not_as_expected'),
        },
        {
          text: 'Otro motivo',
          icon: 'chatbubble-outline',
          handler: () => this.promptOtherReason(lot),
        },
        {
          text: 'Atrás',
          icon: 'close',
          role: 'cancel',
        },
      ],
    });
    await actionSheet.present();
  }

  private async promptOtherReason(lot: Lot) {
    const alert = await this.alertCtrl.create({
      header: 'Otro motivo',
      inputs: [
        {
          name: 'comment',
          type: 'textarea',
          placeholder: 'Describe brevemente el motivo...',
        },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Confirmar',
          handler: (data) => {
            this.executeCancellation(lot, 'other', data.comment?.trim() || '');
          },
        },
      ],
    });
    await alert.present();
  }

  private async confirmCancel(lot: Lot, reason: CancelReason) {
    const label = CANCEL_REASON_LABELS[reason];
    const alert = await this.alertCtrl.create({
      header: '¿Confirmar cancelación?',
      message: `Motivo: <strong>${label}</strong>`,
      buttons: [
        { text: 'No', role: 'cancel' },
        {
          text: 'Sí, cancelar',
          role: 'destructive',
          handler: () => this.executeCancellation(lot, reason),
        },
      ],
    });
    await alert.present();
  }

  private async executeCancellation(
    lot: Lot,
    reason: CancelReason,
    comment?: string
  ) {
    try {
      if (this.isDonor) {
        await this.lotsService.cancelLot(lot.id, reason, comment);
      } else {
        await this.lotsService.cancelClaim(lot.id, reason, comment);
      }

      // Actualizar estado local
      const idx = this.lots.findIndex((l) => l.id === lot.id);
      if (idx !== -1) this.lots[idx] = { ...this.lots[idx], status: 'cancelled' };

      const toast = await this.toastCtrl.create({
        message: this.isDonor
          ? 'Lote cancelado. Ya no es visible en el mapa.'
          : 'Reclamación cancelada. El lote vuelve a estar disponible.',
        duration: 3000,
        color: 'warning',
        position: 'bottom',
      });
      await toast.present();
    } catch (e: any) {
      console.error('executeCancellation error', e);
      const toast = await this.toastCtrl.create({
        message: 'Error al cancelar. Inténtalo de nuevo.',
        duration: 3000,
        color: 'danger',
        position: 'bottom',
      });
      await toast.present();
    }
  }

  async doRefresh(event: any) {
    await this.loadLots();
    event.target.complete();
  }
}