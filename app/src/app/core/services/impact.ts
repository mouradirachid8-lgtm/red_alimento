import { Injectable } from '@angular/core';
import { Observable, from, map, of, switchMap } from 'rxjs';
import { SupabaseService } from './supabase';
import { AuthService } from './auth';
import { ImpactStats, ImpactDashboard, Achievement, ActivityItem, UserLevel } from 'src/app/models';

// ─── Constantes de negocio ────────────────────────────────────────────────────
/** 1 kg de comida rescatada evita ~3 kg de CO₂ */
const CO2_PER_KG = 3;
/** 1 árbol absorbe ~8 kg de CO₂ al año → equivalente visual */
const KG_PER_TREE = 24;
/** ~0.33 kg de comida = 1 comida */
const KG_PER_MEAL = 0.33;

/** Definición de los tres niveles del juego */
const LEVELS: { name: UserLevel; min_kg: number; next_kg: number | null }[] = [
  { name: 'Brote',                min_kg: 0,   next_kg: 100  },
  { name: 'Polinizador',          min_kg: 100, next_kg: 200  },
  { name: 'Guardián del Micelio', min_kg: 200, next_kg: null },
];

/** Logros disponibles en el sistema */
const ACHIEVEMENT_DEFS: Omit<Achievement, 'unlocked' | 'unlocked_at' | 'progress_pct'>[] = [
  {
    id: 'seedling',
    name: 'Brote',
    description: 'Primeros 50 kg rescatados',
    threshold_kg: 50,
    emoji: '🌱',
  },
  {
    id: 'pollinator',
    name: 'Polinizador',
    description: '100 kg rescatados',
    threshold_kg: 100,
    emoji: '🐝',
  },
  {
    id: 'mycelium_guardian',
    name: 'Guardián del Micelio',
    description: '200 kg rescatados',
    threshold_kg: 200,
    emoji: '🍄',
  },
];

@Injectable({
  providedIn: 'root',
})
export class ImpactService {
  constructor(
    private supabase: SupabaseService,
    private auth: AuthService,
  ) {}

  /**
   * Devuelve las estadísticas de impacto + logros del usuario autenticado.
   *
   * Estrategia:
   *   1. Intenta obtener datos reales de la tabla `claims` (Feature 4).
   *   2. Si la tabla no existe aún o está vacía, usa datos mock para
   *      que la pantalla funcione durante el desarrollo.
   */
  getMyDashboard(): Observable<ImpactDashboard> {
    return this.auth.getCurrentProfile().pipe(
      switchMap((profile) => {
        if (!profile) {
          return of(this._buildDashboard(0, [], 'Usuario'));
        }
        return this._fetchRealStats(profile.id, profile.name, profile.role || 'pollinator');
      }),
    );
  }

  // ── Consulta real a Supabase ──────────────────────────────────────────────

  /**
   * Consulta la tabla `claims` para obtener las entregas completadas.
   * Cuando Feature 4 cree la tabla, esto empezará a devolver datos reales.
   * Mientras tanto, captura el error y usa mock.
   */
  private _fetchRealStats(userId: string, userName: string, role: string): Observable<ImpactDashboard> {
    let query: any;
    
    if (role === 'donor') {
      // Donantes: Lotes creados que están entregados
      query = this.supabase.client
        .from('lots')
        .select(`
          id,
          name,
          weight_kg,
          category,
          updated_at
        `)
        .eq('donor_id', userId)
        .eq('status', 'delivered')
        .order('updated_at', { ascending: false })
        .limit(20);
    } else if (role === 'receptor') {
      // Receptores: Entregas recibidas
      query = this.supabase.client
        .from('claims')
        .select(`
          id,
          delivered_at,
          lots ( name, weight_kg, category )
        `)
        .eq('receptor_id', userId)
        .not('delivered_at', 'is', null)
        .order('delivered_at', { ascending: false })
        .limit(20);
    } else {
      // Polinizadores: Entregas realizadas
      query = this.supabase.client
        .from('claims')
        .select(`
          id,
          delivered_at,
          lots ( name, weight_kg, category )
        `)
        .eq('pollinator_id', userId)
        .not('delivered_at', 'is', null)
        .order('delivered_at', { ascending: false })
        .limit(20);
    }

    return from(query).pipe(
      map(({ data, error }: any) => {
        if (error) {
          console.warn('[ImpactService] error al consultar datos reales:', error.message);
          return this._buildDashboard(0, [], userName);
        }

        const rows = (data ?? []) as any[];
        let totalKg = 0;
        let activity: ActivityItem[] = [];

        if (role === 'donor') {
          totalKg = rows.reduce((sum: number, r: any) => sum + (r.weight_kg ?? 0), 0);
          activity = rows.slice(0, 5).map((r: any) => ({
            type: 'delivery_completed' as const,
            lot_name: r.name ?? 'Lote',
            weight_kg: r.weight_kg ?? 0,
            timestamp: r.updated_at,
          }));
        } else {
          totalKg = rows.reduce((sum: number, r: any) => sum + (r.lots?.weight_kg ?? 0), 0);
          activity = rows.slice(0, 5).map((r: any) => ({
            type: 'delivery_completed' as const,
            lot_name: r.lots?.name ?? 'Lote',
            weight_kg: r.lots?.weight_kg ?? 0,
            timestamp: r.delivered_at,
          }));
        }

        return this._buildDashboard(totalKg, activity, userName);
      }),
    );
  }

  // ── Lógica de cálculo ─────────────────────────────────────────────────────

  /**
   * Construye el dashboard a partir de los kg totales rescatados.
   * Todos los campos derivados se calculan aquí con las constantes de negocio.
   */
  private _buildDashboard(kg: number, activity: ActivityItem[], _userName: string): ImpactDashboard {
    const stats = this._computeStats(kg, activity);
    const achievements = this._computeAchievements(kg);
    return { stats, achievements };
  }

  private _computeStats(kg: number, activity: ActivityItem[]): ImpactStats {
    const level = this._getLevel(kg);
    const levelDef = LEVELS.find((l) => l.name === level)!;
    const prevKg = levelDef.min_kg;
    const nextKg = levelDef.next_kg;

    const progress = nextKg
      ? Math.min(100, Math.round(((kg - prevKg) / (nextKg - prevKg)) * 100))
      : 100;

    return {
      kg_rescued: Math.round(kg * 10) / 10,
      co2_saved_kg: Math.round(kg * CO2_PER_KG * 10) / 10,
      deliveries_completed: activity.length,
      level,
      level_progress_pct: progress,
      next_level: nextKg ? LEVELS.find((l) => l.min_kg === nextKg)?.name ?? null : null,
      trees_equivalent: Math.floor((kg * CO2_PER_KG) / KG_PER_TREE),
      meals_provided: Math.floor(kg / KG_PER_MEAL),
      recent_activity: activity,
    };
  }

  private _getLevel(kg: number): UserLevel {
    if (kg >= 200) return 'Guardián del Micelio';
    if (kg >= 100) return 'Polinizador';
    return 'Brote';
  }

  private _computeAchievements(kg: number): Achievement[] {
    return ACHIEVEMENT_DEFS.map((def) => {
      const unlocked = kg >= def.threshold_kg;
      const progress = unlocked
        ? 100
        : Math.min(99, Math.round((kg / def.threshold_kg) * 100));
      return {
        ...def,
        unlocked,
        progress_pct: progress,
      };
    });
  }
}
