-- ============================================================
-- 011_create_waggle_stats_view.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Vista agregada con las estadísticas del usuario para Waggle Dance.
-- Se filtra por auth.uid() para que cada usuario solo vea su fila.
-- Reutiliza user_impact_summary (Feature 7) para los kg rescatados.
-- ============================================================

create or replace view public.v_user_waggle_stats as
select
  p.id                            as user_id,
  coalesce(lp.cnt, 0)             as lots_published,
  coalesce(cl.cnt, 0)             as claims_made,
  coalesce(hs.cnt, 0)             as handshakes_completed,
  coalesce(uis.kg_rescued, 0)::numeric(10,2) as kg_rescued,
  coalesce(uax.xp, 0)             as xp_total,
  coalesce(
    (select max(l.level)
       from public.levels l
      where l.xp_required <= coalesce(uax.xp, 0)),
    1
  )                               as current_level
from public.profiles p
left join (
  select donor_id, count(*) as cnt
    from public.lots
   group by donor_id
) lp on lp.donor_id = p.id
left join (
  select pollinator_id, count(*) as cnt
    from public.claims
   group by pollinator_id
) cl on cl.pollinator_id = p.id
left join (
  select pollinator_id, count(*) as cnt
    from public.claims
   where delivered_at is not null
   group by pollinator_id
) hs on hs.pollinator_id = p.id
left join public.user_impact_summary uis
       on uis.user_id = p.id
left join (
  select ua.user_id, sum(a.xp_reward) as xp
    from public.user_achievements ua
    join public.achievements a on a.id = ua.achievement_id
   group by ua.user_id
) uax on uax.user_id = p.id
where p.id = auth.uid();

grant select on public.v_user_waggle_stats to authenticated;

comment on view public.v_user_waggle_stats is
  'Stats agregadas del usuario actual para Waggle Dance (Feature 8).';
