import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase';
import {
  AchievementDefinition,
  Level,
  UserAchievement,
  UserWaggleStats,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class AchievementsService {
  constructor(private supabase: SupabaseService) {}

  async getCatalog(): Promise<AchievementDefinition[]> {
    const { data, error } = await this.supabase.client
      .from('achievements')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) throw error;
    return data ?? [];
  }

  async getUserAchievements(userId: string): Promise<UserAchievement[]> {
    const { data, error } = await this.supabase.client
      .from('user_achievements')
      .select('*')
      .eq('user_id', userId)
      .order('unlocked_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  // La vista v_user_waggle_stats filtra por auth.uid() internamente,
  // devuelve la fila del usuario logueado (o null si aún no tiene profile).
  async getStats(): Promise<UserWaggleStats | null> {
    const { data, error } = await this.supabase.client
      .from('v_user_waggle_stats')
      .select('*')
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async getLevels(): Promise<Level[]> {
    const { data, error } = await this.supabase.client
      .from('levels')
      .select('*')
      .order('level', { ascending: true });

    if (error) throw error;
    return data ?? [];
  }
}
