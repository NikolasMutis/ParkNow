-- Validaciones backend para Registro de Administrador.
-- Ejecutar en Supabase SQL Editor despues del script base.

create extension if not exists pgcrypto;

create or replace function public.normalizar_texto_registro(valor text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(btrim(coalesce(valor, '')), '\s+', ' ', 'g'), '');
$$;

create or replace function public.validar_datos_registro_admin(
  nombres_valor text,
  apellidos_valor text,
  correo_valor text,
  usuario_valor text,
  telefono_valor text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  usuarios_reservados text[] := array[
    'admin', 'administrator', 'administrador', 'root', 'system', 'soporte',
    'support', 'superadmin', 'parknow', 'park_now', 'moderador', 'null',
    'undefined', 'test'
  ];
  dominios_temporales text[] := array[
    '10minutemail.com', '20minutemail.com', 'anonaddy.com', 'dispostable.com',
    'emailondeck.com', 'fakeinbox.com', 'getnada.com', 'guerrillamail.com',
    'maildrop.cc', 'mailinator.com', 'mintemail.com', 'moakt.com',
    'sharklasers.com', 'temp-mail.org', 'tempmail.com', 'throwawaymail.com',
    'trashmail.com', 'yopmail.com'
  ];
  nombres_normalizados text := public.normalizar_texto_registro(nombres_valor);
  apellidos_normalizados text := public.normalizar_texto_registro(apellidos_valor);
  correo_normalizado text := lower(btrim(coalesce(correo_valor, '')));
  usuario_normalizado text := lower(btrim(coalesce(usuario_valor, '')));
  telefono_normalizado text := regexp_replace(coalesce(telefono_valor, ''), '\D', '', 'g');
  dominio text := split_part(correo_normalizado, '@', 2);
begin
  if nombres_normalizados is null or char_length(nombres_normalizados) < 3 or char_length(nombres_normalizados) > 50 then
    raise exception 'El nombre debe tener entre 3 y 50 caracteres.';
  end if;

  if apellidos_normalizados is null or char_length(apellidos_normalizados) < 3 or char_length(apellidos_normalizados) > 60 then
    raise exception 'Los apellidos deben tener entre 3 y 60 caracteres.';
  end if;

  if nombres_normalizados !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$' or apellidos_normalizados !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$' then
    raise exception 'Nombre y apellidos solo pueden contener letras y espacios.';
  end if;

  if correo_normalizado !~ '^[a-z0-9.!#$%&''''*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$' then
    raise exception 'Ingresa un correo electronico valido.';
  end if;

  if char_length(correo_normalizado) > 100 or dominio = any(dominios_temporales) then
    raise exception 'El correo no es valido para registro.';
  end if;

  if telefono_normalizado !~ '^3[0-9]{9}$' then
    raise exception 'El telefono debe ser un movil colombiano de 10 digitos.';
  end if;

  if usuario_normalizado !~ '^[a-z0-9_]{5,30}$' then
    raise exception 'El usuario debe tener entre 5 y 30 caracteres y usar solo letras, numeros y guion bajo.';
  end if;

  if usuario_normalizado = any(usuarios_reservados) then
    raise exception 'Nombre de usuario no disponible.';
  end if;
end;
$$;

create or replace function public.validar_perfil_administrador()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.nombres := public.normalizar_texto_registro(new.nombres);
  new.apellidos := public.normalizar_texto_registro(new.apellidos);
  new.correo := lower(btrim(coalesce(new.correo, '')));
  new.nombre_usuario := lower(btrim(coalesce(new.nombre_usuario, '')));
  new.telefono := regexp_replace(coalesce(new.telefono, ''), '\D', '', 'g');

  perform public.validar_datos_registro_admin(
    new.nombres,
    new.apellidos,
    new.correo,
    new.nombre_usuario,
    new.telefono
  );
  return new;
end;
$$;

drop trigger if exists validar_perfil_administrador_trigger on public.perfiles;
create trigger validar_perfil_administrador_trigger
before insert or update on public.perfiles
for each row execute function public.validar_perfil_administrador();

create or replace function public.validar_metadata_registro_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'role', 'administrador') <> 'administrador' then
    return new;
  end if;

  perform public.validar_datos_registro_admin(
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.email,
    new.raw_user_meta_data ->> 'username',
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

drop trigger if exists validar_metadata_registro_admin_trigger on auth.users;
create trigger validar_metadata_registro_admin_trigger
before insert on auth.users
for each row execute function public.validar_metadata_registro_admin();

create or replace function public.verificar_disponibilidad_registro_admin(
  correo_consulta text,
  usuario_consulta text
)
returns table(correo_disponible boolean, usuario_disponible boolean)
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1 from public.perfiles
      where correo = lower(btrim(coalesce(correo_consulta, '')))
    ) as correo_disponible,
    not exists (
      select 1 from public.perfiles
      where nombre_usuario = lower(btrim(coalesce(usuario_consulta, '')))
    ) as usuario_disponible;
$$;

grant execute on function public.verificar_disponibilidad_registro_admin(text, text) to anon, authenticated;
