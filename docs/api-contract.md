# Contrato de API — RedAlimento

**Versión:** 0.1 (borrador inicial)
**Fecha:** 2026-06-06
**Stack:** Supabase + Edge Functions (Deno)

## Convenciones generales

- **Base URL:** `https://<project-ref>.supabase.co/functions/v1`
- **Auth:** Bearer JWT en header `Authorization: Bearer <token>` (excepto endpoints públicos marcados).
- **Formato:** JSON (UTF-8).
- **Errores:** estándar HTTP + body `{ "error": { "code": "string", "message": "string" } }`.
- **Timestamps:** ISO 8601 UTC.
- **IDs:** UUID v4.
- **Estados de lote:** `available` · `claimed` · `delivered` · `cancelled` · `expired` · `lost`.
- **Roles de usuario:** `donor` · `pollinator` · `receptor`.

---

## 1. Autenticación y Usuarios

### `POST /auth/signup`

Registra un usuario nuevo con un rol específico.

**Público.**

**Body:**

```json
{
  "email": "user@example.com",
  "password": "string",
  "name": "string",
  "role": "donor | pollinator | receptor",
  "location": "string"
}
```

**Response 201:**

```json
{
  "user": { "id": "uuid", "email": "string", "role": "string", "name": "string" },
  "session": { "access_token": "string", "refresh_token": "string" }
}
```

### `POST /auth/login`

**Público.**

**Body:** `{ "email": "string", "password": "string" }`
**Response 200:** misma estructura que signup.

### `GET /users/me`

Devuelve el perfil del usuario autenticado.

**Response 200:**

```json
{
  "id": "uuid",
  "email": "string",
  "name": "string",
  "role": "donor | pollinator | receptor",
  "location": "string",
  "created_at": "ISO8601",
  "level": "Seedling | Pollinator | Mycelium Guardian"
}
```

### `PATCH /users/me`

Actualiza datos del perfil propio.

---

## 2. Lotes (Lots)

### `GET /lots/nearby`

Lotes disponibles cerca de unas coordenadas.

**Query params:**

- `lat` (float, requerido)
- `lng` (float, requerido)
- `radius_km` (float, opcional, default 5)
- `category` (string, opcional, filtro)
- `urgency` (`urgent | medium | calm`, opcional)

**Response 200:**

```json
{
  "lots": [
    {
      "id": "uuid",
      "name": "Verde Orgánico",
      "description": "string",
      "image_url": "string",
      "weight_kg": 5.2,
      "categories": ["frutas", "verduras"],
      "urgency": "urgent | medium | calm",
      "expires_at": "ISO8601",
      "distance_m": 320,
      "donor_name": "string",
      "lat_approx": 38.345,
      "lng_approx": -0.481
    }
  ]
}
```

> ⚠️ `lat_approx`/`lng_approx` son **ubicación ofuscada** (radio de ~200m). La dirección exacta solo se devuelve tras reclamar el lote (FR14).

### `GET /lots/:id`

Detalle de un lote. Si el usuario lo ha reclamado, incluye dirección exacta.

**Response 200:**

```json
{
  "id": "uuid",
  "name": "string",
  "description": "string",
  "image_url": "string",
  "weight_kg": 5.2,
  "categories": ["string"],
  "urgency": "string",
  "expires_at": "ISO8601",
  "status": "available | claimed | delivered | cancelled | expired | lost",
  "donor": { "id": "uuid", "name": "string" },
  "address": "string | null",
  "lat": "float | null",
  "lng": "float | null"
}
```

### `POST /lots`

Crear un nuevo lote (solo rol `donor`).

**Body:**

```json
{
  "name": "string",
  "description": "string",
  "image_url": "string",
  "weight_kg": 5.2,
  "categories": ["frutas", "verduras"],
  "urgency": "urgent | medium | calm",
  "expires_in_minutes": 45,
  "address": "string",
  "lat": 38.345,
  "lng": -0.481
}
```

**Response 201:** lote completo.

### `GET /lots/mine`

Lotes del usuario autenticado. Filtra según su rol:

- `donor`: lotes que ha publicado.
- `pollinator`: lotes que ha reclamado.
- `receptor`: lotes recibidos en su organización.

**Query:** `status` (opcional, filtro).

### `POST /lots/:id/claim`

Reclamar un lote (solo rol `pollinator`). Cambia estado a `claimed` y devuelve dirección exacta.

**Body:** `{ "receptor_id": "uuid" }` (la ONG/Receptor a quien se va a entregar).
**Response 200:** lote con ubicación revelada.

### `POST /lots/:id/cancel`

Cancelar una reclamación o publicación propia.

**Body:**

```json
{
  "reason": "no_time | not_as_expected | transport_issue | change_of_plans | other",
  "comment": "string (opcional)"
}
```

---

## 3. QR Handshake

### `POST /qr/generate`

Generar un token QR único para que un Receptor (ONG) acredite la entrega.

**Solo rol `receptor`.**

**Response 200:**

```json
{
  "token": "string (JWT firmado, expira en 10 min)",
  "qr_payload": "string (lo que se codifica en el QR)",
  "expires_at": "ISO8601"
}
```

### `POST /qr/validate`

Valida el QR escaneado por un Pollinator al entregar el lote.

**Body:**

```json
{
  "lot_id": "uuid",
  "qr_payload": "string"
}
```

**Response 200:** lote actualizado a estado `delivered`, sumando impacto.

---

## 4. Impact Dashboard

### `GET /users/me/impact`

Estadísticas agregadas del usuario.

**Response 200:**

```json
{
  "kg_rescued": 127.5,
  "co2_saved_kg": 382.5,
  "deliveries_completed": 34,
  "level": "Mycelium Guardian",
  "level_progress_pct": 28,
  "next_level": "string",
  "trees_equivalent": 15,
  "meals_provided": 43,
  "recent_activity": [
    {
      "type": "delivery_completed",
      "lot_name": "Verde Orgánico",
      "weight_kg": 5.2,
      "timestamp": "ISO8601"
    }
  ]
}
```

### `GET /users/me/achievements`

Logros del usuario.

**Response 200:**

```json
{
  "achievements": [
    { "id": "seedling", "name": "Seedling", "description": "Primeros 50kg rescatados", "unlocked": true, "unlocked_at": "ISO8601" },
    { "id": "pollinator", "name": "Pollinator", "description": "100kg rescatados", "unlocked": true },
    { "id": "mycelium_guardian", "name": "Mycelium Guardian", "description": "200kg rescatados", "unlocked": false, "progress_pct": 64 }
  ]
}
```

---

## 5. Notificaciones Push

### `POST /push/subscribe`

Suscribir al usuario a notificaciones Web Push.

**Body:**

```json
{
  "endpoint": "string",
  "keys": { "p256dh": "string", "auth": "string" }
}
```

### `DELETE /push/subscribe`

Desuscribirse.

### Tipos de eventos push (informativo, no es endpoint)

- `lot_claimed` → al donor cuando un pollinator reclama su lote.
- `lot_nearby_urgent` → a pollinators cercanos cuando un lote urgente se publica.
- `lot_delivered` → al donor cuando se valida el QR.
- `achievement_unlocked` → al usuario al desbloquear logro.

---

## 6. Cron Jobs (internos, no expuestos)

- **`expire-lots`** (cada 5 min): marca como `expired` los lotes cuyo `expires_at` ha pasado.
- **`detect-lost-lots`** (cada 30 min): lotes en estado `claimed` sin entregar en >24h pasan a `lost` (FR11).

---

## Tablas Supabase (schema base)

```
profiles            (id, email, name, role, location, created_at)
lots                (id, donor_id, name, description, image_url, weight_kg,
                     categories[], urgency, expires_at, status, address, lat, lng,
                     created_at)
claims              (id, lot_id, pollinator_id, receptor_id, claimed_at,
                     delivered_at, cancelled_at, cancel_reason)
achievements        (id, name, description, threshold_kg)
user_achievements   (user_id, achievement_id, unlocked_at)
push_subscriptions  (user_id, endpoint, p256dh, auth)
```

---

## Pendiente de consensuar entre el equipo

- [ ] Validar nombres exactos de endpoints.
- [ ] Decidir si `categories` es enum o tabla aparte.
- [ ] Definir thresholds exactos de niveles (Seedling, Pollinator, Mycelium Guardian).
- [ ] Acordar política de retención de fotos en Supabase Storage.
- [ ] Definir si "ubicación ofuscada" usa cuadrícula o ruido aleatorio.