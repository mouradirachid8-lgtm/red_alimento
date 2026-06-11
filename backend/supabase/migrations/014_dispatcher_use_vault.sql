-- ============================================================
-- 014_dispatcher_use_vault.sql
-- Feature 8 — Waggle Dance y Notificaciones
-- ============================================================
-- Sustituye la función del dispatcher creada en 013 para que lea
-- la URL de la Edge Function y el secret compartido desde Supabase
-- Vault, en vez de GUCs vía ALTER DATABASE SET.
--
-- Motivo: Supabase managed Postgres no concede permisos para
-- ALTER DATABASE SET. Vault es el patrón oficial Supabase para
-- almacenar secretos accesibles desde funciones SQL / triggers.
--
-- PREREQUISITO: ejecutar antes en el SQL Editor:
--   select vault.create_secret('<url>',    'push_function_url');
--   select vault.create_secret('<secret>', 'push_function_secret');
-- ============================================================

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
  select id, name, description, xp_reward, emoji
    into v_ach
    from public.achievements
   where id = NEW.achievement_id;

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

  -- Lee config desde Vault. Si alguno de los dos secretos no existe
  -- (todavía no creados), el dispatcher se mantiene "dormido": persiste
  -- la notificación pero no intenta el Web Push.
  select decrypted_secret into v_url
    from vault.decrypted_secrets
   where name = 'push_function_url';

  select decrypted_secret into v_secret
    from vault.decrypted_secrets
   where name = 'push_function_secret';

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
