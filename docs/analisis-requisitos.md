# Analisis del documento ParkNow

## Problema

En Ipiales los conductores tienen dificultad para encontrar parqueaderos disponibles en zonas comerciales y de alta circulacion. La falta de informacion en tiempo real aumenta congestion, tiempos de busqueda, consumo de combustible y estres.

## Objetivo general

Desarrollar una plataforma web llamada ParkNow para visualizar y registrar disponibilidad de parqueaderos en tiempo real en el municipio de Ipiales.

## Objetivos especificos

- Levantar requisitos funcionales y no funcionales.
- Disenar interfaces web intuitivas y accesibles.
- Desarrollar visualizacion de parqueaderos, ocupacion, registro colaborativo e historial.
- Lanzar la plataforma para usuarios del municipio de Ipiales.

## Modulos

- M01 Autenticacion: registro de administradores, inicio de sesion, recuperacion de contrasena y cierre seguro.
- M02 Pagina principal: mapa publico, busqueda, informacion de parqueaderos y accesos principales.
- M03 Gestion de parqueaderos: registro, edicion, desactivacion, tarifas, horarios y actualizacion de cupos.
- M04 Disponibilidad: indicadores por color y detalle visual de puestos libres u ocupados al seleccionar un parqueadero.

## Actores y roles

- Usuario publico: consulta mapa, disponibilidad, busqueda y detalles sin iniciar sesion.
- Administrador: registra y gestiona parqueaderos, tarifas, horarios y disponibilidad.
- Sistema ParkNow: almacena informacion, actualiza disponibilidad y gestiona autenticacion.

## Prioridades iniciales

- Consulta publica sin registro.
- Actualizacion de disponibilidad en menos de 5 segundos.
- Seguridad por rol.
- Contrasenas seguras mediante Supabase Auth.
- Diseno responsivo para computador, tablet y celular.
