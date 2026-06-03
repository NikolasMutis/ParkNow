-- ParkNow - Script para crear la base de datos en Supabase con nombres en espanol.
-- Uso recomendado: crear un proyecto nuevo en Supabase y ejecutar este archivo en SQL Editor.
-- Supabase ya crea la base y auth.users; este script crea tablas, relaciones, vistas,
-- funciones, triggers, politicas RLS y el bucket de imagenes del proyecto.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'rol_aplicacion') then
    create type public.rol_aplicacion as enum ('usuario', 'administrador', 'superadministrador');
  end if;

  if not exists (select 1 from pg_type where typname = 'estado_aprobacion') then
    create type public.estado_aprobacion as enum ('pendiente', 'aprobado', 'rechazado');
  end if;

  if not exists (select 1 from pg_type where typname = 'estado_puesto') then
    create type public.estado_puesto as enum ('disponible', 'ocupado');
  end if;
end;
$$;

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombres text not null,
  apellidos text not null,
  correo text not null unique,
  nombre_usuario text not null unique,
  telefono text,
  rol public.rol_aplicacion not null default 'administrador',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table if not exists public.parqueaderos (
  id uuid primary key default gen_random_uuid(),
  administrador_id uuid not null references public.perfiles(id) on delete cascade,
  nombre text not null,
  direccion text not null,
  zona text,
  telefono text not null,
  horario text not null default 'Horario pendiente',
  tarifas text not null default 'Tarifa pendiente',
  categoria_parqueadero text check (categoria_parqueadero is null or categoria_parqueadero in ('A', 'B', 'C')),
  tarifa_moto numeric(10, 2) check (tarifa_moto is null or tarifa_moto >= 0),
  tarifa_carro numeric(10, 2) check (tarifa_carro is null or tarifa_carro >= 0),
  tarifa_carro_hora_inicial numeric(10, 2) check (tarifa_carro_hora_inicial is null or tarifa_carro_hora_inicial >= 0),
  tarifa_carro_hora_adicional numeric(10, 2) check (tarifa_carro_hora_adicional is null or tarifa_carro_hora_adicional >= 0),
  tarifa_carro_24_horas numeric(10, 2) check (tarifa_carro_24_horas is null or tarifa_carro_24_horas >= 0),
  tarifa_moto_hora_inicial numeric(10, 2) check (tarifa_moto_hora_inicial is null or tarifa_moto_hora_inicial >= 0),
  tarifa_moto_hora_adicional numeric(10, 2) check (tarifa_moto_hora_adicional is null or tarifa_moto_hora_adicional >= 0),
  tarifa_moto_24_horas numeric(10, 2) check (tarifa_moto_24_horas is null or tarifa_moto_24_horas >= 0),
  hora_apertura time,
  hora_cierre time,
  latitud numeric(9, 6),
  longitud numeric(9, 6),
  capacidad_total integer not null default 1 check (capacidad_total > 0),
  espacios_disponibles integer not null default 0 check (espacios_disponibles >= 0),
  activo boolean not null default true,
  estado_aprobacion public.estado_aprobacion not null default 'pendiente',
  motivo_rechazo text,
  imagen_url text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint parqueaderos_disponibles_capacidad_check check (espacios_disponibles <= capacidad_total),
  constraint parqueaderos_coordenadas_par_check check (
    (latitud is null and longitud is null)
    or (latitud is not null and longitud is not null)
  )
);

create table if not exists public.puestos_parqueadero (
  id uuid primary key default gen_random_uuid(),
  parqueadero_id uuid not null references public.parqueaderos(id) on delete cascade,
  indice_posicion integer not null check (indice_posicion > 0),
  etiqueta text not null,
  estado public.estado_puesto not null default 'disponible',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint puestos_parqueadero_posicion_unique unique (parqueadero_id, indice_posicion),
  constraint puestos_parqueadero_etiqueta_unique unique (parqueadero_id, etiqueta)
);

create table if not exists public.historial_disponibilidad (
  id uuid primary key default gen_random_uuid(),
  parqueadero_id uuid not null references public.parqueaderos(id) on delete cascade,
  espacios_disponibles integer not null check (espacios_disponibles >= 0),
  espacios_ocupados integer not null default 0 check (espacios_ocupados >= 0),
  registrado_por uuid references public.perfiles(id) on delete set null,
  creado_en timestamptz not null default now()
);

create or replace function public.obtener_rol_actual()
returns public.rol_aplicacion
language sql
stable
security definer
set search_path = public
as $$
  select rol from public.perfiles where id = auth.uid();
$$;

create or replace function public.actualizar_fecha_modificacion()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

create or replace function public.crear_perfil_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (
    id,
    nombres,
    apellidos,
    correo,
    nombre_usuario,
    telefono,
    rol
  )
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'first_name', ''), 'Administrador'),
    coalesce(nullif(new.raw_user_meta_data ->> 'last_name', ''), 'ParkNow'),
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    coalesce((nullif(new.raw_user_meta_data ->> 'role', ''))::public.rol_aplicacion, 'administrador')
  )
  on conflict (id) do update set
    nombres = excluded.nombres,
    apellidos = excluded.apellidos,
    correo = excluded.correo,
    nombre_usuario = excluded.nombre_usuario,
    telefono = excluded.telefono,
    actualizado_en = now();

  return new;
end;
$$;

create or replace function public.generar_etiqueta_puesto(indice integer)
returns text
language sql
immutable
as $$
  select chr(65 + (((indice - 1) / 5)::integer)) || (((indice - 1) % 5) + 1)::text;
$$;

create or replace function public.sincronizar_puestos_por_capacidad()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  disponibles_deseados integer;
  cantidad_actual integer;
  disponibles_calculados integer;
begin
  if current_setting('app.sincronizando_parqueadero', true) = 'true' then
    return new;
  end if;

  perform set_config('app.sincronizando_parqueadero', 'true', true);

  disponibles_deseados := least(greatest(coalesce(new.espacios_disponibles, 0), 0), new.capacidad_total);

  select count(*)
    into cantidad_actual
  from public.puestos_parqueadero
  where parqueadero_id = new.id;

  if cantidad_actual < new.capacidad_total then
    insert into public.puestos_parqueadero (parqueadero_id, indice_posicion, etiqueta, estado)
    select
      new.id,
      indice,
      public.generar_etiqueta_puesto(indice),
      case
        when tg_op = 'INSERT' and indice <= disponibles_deseados then 'disponible'::public.estado_puesto
        when tg_op = 'INSERT' then 'ocupado'::public.estado_puesto
        else 'disponible'::public.estado_puesto
      end
    from generate_series(cantidad_actual + 1, new.capacidad_total) as indice
    on conflict (parqueadero_id, indice_posicion) do nothing;
  end if;

  if cantidad_actual > new.capacidad_total then
    delete from public.puestos_parqueadero
    where parqueadero_id = new.id
      and indice_posicion > new.capacidad_total;
  end if;

  if tg_op = 'UPDATE' and new.espacios_disponibles is distinct from old.espacios_disponibles then
    update public.puestos_parqueadero
    set estado = case
      when indice_posicion <= disponibles_deseados then 'disponible'::public.estado_puesto
      else 'ocupado'::public.estado_puesto
    end
    where parqueadero_id = new.id
      and estado is distinct from case
        when indice_posicion <= disponibles_deseados then 'disponible'::public.estado_puesto
        else 'ocupado'::public.estado_puesto
      end;
  end if;

  select count(*)
    into disponibles_calculados
  from public.puestos_parqueadero
  where parqueadero_id = new.id
    and estado = 'disponible';

  if disponibles_calculados <> new.espacios_disponibles then
    update public.parqueaderos
    set espacios_disponibles = disponibles_calculados
    where id = new.id;
  end if;

  perform set_config('app.sincronizando_parqueadero', 'false', true);
  return new;
end;
$$;

create or replace function public.actualizar_disponibilidad_parqueadero()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  id_parqueadero uuid;
  disponibles_calculados integer;
  total_calculado integer;
begin
  if current_setting('app.sincronizando_parqueadero', true) = 'true' then
    return coalesce(new, old);
  end if;

  id_parqueadero := coalesce(new.parqueadero_id, old.parqueadero_id);

  select
    count(*) filter (where estado = 'disponible'),
    count(*)
  into disponibles_calculados, total_calculado
  from public.puestos_parqueadero
  where parqueadero_id = id_parqueadero;

  perform set_config('app.sincronizando_parqueadero', 'true', true);

  update public.parqueaderos
  set
    espacios_disponibles = coalesce(disponibles_calculados, 0),
    capacidad_total = greatest(coalesce(total_calculado, 0), 1)
  where id = id_parqueadero;

  perform set_config('app.sincronizando_parqueadero', 'false', true);

  if tg_op = 'UPDATE' and new.estado is distinct from old.estado then
    insert into public.historial_disponibilidad (
      parqueadero_id,
      espacios_disponibles,
      espacios_ocupados,
      registrado_por
    )
    values (
      id_parqueadero,
      coalesce(disponibles_calculados, 0),
      greatest(coalesce(total_calculado, 0) - coalesce(disponibles_calculados, 0), 0),
      auth.uid()
    );
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists perfiles_actualizar_fecha on public.perfiles;
create trigger perfiles_actualizar_fecha
before update on public.perfiles
for each row execute function public.actualizar_fecha_modificacion();

drop trigger if exists parqueaderos_actualizar_fecha on public.parqueaderos;
create trigger parqueaderos_actualizar_fecha
before update on public.parqueaderos
for each row execute function public.actualizar_fecha_modificacion();

drop trigger if exists puestos_actualizar_fecha on public.puestos_parqueadero;
create trigger puestos_actualizar_fecha
before update on public.puestos_parqueadero
for each row execute function public.actualizar_fecha_modificacion();

drop trigger if exists crear_perfil_al_registrar_usuario on auth.users;
create trigger crear_perfil_al_registrar_usuario
after insert on auth.users
for each row execute function public.crear_perfil_usuario();

drop trigger if exists parqueaderos_sincronizar_puestos on public.parqueaderos;
create trigger parqueaderos_sincronizar_puestos
after insert or update of capacidad_total, espacios_disponibles on public.parqueaderos
for each row execute function public.sincronizar_puestos_por_capacidad();

drop trigger if exists puestos_actualizar_disponibilidad on public.puestos_parqueadero;
create trigger puestos_actualizar_disponibilidad
after insert or update of estado or delete on public.puestos_parqueadero
for each row execute function public.actualizar_disponibilidad_parqueadero();

create or replace view public.parqueaderos_publicos
with (security_invoker = true)
as
select
  id,
  nombre,
  direccion,
  zona,
  telefono,
  horario,
  tarifas,
  categoria_parqueadero,
  tarifa_moto,
  tarifa_carro,
  tarifa_carro_hora_inicial,
  tarifa_carro_hora_adicional,
  tarifa_carro_24_horas,
  tarifa_moto_hora_inicial,
  tarifa_moto_hora_adicional,
  tarifa_moto_24_horas,
  hora_apertura,
  hora_cierre,
  latitud,
  longitud,
  capacidad_total,
  espacios_disponibles,
  case
    when espacios_disponibles <= 0 then 'lleno'
    else 'disponible'
  end as estado_disponibilidad,
  imagen_url,
  actualizado_en
from public.parqueaderos
where activo = true
  and estado_aprobacion = 'aprobado';

create or replace view public.solicitudes_parqueaderos_admin
with (security_invoker = true)
as
select
  p.id,
  p.nombre,
  p.direccion,
  p.zona,
  p.telefono,
  p.horario,
  p.tarifas,
  p.categoria_parqueadero,
  p.tarifa_carro_hora_inicial,
  p.tarifa_carro_hora_adicional,
  p.tarifa_carro_24_horas,
  p.tarifa_moto_hora_inicial,
  p.tarifa_moto_hora_adicional,
  p.tarifa_moto_24_horas,
  p.hora_apertura,
  p.hora_cierre,
  p.capacidad_total,
  p.espacios_disponibles,
  p.estado_aprobacion,
  p.motivo_rechazo,
  p.imagen_url,
  p.creado_en,
  p.actualizado_en,
  pe.id as administrador_id,
  pe.nombres || ' ' || pe.apellidos as nombre_administrador,
  pe.telefono as telefono_administrador,
  pe.correo as correo_administrador
from public.parqueaderos p
join public.perfiles pe on pe.id = p.administrador_id;

create or replace view public.usuarios_registrados_admin
with (security_invoker = true)
as
select
  id,
  nombres,
  apellidos,
  nombre_usuario,
  telefono,
  rol,
  correo,
  creado_en
from public.perfiles;

alter table public.perfiles enable row level security;
alter table public.parqueaderos enable row level security;
alter table public.puestos_parqueadero enable row level security;
alter table public.historial_disponibilidad enable row level security;

drop policy if exists "Perfiles visibles por propietario o superadmin" on public.perfiles;
create policy "Perfiles visibles por propietario o superadmin"
on public.perfiles for select
using (auth.uid() = id or public.obtener_rol_actual() = 'superadministrador');

drop policy if exists "Perfiles editables por propietario o superadmin" on public.perfiles;
create policy "Perfiles editables por propietario o superadmin"
on public.perfiles for update
using (auth.uid() = id or public.obtener_rol_actual() = 'superadministrador')
with check (auth.uid() = id or public.obtener_rol_actual() = 'superadministrador');

drop policy if exists "Parqueaderos visibles publicos o por propietario" on public.parqueaderos;
create policy "Parqueaderos visibles publicos o por propietario"
on public.parqueaderos for select
using (
  (activo = true and estado_aprobacion = 'aprobado')
  or administrador_id = auth.uid()
  or public.obtener_rol_actual() = 'superadministrador'
);

drop policy if exists "Administradores crean parqueaderos propios" on public.parqueaderos;
create policy "Administradores crean parqueaderos propios"
on public.parqueaderos for insert
with check (
  administrador_id = auth.uid()
  and public.obtener_rol_actual() in ('administrador', 'superadministrador')
);

drop policy if exists "Administradores y superadmins actualizan parqueaderos" on public.parqueaderos;
create policy "Administradores y superadmins actualizan parqueaderos"
on public.parqueaderos for update
using (administrador_id = auth.uid() or public.obtener_rol_actual() = 'superadministrador')
with check (administrador_id = auth.uid() or public.obtener_rol_actual() = 'superadministrador');

drop policy if exists "Superadmins eliminan parqueaderos" on public.parqueaderos;
create policy "Superadmins eliminan parqueaderos"
on public.parqueaderos for delete
using (public.obtener_rol_actual() = 'superadministrador');

drop policy if exists "Puestos visibles publicos o por propietario" on public.puestos_parqueadero;
create policy "Puestos visibles publicos o por propietario"
on public.puestos_parqueadero for select
using (
  exists (
    select 1
    from public.parqueaderos p
    where p.id = puestos_parqueadero.parqueadero_id
      and (
        (p.activo = true and p.estado_aprobacion = 'aprobado')
        or p.administrador_id = auth.uid()
        or public.obtener_rol_actual() = 'superadministrador'
      )
  )
);

drop policy if exists "Administradores gestionan puestos propios" on public.puestos_parqueadero;
create policy "Administradores gestionan puestos propios"
on public.puestos_parqueadero for all
using (
  exists (
    select 1
    from public.parqueaderos p
    where p.id = puestos_parqueadero.parqueadero_id
      and (p.administrador_id = auth.uid() or public.obtener_rol_actual() = 'superadministrador')
  )
)
with check (
  exists (
    select 1
    from public.parqueaderos p
    where p.id = puestos_parqueadero.parqueadero_id
      and (p.administrador_id = auth.uid() or public.obtener_rol_actual() = 'superadministrador')
  )
);

drop policy if exists "Historial visible publico o por propietario" on public.historial_disponibilidad;
create policy "Historial visible publico o por propietario"
on public.historial_disponibilidad for select
using (
  exists (
    select 1
    from public.parqueaderos p
    where p.id = historial_disponibilidad.parqueadero_id
      and (
        (p.activo = true and p.estado_aprobacion = 'aprobado')
        or p.administrador_id = auth.uid()
        or public.obtener_rol_actual() = 'superadministrador'
      )
  )
);

drop policy if exists "Administradores crean historial propio" on public.historial_disponibilidad;
create policy "Administradores crean historial propio"
on public.historial_disponibilidad for insert
with check (
  exists (
    select 1
    from public.parqueaderos p
    where p.id = historial_disponibilidad.parqueadero_id
      and (p.administrador_id = auth.uid() or public.obtener_rol_actual() = 'superadministrador')
  )
);

create index if not exists perfiles_rol_idx on public.perfiles(rol);
create unique index if not exists perfiles_correo_unique_idx on public.perfiles(correo);
create index if not exists parqueaderos_administrador_idx on public.parqueaderos(administrador_id);
create index if not exists parqueaderos_estado_activo_idx on public.parqueaderos(estado_aprobacion, activo);
create index if not exists parqueaderos_ubicacion_idx on public.parqueaderos(latitud, longitud);
create index if not exists puestos_parqueadero_estado_idx on public.puestos_parqueadero(parqueadero_id, estado);
create index if not exists historial_parqueadero_fecha_idx on public.historial_disponibilidad(parqueadero_id, creado_en desc);

grant usage on schema public to anon, authenticated;
grant select on public.parqueaderos_publicos to anon, authenticated;
grant select on public.solicitudes_parqueaderos_admin to authenticated;
grant select on public.usuarios_registrados_admin to authenticated;

insert into storage.buckets (id, name, public)
values ('imagenes-parqueaderos', 'imagenes-parqueaderos', true)
on conflict (id) do nothing;

drop policy if exists "Lectura publica de imagenes de parqueaderos" on storage.objects;
create policy "Lectura publica de imagenes de parqueaderos"
on storage.objects for select
using (bucket_id = 'imagenes-parqueaderos');

drop policy if exists "Usuarios autenticados suben imagenes de parqueaderos" on storage.objects;
create policy "Usuarios autenticados suben imagenes de parqueaderos"
on storage.objects for insert
to authenticated
with check (bucket_id = 'imagenes-parqueaderos');

drop policy if exists "Usuarios autenticados actualizan imagenes de parqueaderos" on storage.objects;
create policy "Usuarios autenticados actualizan imagenes de parqueaderos"
on storage.objects for update
to authenticated
using (bucket_id = 'imagenes-parqueaderos')
with check (bucket_id = 'imagenes-parqueaderos');

drop policy if exists "Usuarios autenticados eliminan imagenes de parqueaderos" on storage.objects;
create policy "Usuarios autenticados eliminan imagenes de parqueaderos"
on storage.objects for delete
to authenticated
using (bucket_id = 'imagenes-parqueaderos');

-- Para crear un superadministrador:
-- 1. Registra el usuario desde Authentication en Supabase.
-- 2. Ejecuta este update cambiando el correo:
-- update public.perfiles
-- set rol = 'superadministrador'
-- where correo = 'admin@parknow.com';
