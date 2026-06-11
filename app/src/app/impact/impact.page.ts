import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { AuthService } from 'src/app/core/services/auth';
import { ImpactService } from 'src/app/core/services/impact';
import { ImpactDashboard, UserProfile } from 'src/app/models';

@Component({
  selector: 'app-impact',
  templateUrl: './impact.page.html',
  styleUrls: ['./impact.page.scss'],
  standalone: false,
})
export class ImpactPage implements OnInit {
  loading = true;
  dashboard: ImpactDashboard | null = null;
  profile: UserProfile | null = null;

  /** Iniciales del nombre para el avatar */
  get initials(): string {
    if (!this.profile?.name) return '?';
    return this.profile.name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
  }

  get roleLabel(): string {
    const map: Record<string, string> = {
      donor: 'Donante Activo',
      pollinator: 'Polinizador Activo',
      receptor: 'Centro Receptor',
    };
    return map[this.profile?.role ?? ''] ?? 'Miembro de la Red';
  }

  get kgLabel(): string {
    if (this.profile?.role === 'donor') return 'Kg Donados';
    if (this.profile?.role === 'receptor') return 'Kg Recibidos';
    return 'Kg Rescatados';
  }

  get deliveriesLabel(): string {
    if (this.profile?.role === 'donor') return 'Lotes Donados';
    if (this.profile?.role === 'receptor') return 'Entregas Recibidas';
    return 'Entregas Completadas';
  }

  get activityLabel(): string {
    if (this.profile?.role === 'donor') return 'Lote donado';
    if (this.profile?.role === 'receptor') return 'Lote recibido';
    return 'Entrega completada';
  }

  get emptyStateLabel(): string {
    if (this.profile?.role === 'donor') return '¡Completa tu primera donación para ver tu impacto!';
    if (this.profile?.role === 'receptor') return '¡Recibe tu primer lote para ver tu impacto!';
    return '¡Completa tu primera entrega para ver tu impacto!';
  }

  constructor(
    private authService: AuthService,
    private impactService: ImpactService,
    private router: Router,
    private alertController: AlertController,
  ) {}

  ngOnInit(): void {
    this.authService.session$.subscribe((session) => {
      if (!session) {
        this.profile = null;
        this.dashboard = null;
      }
    });
  }

  ionViewWillEnter() {
    this.loadData();
  }

  loadData(): void {
    this.loading = true;

    // Cargar perfil
    this.authService.getCurrentProfile().subscribe({
      next: (profile) => (this.profile = profile),
      error: (err) => console.error('[ImpactPage] perfil error', err),
    });

    // Cargar dashboard de impacto
    this.impactService.getMyDashboard().subscribe({
      next: (dashboard) => {
        this.dashboard = dashboard;
        this.loading = false;
      },
      error: (err) => {
        console.error('[ImpactPage] dashboard error', err);
        this.loading = false;
      },
    });
  }

  /** Formatea un timestamp ISO a texto relativo amigable */
  timeAgo(isoString: string): string {
    const diff = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `Hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Hace ${hours} h`;
    const days = Math.floor(hours / 24);
    return `Hace ${days} día${days > 1 ? 's' : ''}`;
  }

  async confirmLogout(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Cerrar sesión',
      message: '¿Seguro que quieres salir de la red?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar sesión',
          role: 'destructive',
          handler: () => this.logout(),
        },
      ],
    });
    await alert.present();
  }

  private logout(): void {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/auth/login']),
      error: (err) => console.error('[ImpactPage] logout error', err),
    });
  }
}