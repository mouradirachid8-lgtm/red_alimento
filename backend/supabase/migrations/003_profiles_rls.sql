
-- =====================================================================
-- Políticas Row Level Security para la tabla profiles.
--
-- - SELECT: cualquier usuario autenticado puede leer cualquier profile
--   (necesario para mostrar nombres de donantes/ONGs en la app).
-- - UPDATE: solo el propio usuario puede modificar su propio profile.
-- - INSERT/DELETE: bloqueados desde el cliente (el INSERT lo hace el
--   trigger handle_new_user con security definer).
-- =====================================================================

alter table public.profiles enable row level security;

create policy "Authenticated users can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (true);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);