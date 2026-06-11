-- ============================================================
-- 012_achievement_triggers.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Otorga logros automáticamente cuando ocurren eventos de negocio:
--   - INSERT en lots              → publications_*
--   - INSERT en claims            → claims_*
--   - UPDATE en claims (delivery) → handshakes_* + impacto (seedling/pollinator/mycelium_guardian)
--
-- Todas las funciones son SECURITY DEFINER porque user_achievements
-- tiene RLS que bloquea writes desde usuarios normales. Idempotencia
-- garantizada por la PK (user_id, achievement_id) + ON CONFLICT.
--
-- Al final hace BACKFILL silencioso sobre los datos ya existentes.
-- Esto debe ejecutarse ANTES de la 013 (dispatcher de notificaciones)
-- para que no se generen pushes spam por datos históricos.
-- ============================================================


-- ─── Helper: otorgar logro idempotente ───────────────────────
create or replace function public.grant_achievement(p_user uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_achievements (user_id, achievement_id)
  values (p_user, p_code)
  on conflict do nothing;
end;
$$;


-- ─── Trigger 1: AFTER INSERT ON lots (publicaciones) ─────────
create or replace function public.tg_lots_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  select count(*) into v_count
    from public.lots
   where donor_id = NEW.donor_id;

  if v_count = 1  then perform public.grant_achievement(NEW.donor_id, 'first_publication'); end if;
  if v_count = 10 then perform public.grant_achievement(NEW.donor_id, 'publications_10');   end if;
  if v_count = 50 then perform public.grant_achievement(NEW.donor_id, 'publications_50');   end if;

  return NEW;
end;
$$;

drop trigger if exists trg_lots_after_insert on public.lots;
create trigger trg_lots_after_insert
  after insert on public.lots
  for each row execute function public.tg_lots_after_insert();


-- ─── Trigger 2: AFTER INSERT ON claims (reclamaciones) ───────
create or replace function public.tg_claims_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  select count(*) into v_count
    from public.claims
   where pollinator_id = NEW.pollinator_id;

  if v_count = 1  then perform public.grant_achievement(NEW.pollinator_id, 'first_claim'); end if;
  if v_count = 10 then perform public.grant_achievement(NEW.pollinator_id, 'claims_10');   end if;
  if v_count = 50 then perform public.grant_achievement(NEW.pollinator_id, 'claims_50');   end if;

  return NEW;
end;
$$;

drop trigger if exists trg_claims_after_insert on public.claims;
create trigger trg_claims_after_insert
  after insert on public.claims
  for each row execute function public.tg_claims_after_insert();


-- ─── Trigger 3: AFTER UPDATE ON claims (handshake + impacto) ─
create or replace function public.tg_claims_after_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_handshakes int;
  v_kg         numeric(10,2);
begin
  -- Solo nos interesa la transición NULL → NOT NULL en delivered_at
  if NEW.delivered_at is null     then return NEW; end if;
  if OLD.delivered_at is not null then return NEW; end if;

  -- Handshakes completados por este pollinator
  select count(*) into v_handshakes
    from public.claims
   where pollinator_id = NEW.pollinator_id
     and delivered_at is not null;

  if v_handshakes = 1  then perform public.grant_achievement(NEW.pollinator_id, 'first_handshake'); end if;
  if v_handshakes = 10 then perform public.grant_achievement(NEW.pollinator_id, 'handshakes_10');   end if;

  -- Kg rescatados acumulados por este pollinator
  select coalesce(sum(l.weight_kg), 0) into v_kg
    from public.claims c
    join public.lots   l on l.id = c.lot_id
   where c.pollinator_id = NEW.pollinator_id
     and c.delivered_at is not null;

  -- Otorgamos genéricamente todos los logros de impacto cuyo umbral
  -- ya cubre v_kg. Añadir nuevos logros 'impact' al catálogo no
  -- requiere tocar este trigger.
  insert into public.user_achievements (user_id, achievement_id)
  select NEW.pollinator_id, a.id
    from public.achievements a
   where a.category    = 'impact'
     and a.threshold_kg <= v_kg
  on conflict do nothing;

  return NEW;
end;
$$;

drop trigger if exists trg_claims_after_delivery on public.claims;
create trigger trg_claims_after_delivery
  after update on public.claims
  for each row execute function public.tg_claims_after_delivery();


-- ============================================================
-- BACKFILL sobre datos existentes
-- ============================================================
-- Otorga logros que ya deberían estar concedidos según el estado
-- actual de la BD. Idempotente. Silencioso porque el dispatcher
-- de notificaciones (013) todavía no existe en este punto.
-- ============================================================

-- Publicaciones
insert into public.user_achievements (user_id, achievement_id)
select donor_id, 'first_publication'
  from public.lots
 group by donor_id
having count(*) >= 1
on conflict do nothing;

insert into public.user_achievements (user_id, achievement_id)
select donor_id, 'publications_10'
  from public.lots
 group by donor_id
having count(*) >= 10
on conflict do nothing;

insert into public.user_achievements (user_id, achievement_id)
select donor_id, 'publications_50'
  from public.lots
 group by donor_id
having count(*) >= 50
on conflict do nothing;

-- Reclamaciones
insert into public.user_achievements (user_id, achievement_id)
select pollinator_id, 'first_claim'
  from public.claims
 group by pollinator_id
having count(*) >= 1
on conflict do nothing;

insert into public.user_achievements (user_id, achievement_id)
select pollinator_id, 'claims_10'
  from public.claims
 group by pollinator_id
having count(*) >= 10
on conflict do nothing;

insert into public.user_achievements (user_id, achievement_id)
select pollinator_id, 'claims_50'
  from public.claims
 group by pollinator_id
having count(*) >= 50
on conflict do nothing;

-- Handshakes (claims entregadas)
insert into public.user_achievements (user_id, achievement_id)
select pollinator_id, 'first_handshake'
  from public.claims
 where delivered_at is not null
 group by pollinator_id
having count(*) >= 1
on conflict do nothing;

insert into public.user_achievements (user_id, achievement_id)
select pollinator_id, 'handshakes_10'
  from public.claims
 where delivered_at is not null
 group by pollinator_id
having count(*) >= 10
on conflict do nothing;

-- Impacto (kg rescatados acumulados): genérico contra el catálogo
insert into public.user_achievements (user_id, achievement_id)
select uis.user_id, a.id
  from public.user_impact_summary uis
  cross join public.achievements a
 where a.category    = 'impact'
   and a.threshold_kg <= uis.kg_rescued
   and uis.kg_rescued > 0
on conflict do nothing;
