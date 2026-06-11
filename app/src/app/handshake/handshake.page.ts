import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { AuthService } from '../core/services/auth';
import { QRService, QRGenerateResponse } from '../core/services/qr';
import { UserProfile, Lot } from '../models';
import { Html5Qrcode } from 'html5-qrcode';
import * as QRCode from 'qrcode';

@Component({
  selector: 'app-handshake',
  templateUrl: './handshake.page.html',
  styleUrls: ['./handshake.page.scss'],
  standalone: false,
})
export class HandshakePage implements OnDestroy, AfterViewChecked {
  @ViewChild('qrCanvas') qrCanvas!: ElementRef<HTMLCanvasElement>;

  // Información de perfil e interfaz
  profile: UserProfile | null = null;
  loading: boolean = true;
  errorMessage: string | null = null;

  // Lógica del Receptor (Generación de QR)
  qrToken: string | null = null;
  qrExpiresAt: string | null = null;
  countdownText: string = '10:00';
  private countdownInterval: any = null;
  private canvasRenderPending: boolean = false;

  // Lógica del Pollinator (Escaneo de QR)
  claimedLots: any[] = [];
  selectedClaim: any | null = null;
  isScanning: boolean = false;
  html5QrCode: Html5Qrcode | null = null;

  // Estado del Handshake completado exitosamente
  successData: { lotName: string; weight: number } | null = null;

  constructor(
    private authService: AuthService,
    private qrService: QRService
  ) {}

  async ionViewWillEnter() {
    await this.loadUserProfile();
  }

  ngOnDestroy() {
    this.cleanupScanner();
    this.clearCountdown();
  }

  ionViewWillLeave() {
    this.cleanupScanner();
    this.clearCountdown();
  }

  ngAfterViewChecked() {
    // Renderiza el QR en el canvas si se ha marcado como pendiente de renderizado
    if (this.canvasRenderPending && this.qrCanvas && this.qrToken) {
      this.canvasRenderPending = false;
      this.renderQRCode(this.qrToken);
    }
  }

  async loadUserProfile() {
    this.loading = true;
    this.errorMessage = null;
    try {
      this.profile = await this.authService.getCurrentProfile().toPromise() || null;
      if (this.profile) {
        if (this.profile.role === 'pollinator') {
          await this.loadClaimedLots();
        }
      } else {
        this.errorMessage = 'No se pudo cargar el perfil del usuario.';
      }
    } catch (error: any) {
      this.errorMessage = error.message || 'Error al iniciar sesión o cargar perfil.';
    } finally {
      this.loading = false;
    }
  }

  /**
   * --- LÓGICA RECEPTOR: GENERACIÓN DE QR ---
   */
  async generateQR() {
    this.loading = true;
    this.errorMessage = null;
    this.clearCountdown();

    try {
      const response: QRGenerateResponse = await this.qrService.generateQRToken();
      this.qrToken = response.token;
      this.qrExpiresAt = response.expires_at;
      this.canvasRenderPending = true;

      // Iniciar cuenta atrás
      this.startCountdown(new Date(response.expires_at).getTime());
    } catch (error: any) {
      this.errorMessage = error.message || 'Error al generar el código QR.';
    } finally {
      this.loading = false;
    }
  }

  renderQRCode(text: string) {
    if (this.qrCanvas && this.qrCanvas.nativeElement) {
      QRCode.toCanvas(
        this.qrCanvas.nativeElement,
        text,
        {
          width: 260,
          margin: 2,
          color: {
            dark: '#2d3748', // Color del código QR (sleek dark mode slate)
            light: '#f7fafc', // Fondo premium claro
          },
        },
        (error) => {
          if (error) {
            console.error('Error rendering QR Code:', error);
            this.errorMessage = 'Error al dibujar el código QR.';
          }
        }
      );
    }
  }

  startCountdown(targetTimestamp: number) {
    const updateTimer = () => {
      const now = Date.now();
      const diff = targetTimestamp - now;

      if (diff <= 0) {
        this.countdownText = 'Expirado';
        this.qrToken = null;
        this.qrExpiresAt = null;
        this.clearCountdown();
        return;
      }

      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      this.countdownText = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    };

    updateTimer();
    this.countdownInterval = setInterval(updateTimer, 1000);
  }

  clearCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  /**
   * --- LÓGICA POLLINATOR: ESCANEO Y ENTREGA ---
   */
  async loadClaimedLots() {
    try {
      this.claimedLots = await this.qrService.getMyClaimedLots();
      if (this.claimedLots.length > 0) {
        this.selectedClaim = this.claimedLots[0];
      } else {
        this.selectedClaim = null;
      }
    } catch (error: any) {
      console.error('Error al cargar lotes reclamados:', error);
    }
  }

  async startCameraScanner() {
    this.errorMessage = null;
    this.isScanning = true;

    // Pequeño timeout para permitir que el elemento HTML #reader se renderice
    setTimeout(async () => {
      try {
        if (!this.html5QrCode) {
          this.html5QrCode = new Html5Qrcode('reader');
        }

        const qrCodeSuccessCallback = async (decodedText: string) => {
          this.cleanupScanner();
          await this.validateQR(decodedText);
        };

        const config = { fps: 10, qrbox: { width: 250, height: 250 } };
        await this.html5QrCode.start(
          { facingMode: 'environment' },
          config,
          qrCodeSuccessCallback,
          (errorMessage) => {
            // Callback opcional de errores continuos de escaneo
          }
        );
      } catch (err: any) {
        console.error('Error starting camera scanner:', err);
        this.errorMessage = 'No se pudo acceder a la cámara. Revisa los permisos.';
        this.isScanning = false;
      }
    }, 100);
  }

  stopCameraScanner() {
    this.cleanupScanner();
  }

  cleanupScanner() {
    this.isScanning = false;
    if (this.html5QrCode && this.html5QrCode.isScanning) {
      this.html5QrCode.stop().then(() => {
        this.html5QrCode = null;
      }).catch((err) => {
        console.error('Error stopping scanner:', err);
      });
    }
  }

  async onFileChange(event: any) {
    this.errorMessage = null;
    const file = event.target.files[0];
    if (!file) return;

    this.loading = true;
    try {
      const html5QrCode = new Html5Qrcode('reader-temp', false);
      const decodedText = await html5QrCode.scanFile(file, true);
      await this.validateQR(decodedText);
    } catch (err: any) {
      console.error('Error scanning QR file:', err);
      this.errorMessage = 'No se pudo detectar un código QR en la imagen provista.';
    } finally {
      this.loading = false;
    }
  }

  async validateQR(payload: string) {
    if (!this.selectedClaim || !this.selectedClaim.lot_id) {
      this.errorMessage = 'Por favor, selecciona el lote que deseas entregar.';
      return;
    }

    this.loading = true;
    this.errorMessage = null;
    try {
      const response = await this.qrService.validateQRToken(this.selectedClaim.lot_id, payload);
      this.successData = {
        lotName: response.lot.name,
        weight: response.lot.weight_kg,
      };

      // Recargar la lista de reclamaciones para quitar la que acabamos de entregar
      await this.loadClaimedLots();
    } catch (error: any) {
      this.errorMessage = error.message || 'El código QR no es válido o ha expirado.';
    } finally {
      this.loading = false;
    }
  }

  resetSuccessState() {
    this.successData = null;
    this.errorMessage = null;
    this.qrToken = null;
    this.qrExpiresAt = null;
    this.clearCountdown();
  }
}
