-- Crea la tabla de lotes publicados por usuarios donantes.
create table if not exists public.lots (
  id uuid primary key default gen_random_uuid(),

  donor_id uuid not null references public.profiles(id) on delete cascade,

  name text not null,
  description text,

  weight_kg numeric(8,2) not null check (weight_kg > 0),

  category text not null,

  urgency text not null default 'medium'
    check (urgency in ('low', 'medium', 'high')),

  expires_at timestamp with time zone not null,

  address text not null,

  status text not null default 'available'
    check (status in ('available', 'claimed', 'delivered', 'cancelled')),

  created_at timestamp with time zone default now() not null
);

-- Activa RLS para proteger los lotes por usuario.
alter table public.lots enable row level security;

-- Acelera búsquedas por donante.
create index if not exists lots_donor_id_idx on public.lots(donor_id);

-- Acelera búsquedas por estado.
create index if not exists lots_status_idx on public.lots(status);

-- Acelera búsquedas por categoría.
create index if not exists lots_category_idx on public.lots(category);

-- Acelera búsquedas por caducidad.
create index if not exists lots_expires_at_idx on public.lots(expires_at);

-- Permite leer lotes disponibles o lotes propios.
create policy "Authenticated users can view available lots"
on public.lots
for select
to authenticated
using (
  status = 'available'
  or donor_id = auth.uid()
);

-- Permite crear lotes solo al usuario logueado con rol donor.
create policy "Donors can create their own lots"
on public.lots
for insert
to authenticated
with check (
  donor_id = auth.uid()
  and exists (
    select 1
    from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'donor'
  )
);