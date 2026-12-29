# ParkNow

Plataforma web **Full-Stack** para consultar, registrar y gestionar en tiempo real la disponibilidad de parqueaderos en el municipio de Ipiales, Colombia.

**Demo en vivo:** https://park-now-rho.vercel.app

---

## Problema que resuelve

En zonas comerciales y de alta circulación, los conductores pierden tiempo y combustible buscando parqueadero disponible. **ParkNow** centraliza la ubicación, tarifas, horarios y cupos en tiempo real en un mapa interactivo de acceso público, acompañado de paneles administrativos con control de acceso por roles.

---

## Funcionalidades principales

- **Consulta pública sin registro:** Mapa interactivo (Leaflet) con marcadores por estado de disponibilidad, búsqueda, filtros y vista detallada de cada parqueadero (horarios, tarifas para carros/motos por hora inicial, adicional y 24h, categoría y ubicación).
- **Gestión de parqueaderos (Administradores):** Registro y edición de parqueaderos, selección de coordenadas sobre el mapa, carga de imágenes en Supabase Storage y actualización en tiempo real de puestos libres/ocupados.
- **Panel de Superadministrador:** Administración y moderación global de parqueaderos y cuentas administrativas.
- **Autenticación y seguridad por roles:** Registro con validación de unicidad (correo/usuario), inicio de sesión, recuperación de contraseña y control de permisos mediante **Row Level Security (RLS)**.

---

## Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 18, Vite, Leaflet / React-Leaflet, Lucide React, CSS responsivo |
| **Backend & Base de Datos** | Supabase (PostgreSQL, PL/pgSQL, Auth, Storage, Row Level Security) |
| **Despliegue** | Vercel |

---

## Arquitectura de base de datos (PostgreSQL / PL/pgSQL)

El esquema relacional y la lógica de negocio del lado de datos están versionados en [`database/`](./database):

- **Tablas principales:** `perfiles`, `parqueaderos`, `puestos_parqueadero` e `historial_disponibilidad`.
- **Funciones y triggers PL/pgSQL:** creación automática de perfil al registrar usuarios, generación y sincronización automática de puestos según capacidad, recálculo en tiempo real de disponibilidad y auditoría de fechas de modificación.
- **Seguridad (RLS):** 14 políticas granulares que separan lectura pública, gestión por propietario (`administrador`), control total (`superadministrador`) y acceso al bucket de imágenes.
- **Migraciones incrementales:**
  - [`20260526_harden_admin_registration_validation.sql`](./database/migrations/20260526_harden_admin_registration_validation.sql): validaciones backend de registro y bloqueo de usuarios reservados.
  - [`20260603_add_detailed_rates_and_category.sql`](./database/migrations/20260603_add_detailed_rates_and_category.sql): categorías de parqueadero, tarifas detalladas y vista pública `parqueaderos_publicos` con `security_invoker = true`.

---

## Estructura del proyecto

```text
ParkNow/
├── database/
│   ├── supabase_crear_base_datos_es.sql   # Esquema base, funciones, triggers y RLS
│   └── migrations/                        # Migraciones SQL incrementales
├── docs/
│   └── analisis-requisitos.md             # Análisis de requisitos y módulos
├── src/
│   ├── components/                        # Mapa, paneles de admin/auth, selector de ubicación
│   ├── lib/supabaseClient.js              # Cliente Supabase con validación de entorno
│   ├── services/parkingService.js         # Capa de acceso a datos y autenticación
│   └── utils/                             # Validaciones de registro y lógica de disponibilidad
└── package.json
```

---

## Ejecución local

### Requisitos previos
- Node.js 18+
- Cuenta y proyecto en [Supabase](https://supabase.com)

### Pasos

1. Clonar el repositorio e instalar dependencias:
   ```bash
   git clone https://github.com/NikolasMutis/ParkNow.git
   cd ParkNow
   npm install
   ```

2. Configurar variables de entorno:
   ```bash
   cp .env.example .env
   ```
   Completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con las credenciales de tu proyecto en Supabase.

3. Inicializar la base de datos en el **SQL Editor** de Supabase ejecutando en orden:
   - `database/supabase_crear_base_datos_es.sql`
   - `database/migrations/20260526_harden_admin_registration_validation.sql`
   - `database/migrations/20260603_add_detailed_rates_and_category.sql`

4. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```

---

## Equipo y contribuciones

Proyecto desarrollado de forma colaborativa en equipo:

- **[@NikolasMutis](https://github.com/NikolasMutis)** — Backend y Supabase (esquema PostgreSQL, funciones/triggers PL/pgSQL, políticas RLS, autenticación, storage y migraciones), configuración de GitHub, corrección de errores y pruebas funcionales de verificación del sitio.
- **[@Damarys-ToT](https://github.com/Damarys-ToT)** — Desarrollo Frontend.
- **[@munozgomezrosamaria](https://github.com/munozgomezrosamaria)** — Desarrollo Frontend.
- **[@erikapinchao123-create](https://github.com/erikapinchao123-create)** — Desarrollo Frontend.
- **[@Jonathan249-max](https://github.com/Jonathan249-max)** — Colaborador / Desarrollo Frontend.

---

## Documentación adicional

- [Análisis de requisitos y alcance](./docs/analisis-requisitos.md)
