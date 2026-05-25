create extension if not exists pgcrypto;

create type public.app_role as enum ('usuario', 'administrador', 'superadministrador');
create type public.approval_status as enum ('pendiente', 'aprobado', 'rechazado');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  first_name text not null,
  last_name text not null,
  username text not null unique,
  phone text,
  role public.app_role not null default 'administrador',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.parking_lots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  address text not null,
  zone text,
  phone text not null,
  schedule text not null,
  rates text not null,
  total_spaces integer not null check (total_spaces > 0),
  available_spaces integer not null check (available_spaces >= 0),
  is_active boolean not null default true,
  approval_status public.approval_status not null default 'pendiente',
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint parking_lots_available_capacity_check check (available_spaces <= total_spaces)
);

create table public.availability_history (
  id uuid primary key default gen_random_uuid(),
  parking_lot_id uuid not null references public.parking_lots(id) on delete cascade,
  available_spaces integer not null check (available_spaces >= 0),
  registered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace view public.parking_lots_public as
select
  id,
  name,
  address,
  zone,
  phone,
  schedule,
  rates,
  total_spaces,
  available_spaces,
  image_url,
  updated_at
from public.parking_lots
where is_active = true
  and approval_status = 'aprobado';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger parking_lots_set_updated_at
before update on public.parking_lots
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, username, phone, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', 'Administrador'),
    coalesce(new.raw_user_meta_data ->> 'last_name', 'ParkNow'),
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'phone',
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'administrador')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.current_profile_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

alter table public.profiles enable row level security;
alter table public.parking_lots enable row level security;
alter table public.availability_history enable row level security;

create policy "Public profiles are hidden"
on public.profiles for select
using (auth.uid() = id or public.current_profile_role() = 'superadministrador');

create policy "Users can update own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "Anyone can read approved active parking lots"
on public.parking_lots for select
using (is_active = true and approval_status = 'aprobado');

create policy "Owners can read their parking lots"
on public.parking_lots for select
using (auth.uid() = owner_id or public.current_profile_role() = 'superadministrador');

create policy "Owners can create parking lots"
on public.parking_lots for insert
with check (auth.uid() = owner_id);

create policy "Owners can update their parking lots"
on public.parking_lots for update
using (auth.uid() = owner_id or public.current_profile_role() = 'superadministrador')
with check (auth.uid() = owner_id or public.current_profile_role() = 'superadministrador');

create policy "Superadmins can delete parking lots"
on public.parking_lots for delete
using (public.current_profile_role() = 'superadministrador');

create policy "Anyone can read availability history"
on public.availability_history for select
using (
  exists (
    select 1
    from public.parking_lots p
    where p.id = availability_history.parking_lot_id
      and p.is_active = true
      and p.approval_status = 'aprobado'
  )
);

create policy "Owners can create availability history"
on public.availability_history for insert
with check (
  exists (
    select 1
    from public.parking_lots p
    where p.id = availability_history.parking_lot_id
      and (p.owner_id = auth.uid() or public.current_profile_role() = 'superadministrador')
  )
);

create index parking_lots_owner_id_idx on public.parking_lots(owner_id);
create index parking_lots_approval_active_idx on public.parking_lots(approval_status, is_active);
create index parking_lots_approval_created_idx on public.parking_lots(approval_status, created_at);
create index profiles_created_at_idx on public.profiles(created_at desc);
create index availability_history_parking_lot_created_idx on public.availability_history(parking_lot_id, created_at desc);
