import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';

type CancelReason = 'no_time' | 'not_as_expected' | 'transport_issue' | 'change_of_plans' | 'other';

interface ReasonOption {
  value: CancelReason;
  label: string;
}

@Component({
  selector: 'app-cancel-lot',
  templateUrl: './cancel-lot.page.html',
  styleUrls: ['./cancel-lot.page.scss'],
  standalone: false,
})
export class CancelLotPage {
  lotId = '';
  lotName = '';
  lotWeight = '';
  isDonor = false;

  selectedReason: CancelReason = 'no_time';
  isSubmitting = false;
  cancelled = false;  // pantalla 2

  reasons: ReasonOption[] = [
    { value: 'no_time',          label: 'No puedo recoger el pedido a tiempo' },
    { value: 'not_as_expected',  label: 'El pedido no cumple con lo esperado' },
    { value: 'transport_issue',  label: 'Problemas de transporte' },
    { value: 'change_of_plans',  label: 'Cambio de planes' },
    { value: 'other',            label: 'Otro motivo' },
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private lotsService: LotsService,
    private toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    // Reset state for when Ionic reuses the component
    this.cancelled = false;
    this.isSubmitting = false;
    this.selectedReason = 'no_time';
    
    console.log('CancelLotPage - ionViewWillEnter params:', this.route.snapshot.queryParamMap);
    this.lotId     = this.route.snapshot.queryParamMap.get('lotId') ?? '';
    this.lotName   = this.route.snapshot.queryParamMap.get('name') ?? 'Lote';
    this.lotWeight = this.route.snapshot.queryParamMap.get('weight') ?? '';
    this.isDonor   = this.route.snapshot.queryParamMap.get('isDonor') === 'true';
    console.log('CancelLotPage - Extracted lotId:', this.lotId, 'isDonor:', this.isDonor);
  }

  async confirm() {
    console.log('Botón Cancelar pulsado. lotId:', this.lotId, 'isSubmitting:', this.isSubmitting);
    if (!this.lotId || this.isSubmitting) {
      console.log('Bloqueado: lotId está vacío o isSubmitting es true');
      return;
    }
    
    this.isSubmitting = true;
    try {
      console.log('Iniciando llamada al servicio de Supabase...');
      if (this.isDonor) {
        console.log('Cancelando como donante...');
        await this.lotsService.cancelLot(this.lotId, this.selectedReason);
      } else {
        console.log('Cancelando claim como polinizador...');
        await this.lotsService.cancelClaim(this.lotId, this.selectedReason);
      }
      console.log('Llamada finalizada con éxito. Mostrando pantalla 2.');
      this.cancelled = true;
    } catch (e: any) {
      console.error('cancelLot error', e);
      const toast = await this.toastCtrl.create({
        message: 'Error al cancelar. Inténtalo de nuevo.',
        duration: 3000,
        position: 'top',
        cssClass: 'premium-toast error-toast',
      });
      await toast.present();
    } finally {
      this.isSubmitting = false;
    }
  }

  goBack() {
    this.router.navigate(['/tabs/biome/lot', this.lotId]);
  }

  goHome() {
    this.router.navigate(['/tabs/biome']);
  }
}