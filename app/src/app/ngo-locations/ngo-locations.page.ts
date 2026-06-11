import { Component, OnInit } from '@angular/core';
import { LotsService } from '../core/services/lots';
import { NgoLocation } from '../models';
import { AlertController, ToastController, ModalController } from '@ionic/angular';

@Component({
  selector: 'app-ngo-locations',
  templateUrl: './ngo-locations.page.html',
  styleUrls: ['./ngo-locations.page.scss'],
  standalone: false
})
export class NgoLocationsPage implements OnInit {
  locations: NgoLocation[] = [];
  isLoading = true;

  // Form State
  isAdding = false;
  editingId: string | null = null;
  newName = '';
  newAddress = '';
  newPhone = '';
  errorMessage = '';
  isSaving = false;

  constructor(
    private lotsService: LotsService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {}

  async ionViewWillEnter() {
    await this.loadLocations();
  }

  async loadLocations() {
    this.isLoading = true;
    try {
      this.locations = await this.lotsService.getMyNgoLocations();
    } catch (e) {
      console.error(e);
      this.showToast('Error al cargar las sedes', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  openAddForm() {
    this.isAdding = true;
    this.editingId = null;
    this.newName = '';
    this.newAddress = '';
    this.newPhone = '';
    this.errorMessage = '';
  }

  openEditForm(loc: NgoLocation) {
    this.isAdding = true;
    this.editingId = loc.id;
    this.newName = loc.name;
    this.newAddress = loc.address;
    this.newPhone = loc.contact_phone || '';
    this.errorMessage = '';
  }

  cancelAdd() {
    this.isAdding = false;
    this.editingId = null;
  }

  async saveLocation() {
    if (!this.newName.trim() || !this.newAddress.trim() || !this.newPhone.trim()) {
      this.errorMessage = 'Todos los campos son obligatorios.';
      return;
    }

    // Address format validation (same as create.page.ts)
    const addressParts = this.newAddress.split(',').map(s => s.trim());
    if (addressParts.length < 4) {
      this.errorMessage = 'El formato de la dirección debe ser: Calle, Número, Código Postal, Localidad (ej: Av. Salamanca, 1, 03005, Alicante)';
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';

    try {
      // 1. Convertir la dirección a coordenadas reales con Nominatim (gratis)
      const query = encodeURIComponent(this.newAddress);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      let lat = 40.4168;
      let lng = -3.7038;
      
      if (data && data.length > 0) {
        lat = parseFloat(data[0].lat);
        lng = parseFloat(data[0].lon);
      } else {
        // Fallback si no encuentra la dirección
        console.warn('Dirección no encontrada en Nominatim, usando fallback.');
      }

      // 2. Guardar o Actualizar en Supabase con las coordenadas reales
      if (this.editingId) {
        await this.lotsService.updateNgoLocation(this.editingId, this.newName, this.newAddress, this.newPhone, lat, lng);
        this.showToast('Sede actualizada correctamente', 'success');
      } else {
        await this.lotsService.createNgoLocation(this.newName, this.newAddress, this.newPhone, lat, lng);
        this.showToast('Sede añadida correctamente', 'success');
      }
      
      await this.loadLocations();
      this.isAdding = false;
      this.editingId = null;
    } catch (e: any) {
      console.error(e);
      this.errorMessage = 'Error al guardar la sede. Inténtalo de nuevo.';
    } finally {
      this.isSaving = false;
    }
  }

  async deleteLocation(id: string) {
    const alert = await this.alertCtrl.create({
      header: '¿Eliminar sede?',
      message: 'Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { 
          text: 'Eliminar', 
          role: 'destructive',
          handler: async () => {
            try {
              await this.lotsService.deleteNgoLocation(id);
              await this.loadLocations();
              this.showToast('Sede eliminada', 'success');
            } catch (e) {
              console.error(e);
              this.showToast('Error al eliminar', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  private async showToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      position: 'top',
      cssClass: color === 'success' ? 'premium-toast success-toast' : 'premium-toast error-toast'
    });
    await toast.present();
  }
}
