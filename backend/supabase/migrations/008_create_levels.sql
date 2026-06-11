-- ============================================================
-- 008_create_levels.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Catálogo de niveles. El nivel actual de un usuario se calcula
-- on-demand desde la vista v_user_waggle_stats (migración 011)
-- comparando su XP total contra los umbrales aquí definidos.
-- ============================================================

create table if not exists public.levels (
  level        int  primary key,
  name         text not null,
  xp_required  int  not null check (xp_required >= 0),
  icon         text not null,
  color        text not null
);

alter table public.levels enable row level security;

drop policy if exists "Levels readable by all" on public.levels;
create policy "Levels readable by all"
  on public.levels for select
  using (true);

insert into public.levels (level, name, xp_required, icon, color) values
  (1, 'Larva',        0,    'egg-outline',       '#D9C5A0'),
  (2, 'Obrera',       50,   'sparkles-outline',  '#E8B84A'),
  (3, 'Recolectora',  200,  'flower-outline',    '#D98C2B'),
  (4, 'Exploradora',  500,  'compass-outline',   '#A65A1F'),
  (5, 'Reina',        1500, 'crown-outline',     '#7A3E12')
on conflict (level) do nothing;
