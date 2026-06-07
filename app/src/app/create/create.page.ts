import { Component, OnInit } from '@angular/core';
import { LotsService } from 'src/app/core/services/lots';
import { CreateLotPayload, Lot, LotUrgency } from 'src/app/models';

@Component({
  selector: 'app-create',
  templateUrl: './create.page.html',
  styleUrls: ['./create.page.scss'],
  standalone: false,
})
export class CreatePage implements OnInit {
  name = '';
  description = '';
  weightKg: number | null = null;
  category = 'fruit';
  urgency: LotUrgency = 'medium';
  expirationMinutes: number | null = null;
  address = '';

  isSaving = false;
  message = '';
  errorMessage = '';
  createdLot: Lot | null = null;

  categories = [
    { value: 'fruit', label: 'Frutas' },
    { value: 'vegetables', label: 'Verduras' },
    { value: 'bakery', label: 'Panadería' },
    { value: 'dairy', label: 'Lácteos' },
    { value: 'meat', label: 'Carne' },
    { value: 'fish', label: 'Pescado' },
    { value: 'drinks', label: 'Bebidas' },
    { value: 'canned', label: 'Conservas' },
    { value: 'frozen', label: 'Congelados' },
    { value: 'other', label: 'Otros' },
  ];

  urgencyOptions: { value: LotUrgency; label: string; dotClass: string }[] = [
    { value: 'high', label: 'Urgente', dotClass: 'urgent' },
    { value: 'medium', label: 'Medio', dotClass: 'medium' },
    { value: 'low', label: 'Tranquilo', dotClass: 'calm' },
  ];

  // Inyecta el servicio que guarda lotes en Supabase.
  constructor(private lotsService: LotsService) {}

  // Inicializa valores por defecto al entrar en la pantalla.
  ngOnInit(): void {
    this.expirationMinutes = 60;
  }

  // Selecciona la categoría pulsada en la lista de chips.
  selectCategory(categoryValue: string): void {
    this.category = categoryValue;
  }

  // Selecciona el nivel de urgencia pulsado por el usuario.
  selectUrgency(urgencyValue: LotUrgency): void {
    this.urgency = urgencyValue;
  }

  // Publica el lote si el formulario es válido.
  async publishLot(): Promise<void> {
    this.message = '';
    this.errorMessage = '';

    if (!this.isFormValid()) {
      if (!this.errorMessage) {
        this.errorMessage = 'Rellena los campos obligatorios correctamente.';
      }
      return;
    }

    this.isSaving = true;

    try {
      const lot = await this.lotsService.createLot(this.buildPayload());
      this.createdLot = lot;
      this.message = 'Lote publicado correctamente.';
      this.resetForm();
    } catch (error) {
      console.error(error);
      this.errorMessage = 'No se pudo publicar el lote.';
    } finally {
      this.isSaving = false;
    }
  }

  // Vuelve del estado de confirmación al formulario inicial.
  backToForm(): void {
    this.createdLot = null;
    this.message = '';
    this.errorMessage = '';
  }

  // Comprueba que los campos obligatorios tengan contenido válido.
  private isFormValid(): boolean {
    const addressRegex = /^[^,]+,\s*[^,]+,\s*\d{5},\s*[^,]+$/;
    if (!addressRegex.test(this.address.trim())) {
      this.errorMessage = 'El formato de la dirección debe ser: Calle, Número, Código Postal, Localidad (ej: Av. Salamanca, 1, 03005, Alicante)';
      return false;
    }

    return (
      this.name.trim().length > 0 &&
      this.weightKg !== null &&
      this.weightKg > 0 &&
      this.category.trim().length > 0 &&
      this.expirationMinutes !== null &&
      this.expirationMinutes > 0
    );
  }

  // Construye el payload con los datos listos para guardar en la BD.
  private buildPayload(): CreateLotPayload {
    return {
      name: this.name.trim(),
      description: this.description.trim(),
      weight_kg: this.weightKg as number,
      category: this.category,
      urgency: this.urgency,
      expires_at: this.buildExpirationDate(),
      address: this.address.trim(),
    };
  }

  // Calcula la fecha de caducidad sumando minutos al momento actual.
  private buildExpirationDate(): string {
    const date = new Date();
    date.setMinutes(date.getMinutes() + Number(this.expirationMinutes));
    return date.toISOString();
  }

  // Limpia el formulario después de una publicación correcta.
  private resetForm(): void {
    this.name = '';
    this.description = '';
    this.weightKg = null;
    this.category = 'fruit';
    this.urgency = 'medium';
    this.expirationMinutes = 60;
    this.address = '';
  }
}