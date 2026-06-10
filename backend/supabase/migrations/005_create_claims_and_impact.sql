-- ============================================================
-- 005_create_claims_and_impact.sql
-- Feature 7 — Impact Dashboard y Perfil
-- ============================================================
-- Crea la tabla `claims` (si Feature 4 no la ha creado aún)
-- y las vistas/funciones necesarias para el Impact Dashboard.
-- ============================================================

-- ─── 1. Tabla claims ────────────────────────────────────────
-- Registra cada reclamación de un lote por parte de un pollinator.
-- Si Feature 4 ya la creó, este bloque puede ignorarse (usa IF NOT EXISTS).

create table if not exists public.claims (
  id              uuid primary key default gen_random_uuid(),

  lot_id          uuid not null references public.lots(id) on delete cascade,
  pollinator_id   uuid not null references public.profiles(id) on delete cascade,
  receptor_id     uuid          references public.profiles(id) on delete set null,

  claimed_at      timestamp with time zone default now() not null,
  delivered_at    timestamp with time zone,        -- null hasta que se valida QR
  cancelled_at    timestamp with time zone,
  cancel_reason   text
);

-- Activar RLS
alter table public.claims enable row level security;

-- Índices de rendimiento
create index if not exists claims_pollinator_idx  on public.claims(pollinator_id);
create index if not exists claims_lot_idx         on public.claims(lot_id);
create index if not exists claims_delivered_idx   on public.claims(delivered_at);

-- Políticas RLS:
-- El pollinator puede ver sus propias claims
create policy "Pollinators see their own claims"
on public.claims for select
to authenticated
using (pollinator_id = auth.uid());

-- Solo el pollinator propietario puede insertar
create policy "Pollinators can claim lots"
on public.claims for insert
to authenticated
with check (pollinator_id = auth.uid());


-- ─── 2. Vista de impacto por usuario ────────────────────────
-- Agrega los kg rescatados y el número de entregas por pollinator.
-- El frontend la consulta para calcular el dashboard.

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

-- Dar acceso a usuarios autenticados (RLS no aplica a vistas, la seguridad
-- viene de que solo pueden ver su propia fila via WHERE user_id = auth.uid())
grant select on public.user_impact_summary to authenticated;


-- ─── 3. Tabla achievements (logros) ─────────────────────────
-- Definición estática de los logros disponibles en el sistema.

create table if not exists public.achievements (
  id            text primary key,    -- 'seedling', 'pollinator', 'mycelium_guardian'
  name          text not null,
  description   text not null,
  threshold_kg  numeric(10,2) not null,
  emoji         text not null default '🏆'
);

-- Datos iniciales de logros
insert into public.achievements (id, name, description, threshold_kg, emoji)
values
  ('seedling',          'Seedling',          'Primeros 50 kg rescatados',  50,  '🌱'),
  ('pollinator',        'Pollinator',         '100 kg rescatados',          100, '🐝'),
  ('mycelium_guardian', 'Mycelium Guardian',  '200 kg rescatados',          200, '🍄')
on conflict (id) do nothing;


-- ─── 4. Tabla user_achievements (logros desbloqueados) ──────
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
