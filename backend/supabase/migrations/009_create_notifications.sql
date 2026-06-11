-- ============================================================
-- 009_create_notifications.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Histórico de notificaciones del usuario. El Web Push es solo el
-- vehículo de entrega; esta tabla es la fuente de verdad para
-- mostrar el centro de notificaciones in-app y recuperar avisos
-- perdidos cuando el usuario estaba offline.
-- ============================================================

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text not null,
  payload     jsonb not null default '{}'::jsonb,
  read_at     timestamp with time zone,
  created_at  timestamp with time zone not null default now()
);

-- Feed del usuario (orden cronológico inverso).
create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);

-- Badge de no leídas (índice parcial: solo filas con read_at nulo).
create index if not exists notifications_user_unread_idx
  on public.notifications(user_id)
  where read_at is null;

alter table public.notifications enable row level security;

-- SELECT: solo las propias
drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

-- UPDATE: solo las propias (para marcar leído).
-- No restringimos qué columnas se tocan: el cliente solo expone
-- markRead() en NotificationsService y el riesgo de manipular
-- title/body propios es nulo (no afecta a otros usuarios).
drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Sin política INSERT/DELETE: solo service_role o funciones
-- SECURITY DEFINER (el trigger dispatcher de la migración 013).

comment on table public.notifications is
  'Histórico de notificaciones del usuario (Feature 8 Waggle Dance).';
