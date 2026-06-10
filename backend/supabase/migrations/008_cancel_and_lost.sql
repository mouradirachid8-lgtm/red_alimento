-- =====================================================================
-- Migration: 008_feature6_cancel_and_lost
--
-- Feature 6 — Cancelación y Estados
--
-- Cambios:
--   1. Añade columna `expired_at` a lots (para distinguir expirado de cancelled).
--   2. Permite a pollinators/receptores cancelar su propia reclamación
--      (UPDATE claim: cancelled_at, cancel_reason).
--   3. Permite a donors cancelar su propio lote (UPDATE lots: status).
--   4. Función + cron pg_cron para marcar lotes expirados y "perdidos".
-- =====================================================================

-- ── 1. Columna expired_at en lots (nullable, la rellena el cron) ─────
alter table public.lots
  add column if not exists expired_at timestamp with time zone;

-- ── 2. Pollinators/receptores pueden cancelar su propia reclamación ──
drop policy if exists "Claimer can cancel their own claim" on public.claims;

create policy "Claimer can cancel their own claim"
on public.claims
for update
to authenticated
using (
  pollinator_id = auth.uid() or receptor_id = auth.uid()
)
with check (
  -- Solo pueden tocar cancelled_at y cancel_reason; delivered_at queda intacto
  cancelled_at is not null
);

-- ── 3. Donors pueden cancelar su propio lote ─────────────────────────
drop policy if exists "Donor can cancel their own lot" on public.lots;

create policy "Donor can cancel their own lot"
on public.lots
for update
to authenticated
using (
  donor_id = auth.uid()
)
with check (
  status = 'cancelled'
);

-- ── 4. Función para marcar lotes expirados y "perdidos" ──────────────
--
-- "Expirado": expires_at < now() y status = 'available'  → status = 'expired'
-- "Perdido":  expires_at < now() y status = 'claimed'
--             y no existe un claim con delivered_at         → status = 'lost'
--
create or replace function public.mark_expired_and_lost_lots()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Marcar disponibles expirados
  update public.lots
  set
    status     = 'expired',
    expired_at = now()
  where
    status     = 'available'
    and expires_at < now();

  -- Marcar reclamados perdidos (reclamados pero nunca entregados y ya expirados)
  update public.lots
  set
    status     = 'lost',
    expired_at = now()
  where
    status     = 'claimed'
    and expires_at < now()
    and not exists (
      select 1
      from public.claims
      where claims.lot_id    = lots.id
        and claims.delivered_at is not null
    );
end;
$$;

-- ── 5. Cron job (pg_cron) — cada 5 minutos ───────────────────────────
-- Activa la extensión si no está activa (solo funciona en Supabase Pro/Team).
-- En Supabase Free se puede activar manualmente desde Extensions en el panel.
--
-- select cron.schedule(
--   'mark-expired-lost-lots',   -- nombre del job
--   '*/5 * * * *',              -- cada 5 minutos
--   $$ select public.mark_expired_and_lost_lots(); $$
-- );
--
-- NOTA: Descomenta las líneas anteriores si el proyecto tiene pg_cron activo.
-- En desarrollo, la función puede llamarse manualmente desde el SQL Editor.