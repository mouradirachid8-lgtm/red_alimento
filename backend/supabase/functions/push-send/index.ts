// Edge Function: push-send
// Feature 8 — Waggle Dance y Notificaciones
// ----------------------------------------------------------------------
// Invocada por el dispatcher pg_net cuando se otorga un logro. Lee la
// notificación persistida y todas las suscripciones Web Push del usuario,
// firma con VAPID y entrega. Limpia suscripciones expiradas (404/410).
//
// Autenticación: header `x-push-secret` contra PUSH_FUNCTION_SECRET.
// Se despliega con --no-verify-jwt porque el caller es pg_net, no un user.
// ----------------------------------------------------------------------

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const VAPID_PUBLIC_KEY     = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY    = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT        = Deno.env.get("VAPID_SUBJECT")!;
const PUSH_FUNCTION_SECRET = Deno.env.get("PUSH_FUNCTION_SECRET")!;
const SUPABASE_URL         = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY     = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (req.headers.get("x-push-secret") !== PUSH_FUNCTION_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  let body: { user_id?: string; notification_id?: string };
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const { user_id, notification_id } = body;
  if (!user_id || !notification_id) {
    return new Response("Missing user_id or notification_id", { status: 400 });
  }

  const { data: notification, error: notifErr } = await supabase
    .from("notifications")
    .select("title, body, payload")
    .eq("id", notification_id)
    .single();

  if (notifErr || !notification) {
    return new Response("Notification not found", { status: 404 });
  }

  const { data: subscriptions, error: subsErr } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", user_id);

  if (subsErr) {
    return new Response("Failed to load subscriptions", { status: 500 });
  }

  if (!subscriptions || subscriptions.length === 0) {
    return json({ sent: 0, removed_dead: 0 });
  }

  const payload = JSON.stringify({
    notification: {
      title: notification.title,
      body: notification.body,
      icon: "/icons/icon-192x192.png",
      badge: "/icons/icon-72x72.png",
      data: {
        url: "/tabs/waggle",
        ...notification.payload,
      },
    },
  });

  const successfulIds: string[] = [];
  const deadIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        successfulIds.push(sub.id);
      } catch (e) {
        // WebPushError tiene statusCode con el código del push service
        const statusCode = (e as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          deadIds.push(sub.id);
        } else {
          console.error("Push error", sub.id, statusCode, e);
        }
      }
    })
  );

  if (successfulIds.length > 0) {
    await supabase
      .from("push_subscriptions")
      .update({ last_used_at: new Date().toISOString() })
      .in("id", successfulIds);
  }

  if (deadIds.length > 0) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .in("id", deadIds);
  }

  return json({ sent: successfulIds.length, removed_dead: deadIds.length });
});

function json(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
