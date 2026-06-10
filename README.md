# RedAlimento

Ecosistema comunitario para conectar comercios con excedentes alimentarios con voluntarios y ONGs del barrio, reduciendo el desperdicio y reforzando la solidaridad local.

Proyecto académico — Universidad de Alicante, curso 2025-26.

## Stack

- **Frontend:** Ionic 8 + Angular (NgModules), PWA
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Realtime) + Edge Functions (Deno)
- **API:** REST custom expuesta vía Edge Functions sobre Supabase
- **Mapas:** Leaflet
- **Notificaciones:** Web Push API (VAPID)
- **QR:** `html5-qrcode` (escaneo) + `qrcode` (generación)

## Estructura del repositorio

```
redalimento/
├── app/          # Aplicación Ionic + Angular (PWA)
├── backend/      # Supabase: migraciones SQL, RLS y Edge Functions
└── docs/         # PRD, contrato de API y diseño Figma
```

## Cómo arrancar la app en local

```bash
cd app
npm install
ionic serve
```

> ⚠️ Antes de arrancar la app por primera vez, hay que configurar las credenciales de Supabase en `app/src/environments/environment.ts`. Ver sección [Backend (Supabase)](#backend-supabase) abajo.

## Documentación

- [PRD](docs/prd.md) — Requisitos del producto
- [Contrato de API](docs/api-contract.md) — Endpoints expuestos por el backend
- [Diseño](docs/figma/) — Capturas del diseño en Figma

---

## Backend (Supabase)

El backend está alojado en **un único proyecto compartido de Supabase**. Los 8 miembros del equipo apuntan a la misma instancia, lo que asegura que todos trabajamos sobre el mismo schema y los mismos datos en todo momento.

### Acceso al proyecto

- **Owner del proyecto:** Darío (cuenta personal de Supabase).
- **Los 7 miembros restantes** han sido invitados al proyecto con rol **Developer** desde `Organization Settings → Team`. Esto les permite ver y modificar el panel sin riesgo de borrar el proyecto.
- **Credenciales (Project URL + anon key):** se comparten por el canal privado del grupo. **No se suben al repo bajo ningún concepto.**

### Configuración local

Cada miembro, al clonar el repo, debe crear su propio archivo de entorno:

1. Copiar `app/src/environments/environment.example.ts` a `app/src/environments/environment.ts`.
2. Pegar la `Project URL` y la `anon public key` que ha compartido el grupo.

El archivo `environment.ts` está incluido en `.gitignore` para evitar subir claves al repo.

### Política de cambios en el schema

Aunque trabajamos sobre un proyecto compartido sin tooling de migraciones automatizado, **versionamos manualmente todos los cambios de schema** para que queden registrados en Git:

1. Cuando alguien necesita crear/modificar una tabla, política RLS, función o Edge Function, lo hace **en el panel de Supabase** (SQL Editor o Table Editor).
2. Inmediatamente después, **copia el SQL ejecutado** y lo guarda en `backend/supabase/migrations/` siguiendo la convención:

   ```
   001_create_profiles.sql
   002_add_rls_profiles.sql
   003_create_lots.sql
   ...
   ```

3. Lo commitea junto con el código de la feature en la misma PR.

Esto nos permite:

- Tener trazabilidad completa del schema en Git.
- Reproducir la BD desde cero si algún día hay que migrar.
- Defender el "cómo" del backend en la entrega (responde al enunciado: *"Consensuad la interfaz API, y decidid quiénes la van a implementar y cómo"*).

### Aviso

> ⚠️ Al ser una BD compartida, **cualquier cambio destructivo afecta a los 8**. Antes de borrar tablas, modificar columnas existentes o cambiar políticas RLS, avisad en el grupo. Para pruebas de datos, usad usuarios y registros propios con prefijos identificables (ej. `[DARIO_TEST]`).

---

## División del trabajo

El equipo está formado por **8 miembros** y el trabajo se divide en **features transversales**. Cada feature es vertical: incluye la parte de backend (tabla en Supabase, políticas RLS y Edge Function) y la parte de frontend (pantallas Ionic, servicios y modelos).

| # | Feature | Pantallas principales | Backend |
|---|---|---|---|
| 1 | **Autenticación y Roles** | Login, Register (Join the Symbiosis) | Tabla `profiles`, Supabase Auth, RLS base, Edge Functions `signup`/`login` |
| 2 | **Mapa y Geolocalización (Biome)** | Tab Biome con mapa Leaflet, marcadores, popup | PostGIS, Edge Function `GET /lots/nearby` |
| 3 | **Publicación de Lotes (Create)** | Tab Create, plantillas "Digital Aroma", confirmación | Tabla `lots`, Supabase Storage, `POST /lots` |
| 4 | **Detalle y Reclamación** | Info Negocio, slider "Desliza para reclamar" | `GET /lots/:id`, `POST /lots/:id/claim` |
| 5 | **QR Handshake** | Tab Handshake (Pre Scan, Scanning, OK), generación QR ONG | `POST /qr/generate`, `POST /qr/validate` (OTP firmado) |
| 6 | **Cancelación y Estados** | Pantallas de cancelación, gestión de "Lotes Perdidos" | `POST /lots/:id/cancel`, cron de detección |
| 7 | **Impact Dashboard y Perfil** | Tab Impact (kg, CO₂, equivalente, actividad) | `GET /users/me/impact`, vistas SQL agregadas |
| 8 | **Waggle Dance y Notificaciones** | Logros, badges, nivel | Triggers de logros, Web Push API (VAPID) |

### Asignaciones

| Miembro | Feature |
|---|---|
| Darío | Feature 1 — Autenticación y Roles |
| Iñaki | Feature 2 - Mapa y Geolocalización (Biome)|
| Gabriel | Feature 3 — Publicación de Lotes (Create) |
| Daniel | Feature 4 - Detalle y Reclamación |
| Georg | Feature 5 - QR Handshake |
| Rachid | Feature 6 — Cancelación y Estados |
| Alberto | Feature 7 — Impact Dashboard y Perfil |
| Pablo | Feature 8 - Waggle Dance y Notificaciones |

### Orden de implementación recomendado

1. **Semana 1:** Feature 1 (Auth) bloquea al resto → debe arrancar primero.
2. **Semana 2-3:** Features 2, 3, 4 en paralelo (núcleo del ciclo Publicar-Reclamar).
3. **Semana 4:** Features 5, 6, 7 en paralelo.
4. **Semana 5:** Feature 8 (depende de tener datos de impacto reales) + integración final.

## Convenciones

- **Rama principal:** `main` (protegida, solo merge vía PR).
- **Ramas de trabajo:** `feat/<feature-name>` por miembro (ej. `feat/auth`, `feat/biome`).
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- **Estilo:** NgModule (no standalone), `standalone: false` explícito en componentes.
