import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { Subscription } from 'rxjs';

import { AuthService } from 'src/app/core/services/auth';
import { ImpactService } from 'src/app/core/services/impact';
import { AchievementsService } from 'src/app/core/services/achievements';
import { NotificationsService } from 'src/app/core/services/notifications';
import { PushPermissionState, PushService } from 'src/app/core/services/push';

import {
  AchievementDefinition,
  AppNotification,
  ImpactDashboard,
  Level,
  UserAchievement,
  UserProfile,
  UserWaggleStats,
} from 'src/app/models';

@Component({
  selector: 'app-impact',
  templateUrl: './impact.page.html',
  styleUrls: ['./impact.page.scss'],
  standalone: false,
})
export class ImpactPage implements OnInit, OnDestroy {
  loading = true;
  dashboard: ImpactDashboard | null = null;
  profile: UserProfile | null = null;

  // Gamification (Waggle) state
  catalog: AchievementDefinition[] = [];
  unlocked: UserAchievement[] = [];
  stats: UserWaggleStats | null = null;
  levels: Level[] = [];
  notifications: AppNotification[] = [];
  unreadCount = 0;

  currentLevel?: Level;
  nextLevel?: Level;
  xpIntoCurrentLevel = 0;
  xpToNextLevel = 0;
  levelProgressPct = 0;

  pushState: PushPermissionState = 'unsupported';
  private newNotifSub?: Subscription;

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
    private achievementsService: AchievementsService,
    private notificationsService: NotificationsService,
    private pushService: PushService,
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

    this.pushState = this.pushService.getPermissionState();
  }

  ionViewWillEnter() {
    this.loadData();
  }

  ngOnDestroy() {
    this.newNotifSub?.unsubscribe();
  }

  async loadData() {
    this.loading = true;

    // Obtener el profile primero
    this.authService.getCurrentProfile().subscribe({
      next: async (profile) => {
        this.profile = profile;
        const userId = profile?.id;
        
        if (userId) {
          try {
            const [
              dashboard,
              catalog,
              unlocked,
              stats,
              levels,
              notifications,
              unreadCount
            ] = await Promise.all([
              this.impactService.getMyDashboard().toPromise(),
              this.achievementsService.getCatalog(),
              this.achievementsService.getUserAchievements(userId),
              this.achievementsService.getStats(),
              this.achievementsService.getLevels(),
              this.notificationsService.list(),
              this.notificationsService.unreadCount()
            ]);

            this.dashboard = dashboard || null;
            this.catalog = catalog;
            this.unlocked = unlocked;
            this.stats = stats;
            this.levels = levels;
            this.notifications = notifications;
            this.unreadCount = unreadCount;

            this.computeLevelInfo();
            
            if (!this.newNotifSub) {
              this.subscribeToNewNotifications(userId);
            }
          } catch (error) {
            console.error('[ImpactPage] Error loading dashboard/gamification data', error);
          }
        }
        
        this.loading = false;
      },
      error: (err) => {
        console.error('[ImpactPage] perfil error', err);
        this.loading = false;
      },
    });
  }

  private computeLevelInfo() {
    if (!this.stats) return;
    const xp = this.stats.xp_total;

    this.currentLevel = this.levels.find(l => l.level === this.stats!.current_level);
    this.nextLevel    = this.levels.find(l => l.level === this.stats!.current_level + 1);

    const currentXpRequired = this.currentLevel?.xp_required ?? 0;
    this.xpIntoCurrentLevel = xp - currentXpRequired;

    if (this.nextLevel) {
      const span = this.nextLevel.xp_required - currentXpRequired;
      this.levelProgressPct = Math.min(100, Math.round((this.xpIntoCurrentLevel / span) * 100));
      this.xpToNextLevel = this.nextLevel.xp_required - xp;
    } else {
      this.levelProgressPct = 100;
      this.xpToNextLevel = 0;
    }
  }

  private subscribeToNewNotifications(userId: string) {
    this.newNotifSub = this.notificationsService
      .onNewNotification(userId)
      .subscribe(() => {
        this.loadData();
      });
  }

  async activatePush() {
    if (!this.profile?.id) return;
    await this.pushService.subscribe(this.profile.id);
    this.pushState = this.pushService.getPermissionState();
  }

  isUnlocked(achievementId: string): boolean {
    return this.unlocked.some(u => u.achievement_id === achievementId);
  }

  unlockedAt(achievementId: string): string | undefined {
    return this.unlocked.find(u => u.achievement_id === achievementId)?.unlocked_at;
  }

  async markRead(notif: AppNotification) {
    if (notif.read_at) return;
    await this.notificationsService.markRead(notif.id);
    this.notifications = this.notifications.map(n =>
      n.id === notif.id ? { ...n, read_at: new Date().toISOString() } : n,
    );
    this.unreadCount = Math.max(0, this.unreadCount - 1);
  }

  async markAllRead() {
    await this.notificationsService.markAllRead();
    const now = new Date().toISOString();
    this.notifications = this.notifications.map(n => ({
      ...n,
      read_at: n.read_at ?? now,
    }));
    this.unreadCount = 0;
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