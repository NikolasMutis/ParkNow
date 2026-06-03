alter table public.parqueaderos
  add column if not exists categoria_parqueadero text check (categoria_parqueadero is null or categoria_parqueadero in ('A', 'B', 'C')),
  add column if not exists tarifa_carro_hora_inicial numeric(10, 2) check (tarifa_carro_hora_inicial is null or tarifa_carro_hora_inicial >= 0),
  add column if not exists tarifa_carro_hora_adicional numeric(10, 2) check (tarifa_carro_hora_adicional is null or tarifa_carro_hora_adicional >= 0),
  add column if not exists tarifa_carro_24_horas numeric(10, 2) check (tarifa_carro_24_horas is null or tarifa_carro_24_horas >= 0),
  add column if not exists tarifa_moto_hora_inicial numeric(10, 2) check (tarifa_moto_hora_inicial is null or tarifa_moto_hora_inicial >= 0),
  add column if not exists tarifa_moto_hora_adicional numeric(10, 2) check (tarifa_moto_hora_adicional is null or tarifa_moto_hora_adicional >= 0),
  add column if not exists tarifa_moto_24_horas numeric(10, 2) check (tarifa_moto_24_horas is null or tarifa_moto_24_horas >= 0);

update public.parqueaderos
set
  tarifa_carro_hora_inicial = coalesce(tarifa_carro_hora_inicial, tarifa_carro),
  tarifa_moto_hora_inicial = coalesce(tarifa_moto_hora_inicial, tarifa_moto)
where tarifa_carro is not null
   or tarifa_moto is not null;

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
  tarifa_moto,
  tarifa_carro,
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
  actualizado_en,
  categoria_parqueadero,
  tarifa_carro_hora_inicial,
  tarifa_carro_hora_adicional,
  tarifa_carro_24_horas,
  tarifa_moto_hora_inicial,
  tarifa_moto_hora_adicional,
  tarifa_moto_24_horas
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
  pe.correo as correo_administrador,
  p.categoria_parqueadero,
  p.tarifa_carro_hora_inicial,
  p.tarifa_carro_hora_adicional,
  p.tarifa_carro_24_horas,
  p.tarifa_moto_hora_inicial,
  p.tarifa_moto_hora_adicional,
  p.tarifa_moto_24_horas,
  p.hora_apertura,
  p.hora_cierre
from public.parqueaderos p
join public.perfiles pe on pe.id = p.administrador_id;

grant select on public.parqueaderos_publicos to anon, authenticated;
grant select on public.solicitudes_parqueaderos_admin to authenticated;

notify pgrst, 'reload schema';
