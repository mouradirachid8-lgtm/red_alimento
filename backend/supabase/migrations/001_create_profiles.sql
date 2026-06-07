-- =====================================================================
-- Migration: 001_create_profiles

-- =====================================================================
-- Crea la tabla `profiles` que extiende `auth.users` con los datos
-- propios de RedAlimento (rol, nombre, ubicación).
--
-- La unión con auth.users se hace por UUID y on delete cascade,
-- así si se borra un usuario de auth, se borra su perfil.
-- =====================================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  role text not null check (role in ('donor', 'pollinator', 'receptor')),
  location text not null,
  created_at timestamp with time zone default now() not null
);

-- Índice para búsquedas por rol (útil para feature 4: reclamar para receptor)
create index profiles_role_idx on public.profiles(role);

-- Comentario descriptivo
comment on table public.profiles is 'Perfiles de usuario de RedAlimento. Extiende auth.users con rol y datos del barrio.';