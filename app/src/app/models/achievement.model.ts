export type AchievementCategory =
  | 'publication'
  | 'claim'
  | 'handshake'
  | 'impact'
  | 'milestone';

export type BadgeTier = 'bronze' | 'silver' | 'gold';

// Definición/metadatos del logro tal y como vive en el catálogo
// `public.achievements`. Nombrado AchievementDefinition (no Achievement)
// para no colisionar con el view-model Achievement de impact.model.ts.
export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  threshold_kg: number;
  emoji: string;
  category: AchievementCategory;
  xp_reward: number;
  badge_color: string;
  badge_tier: BadgeTier;
  sort_order: number;
}

export interface UserAchievement {
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface UserWaggleStats {
  user_id: string;
  lots_published: number;
  claims_made: number;
  handshakes_completed: number;
  kg_rescued: number;
  xp_total: number;
  current_level: number;
}
