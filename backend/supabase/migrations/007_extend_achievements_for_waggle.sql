-- ============================================================
-- 007_extend_achievements_for_waggle.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Extiende el catálogo `public.achievements` creado en 006 (Feature 7)
-- con los campos necesarios para Waggle Dance (categoría, XP, presentación)
-- e inserta los logros de publicación, reclamación y handshake.
--
-- ADITIVO: no modifica columnas existentes ni altera los 3 logros de impacto
-- ya seedeados por Feature 7 (seedling, pollinator, mycelium_guardian).
-- ============================================================


-- ─── 1. Añadir columnas nuevas ───────────────────────────────
alter table public.achievements
  add column if not exists category    text,
  add column if not exists xp_reward   int  not null default 0,
  add column if not exists badge_color text not null default '#E8B84A',
  add column if not exists badge_tier  text not null default 'bronze',
  add column if not exists sort_order  int  not null default 0;


-- ─── 2. Backfill de los logros de impacto existentes ─────────
-- Asignamos category='impact', XP y tier sin tocar threshold_kg ni emoji.
update public.achievements
   set category   = 'impact',
       xp_reward  = case id
                      when 'seedling'          then 30
                      when 'pollinator'        then 80
                      when 'mycelium_guardian' then 200
                      else xp_reward
                    end,
       badge_tier = case id
                      when 'seedling'          then 'bronze'
                      when 'pollinator'        then 'silver'
                      when 'mycelium_guardian' then 'gold'
                      else badge_tier
                    end,
       sort_order = case id
                      when 'seedling'          then 40
                      when 'pollinator'        then 41
                      when 'mycelium_guardian' then 42
                      else sort_order
                    end
 where id in ('seedling','pollinator','mycelium_guardian');


-- ─── 3. Restricciones sobre las nuevas columnas ──────────────
alter table public.achievements
  alter column category set not null;

alter table public.achievements
  drop constraint if exists achievements_category_check;
alter table public.achievements
  add  constraint achievements_category_check
    check (category in ('publication','claim','handshake','impact','milestone'));

alter table public.achievements
  drop constraint if exists achievements_badge_tier_check;
alter table public.achievements
  add  constraint achievements_badge_tier_check
    check (badge_tier in ('bronze','silver','gold'));


-- ─── 4. RLS en achievements (catálogo, lectura pública) ──────
-- Feature 7 no activó RLS en esta tabla. La activamos con política
-- de lectura abierta para no romper consultas existentes.
alter table public.achievements enable row level security;

drop policy if exists "Achievements readable by all" on public.achievements;
create policy "Achievements readable by all"
  on public.achievements for select
  using (true);


-- ─── 5. Nuevos logros: publicación, reclamación, handshake ───
insert into public.achievements
  (id, name, description, threshold_kg, emoji,
   category, xp_reward, badge_color, badge_tier, sort_order)
values
  ('first_publication', 'Primer paso',         'Publicas tu primer lote',     0, '➕',
   'publication', 20,  '#E8B84A', 'bronze', 10),
  ('publications_10',   'Colmena activa',      '10 lotes publicados',         0, '🏪',
   'publication', 50,  '#D98C2B', 'silver', 11),
  ('publications_50',   'Polinizador mayor',   '50 lotes publicados',         0, '🏭',
   'publication', 200, '#A65A1F', 'gold',   12),

  ('first_claim',       'Primera recolección', 'Reclamas tu primer lote',     0, '🤲',
   'claim', 20,  '#E8B84A', 'bronze', 20),
  ('claims_10',         'Recolectora',         '10 reclamaciones',            0, '🧺',
   'claim', 50,  '#D98C2B', 'silver', 21),
  ('claims_50',         'Recolectora maestra', '50 reclamaciones',            0, '🚚',
   'claim', 200, '#A65A1F', 'gold',   22),

  ('first_handshake',   'Apretón cerrado',     '1er handshake completado',    0, '🤝',
   'handshake', 30, '#E8B84A', 'bronze', 30),
  ('handshakes_10',     'Cadena solidaria',    '10 handshakes completados',   0, '🔗',
   'handshake', 80, '#D98C2B', 'silver', 31)
on conflict (id) do nothing;
