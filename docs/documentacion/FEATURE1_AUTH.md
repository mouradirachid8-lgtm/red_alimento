# Feature 1 — Autenticación y Roles

**Responsable:** Darío
**Estado:** Completada
**Rama:** `feat/auth`

---

## 1. Objetivo

Esta feature cubre todo el ciclo de identidad del usuario en RedAlimento: registro con rol, inicio y cierre de sesión, recuperación de contraseña y protección de rutas. Es la pieza más crítica del proyecto porque el resto de features dependen de ella (necesitan saber quién es el usuario y cuál es su rol para mostrar/ocultar funcionalidad).

## 2. Requisitos del PRD cubiertos

| ID | Requisito | Cubierto |
|---|---|---|
| FR1 | Registro con roles diferenciados y validación de email | ✅ |
| FR2 | Perfiles con datos básicos (nombre, ubicación) | ✅ (parcial — horarios quedan para futuras features) |

## 3. Decisiones técnicas

### 3.1. Backend como BaaS sobre Supabase

Optamos por usar **Supabase Auth** en lugar de implementar un módulo de autenticación propio:

- Email/password, gestión de sesiones, refresco automático de JWT y verificación de email vienen ya implementados y testeados.
- Reduce drásticamente la superficie de código que el equipo tiene que mantener.
- El enunciado pide "consensuar la interfaz API y decidir cómo se implementa", no que la implementemos a mano. Usar un BaaS es una decisión técnica válida y defendible.

### 3.2. Modelo de datos: `profiles` extiende `auth.users`

Supabase crea automáticamente la tabla `auth.users` (sólo lectura para nosotros) con los campos básicos de identidad (id UUID, email, password hasheado, etc.). Como RedAlimento necesita rol, nombre y ubicación, creamos una tabla `public.profiles` que extiende `auth.users` por UUID:

```
auth.users (Supabase)
   ├─ id (uuid)
   ├─ email
   └─ ...
        │
        └─ FK ──> public.profiles (nuestra)
                     ├─ id (uuid, PK, FK a auth.users)
                     ├─ email
                     ├─ name
                     ├─ role
                     ├─ location
                     └─ created_at
```

El borrado en cascada (`on delete cascade`) garantiza que si un usuario se elimina de `auth.users`, su profile también desaparece.

### 3.3. Trigger automático en lugar de doble llamada desde el cliente

Para llenar `profiles` al hacer signup teníamos dos opciones:

- **Opción A (cliente):** Llamar a `auth.signUp()` y luego un segundo `insert` en `profiles` desde el cliente.
- **Opción B (trigger):** Postgres detecta el `INSERT` en `auth.users` y crea automáticamente la fila en `profiles` en la misma transacción.

Elegimos **opción B** porque:
- Si el segundo paso falla en opción A, queda un usuario "huérfano" en `auth.users` sin profile.
- El trigger se ejecuta dentro de la misma transacción, así que es atómico.
- El cliente envía los datos extra (nombre, rol, ubicación) en `raw_user_meta_data` durante el signup; el trigger los lee de ahí.

### 3.4. Row Level Security (RLS) en `profiles`

| Operación | Quién puede | Por qué |
|---|---|---|
| `SELECT` | Cualquier autenticado | Para mostrar nombres de donantes/ONGs en otras features |
| `INSERT` | Nadie desde el cliente | Lo hace el trigger con `security definer` |
| `UPDATE` | Solo el propio usuario, su fila | Que nadie modifique el perfil de otro |
| `DELETE` | Nadie desde el cliente | Si alguien quiere darse de baja, se borra de `auth.users` y el cascade arrastra el profile |

### 3.5. Functional guards en lugar de class-based

Angular 16+ recomienda los guards como funciones (`CanActivateFn`) en vez de clases. Es más limpio, menos boilerplate y permite `inject()`. Implementamos dos:

- `authGuard` — protege rutas internas (`/tabs/*`). Si no hay sesión, redirige a `/auth/login`.
- `guestGuard` — protege rutas de auth (`/auth/*`). Si ya hay sesión, redirige a `/tabs/biome` (evita que un usuario logueado vea la pantalla de login).

Ambos guards son **async** y esperan a `waitUntilReady()` antes de decidir. Esto resuelve la race condition de que un guard se ejecute antes de que `AuthService` haya consultado la sesión inicial de `localStorage`.

### 3.6. Estado de sesión observable

`AuthService` expone tres observables:

- `session$` — sesión actual de Supabase (o `null`).
- `isAuthenticated$` — booleano derivado de `session$`, cómodo para `*ngIf` en templates.
- `ready$` — `true` cuando el servicio ha terminado de comprobar la sesión inicial. Lo usan los guards y el splash.

Esto permite que las pantallas reaccionen automáticamente a login/logout sin pasar mensajes manualmente.

## 4. Estructura de archivos

```
app/src/app/
├── auth/
│   ├── login/
│   │   ├── login.page.ts          # Lógica del login
│   │   ├── login.page.html        # Hero verde + form + enlaces
│   │   ├── login.page.scss
│   │   ├── login.module.ts
│   │   └── login-routing.module.ts
│   ├── register/
│   │   └── ... (estructura idéntica)
│   └── recover/
│       └── ... (estructura idéntica)
│
├── core/
│   ├── services/
│   │   ├── supabase.ts            # Cliente compartido del SDK
│   │   └── auth.ts                # Lógica de signup/login/logout/recovery
│   └── guards/
│       └── auth-guard.ts          # authGuard + guestGuard
│
└── models/
    ├── role.model.ts              # Tipo Role + labels en español/inglés
    ├── user.model.ts              # UserProfile, SignupPayload, LoginPayload
    └── index.ts                   # Barrel

backend/supabase/migrations/
├── 001_create_profiles.sql
├── 002_profiles_trigger.sql
└── 003_profiles_rls.sql
```

## 5. API del `AuthService`

| Método | Devuelve | Para qué |
|---|---|---|
| `signup(payload)` | `Observable<User \| null>` | Registra un usuario nuevo. El trigger se encarga de crear su profile. |
| `login(payload)` | `Observable<Session>` | Login con email + contraseña. |
| `logout()` | `Observable<void>` | Cierra sesión. |
| `sendPasswordRecovery(email)` | `Observable<void>` | Envía email con enlace de recuperación. |
| `getCurrentProfile()` | `Observable<UserProfile \| null>` | Devuelve el profile (con rol, name, location) del usuario actual. |
| `isAuthenticatedSync()` | `boolean` | Comprobación síncrona del estado. |
| `waitUntilReady()` | `Promise<boolean>` | Para uso desde guards: espera a que la sesión inicial esté lista. |

### Observables expuestos

- `session$: Observable<Session | null>`
- `isAuthenticated$: Observable<boolean>`
- `ready$: Observable<boolean>`

## 6. Modelos compartidos

Las interfaces y tipos que cualquier otra feature puede consumir:

```typescript
import { Role, UserProfile, SignupPayload, LoginPayload } from 'src/app/models';
```

- **`Role`** — `'donor' | 'pollinator' | 'receptor'`.
- **`UserProfile`** — schema 1:1 con la tabla `profiles`.
- **`SignupPayload`** — payload del registro.
- **`LoginPayload`** — payload del login.

Las features siguientes pueden importar `UserProfile` y `Role` directamente sin reinventarlos.

## 7. Flujos principales

### 7.1. Signup (Join the Symbiosis)

1. Usuario rellena formulario en `/auth/register` (rol, nombre, ubicación, email, password).
2. `AuthService.signup()` llama a `supabase.auth.signUp()` con los campos extra en `options.data`.
3. Supabase crea entrada en `auth.users` con `raw_user_meta_data: { name, role, location }`.
4. Trigger `handle_new_user` se dispara y crea la fila en `public.profiles`.
5. Supabase devuelve sesión activa.
6. La app redirige a `/tabs/biome`.

### 7.2. Login

1. Usuario rellena `/auth/login` (email, password).
2. `AuthService.login()` llama a `supabase.auth.signInWithPassword()`.
3. Supabase devuelve sesión, que se persiste en `localStorage` automáticamente.
4. `_session$` emite la nueva sesión, los guards la detectan.
5. La app redirige a `/tabs/biome`.

### 7.3. Logout

1. Usuario pulsa "Cerrar sesión" en la tab Impact.
2. Diálogo de confirmación (`AlertController`).
3. `AuthService.logout()` llama a `supabase.auth.signOut()`.
4. Supabase limpia el `localStorage` y emite evento `SIGNED_OUT`.
5. `_session$` emite `null`.
6. La app redirige a `/auth/login`.

### 7.4. Recuperación de contraseña

1. Usuario clica "Restore link" en login → `/auth/recover`.
2. Introduce su email.
3. `AuthService.sendPasswordRecovery()` llama a `supabase.auth.resetPasswordForEmail()` con `redirectTo` apuntando a `/auth/reset` (pantalla por implementar en próxima iteración).
4. Supabase envía email con enlace.
5. La app muestra mensaje de éxito.

### 7.5. Persistencia entre recargas

1. Al cargar la app, `AppComponent` muestra el splash mientras `ready$` es `false`.
2. `AuthService.initSessionTracking()` consulta `supabase.auth.getSession()` (lee de `localStorage`).
3. Si hay sesión válida, `_session$` la emite. Si no, sigue siendo `null`.
4. `_ready$` emite `true`, el splash desaparece y se monta `<ion-router-outlet>`.
5. Los guards (que estaban esperando con `waitUntilReady`) deciden basándose en el estado real.

## 8. Pendiente / futuras mejoras

- **Pantalla `/auth/reset`** para completar el flujo de recuperación (el usuario clica el enlace del email y aterriza ahí para escribir la nueva contraseña). De momento, Supabase mostrará su template por defecto.
- **Validación visual de errores de campo** (ej. resaltar inputs inválidos con borde rojo). Ahora solo se muestra el error global del backend.
- **OAuth providers** (Google, Apple) — el SDK lo soporta, pero queda fuera del MVP.
- **Verificación de email obligatoria en producción.** Durante desarrollo está desactivado para no depender del email.

## 9. Cómo testarlo

1. Pull de la rama `feat/auth` y `npm install` en `app/`.
2. Crear `app/src/environments/environment.ts` desde `environment.example.ts` con las credenciales compartidas del proyecto Supabase.
3. `ionic serve`.
4. Casos a probar:
   - Registro con cada uno de los 3 roles.
   - Login con un usuario existente.
   - Verificación de que el profile se ha creado correctamente en `Table Editor → profiles`.
   - Logout y vuelta a login.
   - Acceso directo a `/tabs/biome` sin sesión → redirige a login.
   - Acceso directo a `/auth/login` con sesión activa → redirige a tabs.
   - Envío de email de recuperación (sujeto a rate limits de Supabase).

## 10. Migraciones SQL

Las 3 migraciones aplicadas en este orden están en `backend/supabase/migrations/`:

1. `001_create_profiles.sql` — Crea la tabla.
2. `002_profiles_trigger.sql` — Crea el trigger `handle_new_user`.
3. `003_profiles_rls.sql` — Activa RLS y crea las políticas.

Si en algún momento hay que reproducir la BD desde cero, basta con ejecutarlas en orden en el SQL Editor de Supabase.