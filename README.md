# ParkNow

ParkNow es una plataforma web para consultar, registrar y actualizar la disponibilidad de parqueaderos en el municipio de Ipiales.

## Stack inicial

- React + Vite con archivos `.jsx`, `.js` y `.css`.
- Supabase para autenticacion, base de datos, politicas RLS y consultas publicas.
- Google Maps opcional mediante `VITE_GOOGLE_MAPS_API_KEY`; si no hay clave, la app muestra un mapa visual local de respaldo.

## Instalacion

1. Instalar dependencias:

```bash
npm install
```

2. Crear el archivo `.env` tomando como base `.env.example`.

3. Ejecutar el proyecto:

```bash
npm run dev
```

4. Abrir la URL local que muestre Vite.

## Supabase

1. Crear un proyecto en Supabase.
2. Ejecutar el contenido de `database/schema.sql` en el SQL Editor.
3. Copiar `Project URL` y `anon public key` en `.env`.
4. Activar el proveedor Email en Authentication.

Supabase Auth almacena las contrasenas de forma segura. La tabla `profiles` guarda los datos publicos del administrador y su rol.

## Modulos del sistema

- M01 Autenticacion: registro, inicio de sesion, recuperacion y cierre de sesion.
- M02 Pagina principal: vista publica, busqueda, mapa y acceso a detalle.
- M03 Gestion de parqueaderos: registro, edicion, desactivacion y actualizacion de cupos.
- M04 Mapa y disponibilidad: indicadores por color, detalle y disponibilidad en tiempo real.

## Flujo recomendado en GitHub

- Rama principal protegida: `main`.
- Cada integrante trabaja en una rama propia con prefijo `feature/`.
- Usar Pull Requests para revisar cambios antes de unirlos.
- Mantener commits pequenos y descriptivos.

Distribucion sugerida para 5 integrantes:

- Integrante 1: M01 Autenticacion y validaciones.
- Integrante 2: M02 Pagina principal y busqueda.
- Integrante 3: M03 Gestion de parqueaderos.
- Integrante 4: M04 Mapa, disponibilidad y detalle.
- Integrante 5: Supabase, RLS, integracion y pruebas.
