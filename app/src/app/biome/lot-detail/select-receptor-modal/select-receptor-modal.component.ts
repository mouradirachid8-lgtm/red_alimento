import { Component, Input, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { LotsService } from 'src/app/core/services/lots';
import { NgoLocation } from 'src/app/models';

@Component({
  selector: 'app-select-receptor-modal',
  templateUrl: './select-receptor-modal.component.html',
  styleUrls: ['./select-receptor-modal.component.scss'],
  standalone: false,
})
export class SelectReceptorModalComponent implements OnInit {
  @Input() userLat!: number;
  @Input() userLng!: number;

  locations: NgoLocation[] = [];
  isLoading = true;
  error: string | null = null;

  constructor(
    private modalCtrl: ModalController,
    private lotsService: LotsService
  ) {}

  async ngOnInit() {
    try {
      this.locations = await this.lotsService.getNearbyNgoLocations(this.userLat, this.userLng, 10);
    } catch (e: any) {
      console.error('Error fetching NGO locations', e);
      this.error = 'No se pudieron cargar los centros de ONG cercanos.';
    } finally {
      this.isLoading = false;
    }
  }

  selectLocation(location: NgoLocation) {
    this.modalCtrl.dismiss({
      selectedLocation: location
    }, 'confirm');
  }

  cancel() {
    this.modalCtrl.dismiss(null, 'cancel');
  }
}
