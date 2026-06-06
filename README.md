# RedAlimento

Ecosistema comunitario para conectar comercios con excedentes alimentarios con voluntarios y ONGs del barrio, reduciendo el desperdicio y reforzando la solidaridad local.

Proyecto académico — Universidad de Alicante, curso 2025-26.

## Stack

- **Frontend:** Ionic 8 + Angular (NgModules), PWA
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Realtime) + Edge Functions (Deno)
- **API:** REST custom expuesta vía Edge Functions sobre Supabase
- **Mapas:** Leaflet
- **Notificaciones:** Web Push API (VAPID)

## Estructura del repositorio
redalimento/
├── app/          # Aplicación Ionic + Angular (PWA)
├── backend/      # Supabase: migraciones SQL, RLS y Edge Functions
└── docs/         # PRD, contrato de API y diseño Figma
## Cómo arrancar la app en local

```bash
cd app
npm install
ionic serve
```

## Documentación

- [PRD](docs/prd.md) — Requisitos del producto
- [Contrato de API](docs/api-contract.md) — Endpoints expuestos por el backend
- [Diseño](docs/figma/) — Capturas del diseño en Figma

## Equipo

8 miembros divididos en:

- **Backend (2):** Schema, RLS, Edge Functions
- **Core/Shared (1):** Auth, routing, layout, servicios compartidos, PWA
- **Rol Comercio (1):** Publicación de lotes, plantillas, historial
- **Rol Voluntario (2):** Mapa, reclamación, escaneo QR, gamificación
- **Rol ONG (1):** Recepción, generación QR, validación
- **Dashboard + Notificaciones (1):** Métricas de impacto, Web Push
---