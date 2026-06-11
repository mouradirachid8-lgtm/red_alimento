/**
 * Modelos de datos para el Feature 7 — Impact Dashboard y Perfil.
 * Coinciden con la respuesta de GET /users/me/impact del contrato de API.
 */

export type UserLevel = 'Brote' | 'Polinizador' | 'Guardián del Micelio';

/**
 * Estadísticas de impacto agregadas del usuario autenticado.
 */
export interface ImpactStats {
  kg_rescued: number;
  co2_saved_kg: number;
  deliveries_completed: number;
  level: UserLevel;
  level_progress_pct: number;
  next_level: string | null;
  trees_equivalent: number;
  meals_provided: number;
  recent_activity: ActivityItem[];
}

/**
 * Un evento de actividad reciente (entrega completada, lote publicado, etc.).
 */
export interface ActivityItem {
  type: 'delivery_completed' | 'lot_published' | 'lot_claimed';
  lot_name: string;
  weight_kg: number;
  timestamp: string; // ISO 8601
}

/**
 * Un logro (badge) del sistema de gamificación.
 */
export interface Achievement {
  id: string;
  name: string;
  description: string;
  threshold_kg: number;
  unlocked: boolean;
  unlocked_at?: string;
  progress_pct?: number;
  emoji: string;
}

/**
 * Respuesta completa del dashboard de impacto (stats + logros).
 */
export interface ImpactDashboard {
  stats: ImpactStats;
  achievements: Achievement[];
}
