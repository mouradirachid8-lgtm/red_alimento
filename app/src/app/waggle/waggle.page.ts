import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import {
  AchievementDefinition,
  AppNotification,
  Level,
  UserAchievement,
  UserWaggleStats,
} from '../models';

import { AchievementsService } from '../core/services/achievements';
import { NotificationsService } from '../core/services/notifications';
import { PushPermissionState, PushService } from '../core/services/push';
import { SupabaseService } from '../core/services/supabase';

@Component({
  selector: 'app-waggle',
  templateUrl: './waggle.page.html',
  styleUrls: ['./waggle.page.scss'],
  standalone: false,
})
export class WagglePage implements OnInit, OnDestroy {
  // Data
  catalog: AchievementDefinition[] = [];
  unlocked: UserAchievement[] = [];
  stats: UserWaggleStats | null = null;
  levels: Level[] = [];
  notifications: AppNotification[] = [];
  unreadCount = 0;

  // Computed
  currentLevel?: Level;
  nextLevel?: Level;
  xpIntoCurrentLevel = 0;
  xpToNextLevel = 0;
  levelProgressPct = 0;

  // Push UX state
  pushState: PushPermissionState = 'unsupported';

  // Loading state
  loading = true;

  private userId = '';
  private newNotifSub?: Subscription;

  constructor(
    private supabase: SupabaseService,
    private achievementsService: AchievementsService,
    private notificationsService: NotificationsService,
    private pushService: PushService,
  ) {}

  async ngOnInit() {
    this.userId = await this.fetchUserId();
    if (!this.userId) {
      this.loading = false;
      return;
    }
    this.pushState = this.pushService.getPermissionState();
    this.subscribeToNewNotifications();
  }

  async ionViewWillEnter() {
    if (!this.userId) return;
    await this.loadData();
    this.loading = false;
  }

  ngOnDestroy() {
    this.newNotifSub?.unsubscribe();
  }

  async activatePush() {
    await this.pushService.subscribe(this.userId);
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

  private async fetchUserId(): Promise<string> {
    const { data } = await this.supabase.client.auth.getUser();
    return data.user?.id ?? '';
  }

  private async loadData() {
    const [catalog, unlocked, stats, levels, notifications, unreadCount] =
      await Promise.all([
        this.achievementsService.getCatalog(),
        this.achievementsService.getUserAchievements(this.userId),
        this.achievementsService.getStats(),
        this.achievementsService.getLevels(),
        this.notificationsService.list(),
        this.notificationsService.unreadCount(),
      ]);

    this.catalog = catalog;
    this.unlocked = unlocked;
    this.stats = stats;
    this.levels = levels;
    this.notifications = notifications;
    this.unreadCount = unreadCount;

    this.computeLevelInfo();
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
      // Nivel máximo alcanzado (Reina)
      this.levelProgressPct = 100;
      this.xpToNextLevel = 0;
    }
  }

  private subscribeToNewNotifications() {
    this.newNotifSub = this.notificationsService
      .onNewNotification(this.userId)
      .subscribe(() => {
        // Recarga simple: traer estado fresco completo en lugar de mergear granular.
        this.loadData();
      });
  }
}
