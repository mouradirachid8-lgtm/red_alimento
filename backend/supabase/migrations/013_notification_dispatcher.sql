-- ============================================================
-- 013_notification_dispatcher.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Cuando se otorga un logro (INSERT en user_achievements):
--   1) Inserta una notificación persistida en `notifications`.
--   2) Si la config GUC `app.push_function_url` y `app.push_function_secret`
--      está presente, dispara una llamada asíncrona a la Edge Function
--      `push-send` vía pg_net (Web Push real).
--
-- Si la config no está presente (situación actual hasta Fase 2), el
-- dispatcher solo persiste la notificación. La migración es funcional
-- desde el día uno y se "despierta" automáticamente al setear las GUCs.
--
-- pg_net es asíncrono: encola la HTTP request y devuelve un request_id
-- inmediatamente. Un fallo posterior en la Edge Function NO bloquea
-- el INSERT en user_achievements.
-- ============================================================


-- ─── 1. Activar pg_net (extensión nativa de Supabase) ────────
create extension if not exists pg_net;


-- ─── 2. Función dispatcher ───────────────────────────────────
create or replace function public.tg_user_achievement_dispatch_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ach       record;
  v_notif_id  uuid;
  v_url       text;
  v_secret    text;
begin
  -- Datos del logro recién otorgado
  select id, name, description, xp_reward, emoji
    into v_ach
    from public.achievements
   where id = NEW.achievement_id;

  -- 2.1 Persistir la notificación (siempre)
  insert into public.notifications (user_id, type, title, body, payload)
  values (
    NEW.user_id,
    'achievement_unlocked',
    v_ach.emoji || ' Nuevo logro: ' || v_ach.name,
    v_ach.description,
    jsonb_build_object(
      'achievement_id', v_ach.id,
      'xp_reward',      v_ach.xp_reward,
      'emoji',          v_ach.emoji
    )
  )
  returning id into v_notif_id;

  -- 2.2 Disparar Web Push solo si la Edge Function está configurada
  v_url    := current_setting('app.push_function_url',    true);
  v_secret := current_setting('app.push_function_secret', true);

  if v_url is not null and v_url <> ''
     and v_secret is not null and v_secret <> '' then
    perform net.http_post(
      url     := v_url,
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'x-push-secret', v_secret
      ),
      body    := jsonb_build_object(
        'user_id',         NEW.user_id,
        'notification_id', v_notif_id
      ),
      timeout_milliseconds := 5000
    );
  end if;

  return NEW;
end;
$$;


-- ─── 3. Trigger ──────────────────────────────────────────────
drop trigger if exists trg_user_achievement_dispatch_notification
  on public.user_achievements;

create trigger trg_user_achievement_dispatch_notification
  after insert on public.user_achievements
  for each row execute function public.tg_user_achievement_dispatch_notification();


-- ============================================================
-- CÓMO "DESPERTAR" EL DISPATCHER (ejecutar en Fase 2, no ahora)
-- ============================================================
-- Una vez desplegada la Edge Function push-send y generado un
-- secreto compartido, ejecutar (sustituyendo los valores):
--
--   alter database postgres
--     set app.push_function_url = 'https://<proyecto>.supabase.co/functions/v1/push-send';
--
--   alter database postgres
--     set app.push_function_secret = '<secreto-largo-aleatorio>';
--
-- Las GUCs se aplican a sesiones NUEVAS. En el SQL Editor basta
-- con cerrar la pestaña y abrir una nueva; el resto de la app se
-- reconecta sola al pool.
-- ============================================================
