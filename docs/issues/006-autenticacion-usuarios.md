---
title: Autenticación y autorización de usuarios del salón
status: to-do
labels: [to-do]
area: api
github_issue: 6
github_url: "https://github.com/kenshimota/api-pedimany/issues/6"
---

## Contexto

El API manejará datos personales de clientas, citas y cobros. Se necesita identificar tanto al personal del salón como a las clientas que usan su propio usuario para solicitar citas, y controlar qué acciones puede realizar cada rol.

El negocio tiene varias tiendas: cada manicurista trabaja en una tienda, una tienda puede tener varias manicuristas y un usuario `client` puede ser cliente de varias tiendas. Por eso la relación cliente-usuario no se modela con `users.client_id`: se usa la tabla de vínculos `user_clients`, que permite asociar un usuario a varias fichas `clients` de tiendas distintas. Un usuario `client` solo puede solicitar y consultar sus propias citas; la aprobación corresponde a la manicurista asignada.

## Cambios propuestos en el API

- Registro/login de usuarios bajo `/api/v1/auth`: las clientas pueden registrarse y vincularse a una o varias fichas `clients` de distintas tiendas; el personal del salón se crea desde administración.
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout` (o refresh según estrategia acordada), `GET /api/v1/auth/me`, listado de fichas/vínculos del usuario cliente y registro de clienta si se habilita auto-registro.
- Middleware de autenticación y autorización por rol (`client`, `manicurist`, `admin`) y alcance por tienda en rutas protegidas.
- CRUD administrativo de usuarios bajo `/api/v1/users` con permiso `admin`, incluyendo asignación de tienda a manicuristas y gestión de vínculos `user_clients`.
- Validar que cada usuario con rol `manicurist` tenga exactamente una tienda (`users.store_id` obligatorio) y pueda ser asignado como `appointments.manicurist_id` solo en esa tienda.
- Validar que un usuario `client` no requiera `users.store_id` y que sus tiendas se deriven de sus vínculos `user_clients` -> `clients.store_id`.

## Tablas

### `user_roles` (tabla de roles, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas propuestas: `admin`, `manicurist`, `client`.

### `users`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `role_id` | integer | NOT NULL, FK `user_roles.id` |
| `store_id` | integer | NULL, FK `stores.id` (obligatorio y único por usuario si el rol es `manicurist`; NULL para `client`) |
| `full_name` | varchar(150) | NOT NULL |
| `email` | varchar(150) | NOT NULL, UNIQUE |
| `password_hash` | varchar(255) | NOT NULL |
| `active` | boolean | NOT NULL, DEFAULT true |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

### `user_clients` (vínculo usuario cliente <-> ficha de clienta)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `user_id` | integer | NOT NULL, FK `users.id` |
| `client_id` | integer | NOT NULL, FK `clients.id` |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Restricciones propuestas: `UNIQUE (user_id, client_id)` e índice por `client_id`. Validar en aplicación que un mismo usuario no tenga dos fichas vinculadas de la misma tienda (la tienda se obtiene de `clients.store_id`). Un usuario `client` puede tener varias filas en `user_clients` apuntando a fichas de tiendas distintas.

Relaciones: `users.store_id` referencia `stores.id` (una tienda tiene muchas manicuristas y cada manicurista una tienda); `user_clients.user_id` referencia `users.id`; `user_clients.client_id` referencia `clients.id`, que pertenece a una tienda. No existe `users.client_id`.

## Criterios de aceptación

- [ ] Un usuario activo puede autenticarse y obtener su perfil.
- [ ] Las rutas de negocio rechazan solicitudes sin autenticación (401) y sin permiso (403).
- [ ] Los roles se resuelven mediante `user_roles`, nunca con `ENUM`.
- [ ] Cada manicurista tiene exactamente una tienda y una tienda puede tener varias manicuristas.
- [ ] Un usuario `client` puede vincularse a fichas de clienta de varias tiendas mediante `user_clients`; no existe `users.client_id`.
- [ ] Un usuario `client` no puede acceder a clientas, citas ni pagos de otra clienta ni de tiendas donde no tenga ficha.
- [ ] Las contraseñas se almacenan con hash seguro (bcrypt/argon2) y nunca en texto plano.
- [ ] Se documentan `user_roles`, `users` y `user_clients` en `docs/database.md`, incluidas las relaciones con `stores` y `clients`.

## Consideraciones de seguridad

- Aplicar rate limiting en login, comparación de hashes y mensajes de error genéricos.
- No devolver `password_hash` ni tokens en logs.
- Definir expiración y almacenamiento seguro de tokens/sesiones; configurar cookies seguras si aplica.
- El rol `client` no puede aprobar citas ni acceder a funciones administrativas; la aprobación es exclusiva de la manicurista asignada.
- Aislar datos por tienda: personal no admin solo opera su tienda y `client` solo sus fichas y citas.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap`, `002-clientas` y `007-tiendas` (relaciones `users.store_id` -> `stores.id` y `user_clients` -> `clients`/`users`).
- Debe integrarse antes de exponer datos personales en un entorno real.
- Habilita el flujo de solicitud/aprobación de citas descrito en `004-citas`.
