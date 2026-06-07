
-- =====================================================================
-- Trigger que crea automáticamente una fila en public.profiles
-- cada vez que se registra un usuario en auth.users.
--
-- Los datos extra (name, role, location) se leen del campo
-- raw_user_meta_data que enviamos desde el cliente al hacer signup.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, role, location)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'pollinator'),
    coalesce(new.raw_user_meta_data->>'location', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();