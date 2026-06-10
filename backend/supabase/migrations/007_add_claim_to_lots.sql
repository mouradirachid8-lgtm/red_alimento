-- =====================================================================
-- Migration: 005_claims_rls
--
-- La tabla `claims` ya existe en la base de datos (creada por otro
-- miembro del equipo). Este fichero solo añade la política RLS para
-- que pollinators y receptores puedan insertar y leer sus propias
-- reclamaciones, y para que los donors puedan leer las reclamaciones
-- de sus lotes.
-- =====================================================================

-- Función auxiliar para comprobar si el usuario es el donante del lote.
-- Se define como SECURITY DEFINER para que se ejecute con privilegios de administrador,
-- omite el RLS sobre la tabla 'lots' rompiendo el bucle de recursión infinita.
create or replace function public.is_lot_donor(lot_id uuid, user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.lots
    where id = lot_id and donor_id = user_id
  );
$$;

-- Eliminar políticas creadas en este fichero si ya existen para evitar errores al re-ejecutar
drop policy if exists "Users can insert their own claims" on public.claims;
drop policy if exists "Users can read their own claims" on public.claims;
drop policy if exists "Donors can update claims on their lots" on public.claims;
drop policy if exists "Pollinators and receptors can claim available lots" on public.lots;
drop policy if exists "Authenticated users can view available lots or their own claimed lots" on public.lots;

-- Activar RLS en la tabla claims (por si no está activo aún)
alter table public.claims enable row level security;

-- Pollinators/receptores pueden insertar su propia reclamación
create policy "Users can insert their own claims"
on public.claims
for insert
to authenticated
with check (
  pollinator_id = auth.uid() or receptor_id = auth.uid()
);

-- Pollinators/receptores pueden leer sus propias reclamaciones y los donors también
create policy "Users can read their own claims"
on public.claims
for select
to authenticated
using (
  pollinator_id = auth.uid() or receptor_id = auth.uid()
  or public.is_lot_donor(lot_id, auth.uid())
);

-- Los donors pueden actualizar el estado de los claims de sus lotes
-- (delivered_at, cancelled_at, cancel_reason)
create policy "Donors can update claims on their lots"
on public.claims
for update
to authenticated
using (
  public.is_lot_donor(claims.lot_id, auth.uid())
);

-- Permite a pollinators y receptores actualizar el status del lote
-- reclamado a 'claimed'
create policy "Pollinators and receptors can claim available lots"
on public.lots
for update
to authenticated
using (
  status = 'available' and donor_id != auth.uid()
  and exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role in ('pollinator', 'receptor')
  )
)
with check (
  status = 'claimed'
);

-- OJO!!! Esta sentencia se ha cambiado respecto a la migration 004_create_lots.sql (reemplaza su política de select para evitar recursión infinita y limitar visibilidad a disponibles y reclamados por uno mismo)
drop policy if exists "Authenticated users can view available lots" on public.lots;
drop policy if exists "Users can view lots they have claimed" on public.lots;

-- Crea una política restrictiva de select para los lotes
create policy "Authenticated users can view available lots or their own claimed lots"
on public.lots
for select
to authenticated
using (
  status = 'available'
  or donor_id = auth.uid()
  or exists (
    select 1 from public.claims
    where claims.lot_id = lots.id
      and (claims.pollinator_id = auth.uid() or claims.receptor_id = auth.uid())
  )
);

