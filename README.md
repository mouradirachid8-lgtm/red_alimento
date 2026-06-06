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

## Documentación

- [PRD](docs/PRD.md) — Requisitos del producto
- [Contrato de API](docs/api-contract.md) — Endpoints expuestos por el backend
- [Diseño](docs/figma/) — Capturas del diseño en Figma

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
| Darío         | Feature 1 |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |
| _Por asignar_ | Feature X |



## Convenciones

- **Rama principal:** `main` (protegida, solo merge vía PR).
- **Ramas de trabajo:** `feat/<feature-name>` por miembro (ej. `feat/auth`, `feat/biome`).
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- **Estilo:** NgModule (no standalone), `standalone: false` explícito en componentes.