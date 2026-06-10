import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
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
export class CancelLotPage implements OnInit {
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
  ) {}

  ngOnInit() {
    this.lotId     = this.route.snapshot.queryParamMap.get('lotId') ?? '';
    this.lotName   = this.route.snapshot.queryParamMap.get('name') ?? 'Lote';
    this.lotWeight = this.route.snapshot.queryParamMap.get('weight') ?? '';
    this.isDonor   = this.route.snapshot.queryParamMap.get('isDonor') === 'true';
  }

  async confirm() {
    if (!this.lotId || this.isSubmitting) return;
    this.isSubmitting = true;
    try {
      if (this.isDonor) {
        await this.lotsService.cancelLot(this.lotId, this.selectedReason);
      } else {
        await this.lotsService.cancelClaim(this.lotId, this.selectedReason);
      }
      this.cancelled = true;
    } catch (e) {
      console.error('cancelLot error', e);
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