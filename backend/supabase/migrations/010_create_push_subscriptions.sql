-- ============================================================
-- 010_create_push_subscriptions.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Almacena las suscripciones Web Push (VAPID) registradas por el
-- usuario. Una fila por canal (navegador/dispositivo). La Edge
-- Function `push-send` lee esta tabla con service_role para enviar
-- notificaciones a todos los canales del destinatario.
-- ============================================================

create table if not exists public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  endpoint      text not null unique,
  p256dh        text not null,
  auth          text not null,
  user_agent    text,
  created_at    timestamp with time zone not null default now(),
  last_used_at  timestamp with time zone
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

-- Una sola política para las 4 operaciones: el usuario gestiona sus canales.
drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.push_subscriptions is
  'Canales Web Push del usuario (Feature 8 Waggle Dance).';
