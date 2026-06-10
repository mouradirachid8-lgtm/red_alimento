-- ============================================================
-- 006_impact_views.sql
-- Feature 7 — Impact Dashboard y Perfil
-- ============================================================
-- NOTA: La tabla `claims` la crea Feature 5 (005_create_claims.sql).
-- Este fichero solo añade las vistas y tablas de logros necesarias
-- para el Impact Dashboard.
-- ============================================================


-- ─── 1. Vista de impacto por usuario ────────────────────────
-- Agrega los kg rescatados y el número de entregas completadas
-- por cada pollinator. El ImpactService la consulta para el dashboard.

create or replace view public.user_impact_summary as
select
  p.id                                                                    as user_id,
  p.name                                                                  as user_name,
  coalesce(
    sum(l.weight_kg) filter (where c.delivered_at is not null), 0
  )::numeric(10,2)                                                        as kg_rescued,
  coalesce(
    count(*) filter (where c.delivered_at is not null), 0
  )::integer                                                              as deliveries_completed
from public.profiles p
left join public.claims c on c.pollinator_id = p.id
left join public.lots   l on l.id = c.lot_id
group by p.id, p.name;

-- Dar acceso a usuarios autenticados
grant select on public.user_impact_summary to authenticated;


-- ─── 2. Tabla achievements (logros) ─────────────────────────
-- Definición estática de los logros disponibles en el sistema.

create table if not exists public.achievements (
  id            text primary key,
  name          text not null,
  description   text not null,
  threshold_kg  numeric(10,2) not null,
  emoji         text not null default '🏆'
);

-- Datos iniciales de logros
insert into public.achievements (id, name, description, threshold_kg, emoji)
values
  ('seedling',          'Seedling',         'Primeros 50 kg rescatados', 50,  '🌱'),
  ('pollinator',        'Pollinator',        '100 kg rescatados',         100, '🐝'),
  ('mycelium_guardian', 'Mycelium Guardian', '200 kg rescatados',         200, '🍄')
on conflict (id) do nothing;


-- ─── 3. Tabla user_achievements (logros desbloqueados) ──────
-- Registra cuándo cada usuario desbloqueó cada logro.

create table if not exists public.user_achievements (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at    timestamp with time zone default now() not null,
  primary key (user_id, achievement_id)
);

alter table public.user_achievements enable row level security;

create policy "Users see their own achievements"
on public.user_achievements for select
to authenticated
using (user_id = auth.uid());
