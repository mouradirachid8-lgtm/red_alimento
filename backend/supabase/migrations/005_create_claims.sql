-- =====================================================================
-- Migration: 005_create_claims
-- =====================================================================
-- Crea la tabla `claims` que registra las reclamaciones de lotes por
-- voluntarios (pollinators) para una ONG/Receptor específica.
-- =====================================================================

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots(id) on delete cascade,
  pollinator_id uuid not null references public.profiles(id) on delete cascade,
  receptor_id uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamp with time zone default now() not null,
  delivered_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  cancel_reason text check (cancel_reason in ('no_time', 'not_as_expected', 'transport_issue', 'change_of_plans', 'other')),

  -- Un lote solo puede tener una reclamación activa a la vez
  constraint unique_active_lot_claim unique (lot_id)
);

-- Activa Row Level Security
alter table public.claims enable row level security;

-- Índices para optimizar las consultas de la feature
create index if not exists claims_lot_id_idx on public.claims(lot_id);
create index if not exists claims_pollinator_id_idx on public.claims(pollinator_id);
create index if not exists claims_receptor_id_idx on public.claims(receptor_id);

-- Función auxiliar de seguridad definer para evitar recursión infinita en las políticas RLS.
-- Al usar 'security definer', la función se ejecuta omitiendo las políticas RLS de la tabla 'lots'.
create or replace function public.is_lot_donor(lot_id uuid, user_id uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  return exists (
    select 1 from public.lots
    where id = lot_id and donor_id = user_id
  );
end;
$$;

-- Políticas RLS

-- 1. SELECT: los usuarios relacionados con la reclamación (pollinator, receptor, o donor del lote) pueden verla.
-- Usamos la función auxiliar 'is_lot_donor' para prevenir bucles de recursión RLS si 'lots' tiene políticas que leen de 'claims'.
drop policy if exists "Users can view related claims" on public.claims;
create policy "Users can view related claims"
  on public.claims
  for select
  to authenticated
  using (
    pollinator_id = auth.uid()
    or receptor_id = auth.uid()
    or public.is_lot_donor(lot_id, auth.uid())
  );

-- 2. INSERT: Solo los pollinators pueden crear reclamaciones
drop policy if exists "Pollinators can create claims" on public.claims;
create policy "Pollinators can create claims"
  on public.claims
  for insert
  to authenticated
  with check (
    pollinator_id = auth.uid()
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role = 'pollinator'
    )
  );

-- 3. UPDATE: El pollinator o el receptor pueden actualizar (por ejemplo, para cancelar o marcar entregado)
drop policy if exists "Related users can update claims" on public.claims;
create policy "Related users can update claims"
  on public.claims
  for update
  to authenticated
  using (
    pollinator_id = auth.uid()
    or receptor_id = auth.uid()
  )
  with check (
    pollinator_id = auth.uid()
    or receptor_id = auth.uid()
  );

-- Comentario descriptivo
comment on table public.claims is 'Reclamaciones y entregas de lotes de RedAlimento.';
