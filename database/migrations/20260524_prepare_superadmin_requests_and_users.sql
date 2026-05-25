alter table public.profiles
add column if not exists email text;

create unique index if not exists profiles_email_unique_idx
on public.profiles(email)
where email is not null;

create index if not exists profiles_created_at_idx
on public.profiles(created_at desc);

create index if not exists parking_lots_approval_created_idx
on public.parking_lots(approval_status, created_at);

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
  )
  on conflict (id) do update
  set
    email = excluded.email,
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    username = excluded.username,
    phone = excluded.phone,
    role = excluded.role;

  return new;
end;
$$;
