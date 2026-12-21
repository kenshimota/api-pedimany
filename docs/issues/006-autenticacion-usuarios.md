---
title: Autenticación y autorización de usuarios del salón
status: to-do
labels: [to-do]
area: api
github_issue: 6
github_url: https://github.com/kenshimota/api-pedimany/issues/6
---

## Contexto

El API manejará datos personales de clientas, citas y cobros. Se necesita identificar tanto al personal del salón como a las clientas que usan su propio usuario para solicitar citas, y controlar qué acciones puede realizar cada rol.

El negocio tiene varias tiendas: cada manicurista trabaja en una tienda, una tienda puede tener varias manicuristas y un usuario `client` puede ser cliente de varias tiendas. Por eso la relación cliente-usuario no se modela con `users.client_id`: se usa la tabla de vínculos `user_clients`, que permite asociar un usuario a varias fichas `clients` de tiendas distintas. Un usuario `client` solo puede solicitar y consultar sus propias citas; la aprobación corresponde a la manicurista asignada.

Una persona puede tener más de un rol. En particular, la dueña del salón puede ser `admin` y `manicurist` a la vez: administra la tienda y también atiende clientas. Por eso un usuario no tiene un único `role_id`; sus roles se asignan mediante la tabla de vínculo `user_roles` sobre el catálogo `roles`. La redirección o agenda por defecto nunca se infiere por el orden de la lista de manicuristas: se resuelve con `session.user.id` y los roles devueltos por `/auth/me`.

Cuando una empleada manicurista es despedida o renuncia, la dueña con rol `admin` (incluida la dueña con roles `admin` + `manicurist`) puede darle de baja lógica. No se elimina físicamente la fila de `users` para conservar citas, propuestas, aprobaciones y servicios emitidos asociados.

## Cambios propuestos en el API

- Registro/login de usuarios bajo `/api/v1/auth`: las clientas pueden registrarse y vincularse a una o varias fichas `clients` de distintas tiendas; el personal del salón se crea desde administración.
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout` (o refresh según estrategia acordada), `GET /api/v1/auth/me`, listado de fichas/vínculos del usuario cliente y registro de clienta si se habilita auto-registro.
- `GET /api/v1/auth/me` devuelve `id`, roles como arreglo, `store_id` y vínculos `user_clients`; el cliente usa estos datos para resolver la agenda propia por `user.id` y las acciones permitidas.
- Middleware de autenticación y autorización por rol múltiple (`admin`, `manicurist`, `client`) y alcance por tienda en rutas protegidas. Los permisos de un usuario son la unión de sus roles asignados, manteniendo las restricciones de recurso y tienda.
- CRUD administrativo de usuarios bajo `/api/v1/users` con permiso `admin`, incluyendo asignación de múltiples roles, asignación de tienda a manicuristas y gestión de vínculos `user_clients`.
- El rol `super_admin` es de plataforma (ver `011-super-administrador-verificacion-tiendas`): no requiere `users.store_id`, no puede ser creado ni asignado por un `admin` de tienda y solo se provisiona por seed/bootstrap de plataforma.
- `DELETE /api/v1/users/:id` da de baja lógica a una empleada (`active = false`), sin borrar físicamente la fila. Permitido a usuarios con rol `admin`; si el actor tiene `store_id`, solo puede desactivar usuarios con rol `manicurist` de su misma tienda y nunca a otro `admin`. No puede desactivarse a sí misma ni al último admin activo.
- La baja de una empleada se rechaza con 409 si tiene citas futuras en estados activos (`requested`, `time_proposed`, `client_confirmed` o `approved`); primero deben reasignarse o cancelarse según #4.
- Al desactivar una empleada: se rechazan nuevos logins y se invalidan sus sesiones/tokens activos, deja de aparecer en disponibilidad y no puede ser asignada como `manicurist_id`; su historial de citas, propuestas, aprobaciones y servicios emitidos se conserva.
- Soportar roles combinados: `admin` + `manicurist` (dueña que atiende), `admin` solo (dueña que solo administra) y `client` (sin `users.store_id`). Un usuario con rol `admin` y `manicurist` puede ser asignado como `appointments.manicurist_id` en su tienda y aprobar sus citas.
- Validar que cada usuario con rol `manicurist` tenga exactamente una tienda (`users.store_id` obligatorio) y pueda ser asignado como `appointments.manicurist_id` solo en esa tienda.
- Validar que un usuario `client` no tenga `users.store_id` y que sus tiendas se deriven de sus vínculos `user_clients` -> `clients.store_id`.

## Tablas

### `roles` (tabla de roles, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas: `admin`, `manicurist`, `client`, `super_admin`.

### `users`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NULL, FK `stores.id` (obligatorio si el usuario tiene rol `manicurist`; NULL para `client`; opcional para `admin`) |
| `full_name` | varchar(150) | NOT NULL |
| `email` | varchar(150) | NOT NULL, UNIQUE |
| `password_hash` | varchar(255) | NOT NULL |
| `active` | boolean | NOT NULL, DEFAULT true (false = empleada dada de baja lógica; nunca se borra físicamente si tiene historial) |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

No existe `users.role_id` ni `users.client_id`.

### `user_roles` (vínculo usuario <-> rol)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `user_id` | integer | NOT NULL, FK `users.id` |
| `role_id` | integer | NOT NULL, FK `roles.id` |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Restricciones propuestas: `UNIQUE (user_id, role_id)` e índice por `role_id`. Validar en aplicación que todo usuario tenga al menos un rol y que no se dupliquen roles.

### `user_clients` (vínculo usuario cliente <-> ficha de clienta)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `user_id` | integer | NOT NULL, FK `users.id` |
| `client_id` | integer | NOT NULL, FK `clients.id` |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Restricciones propuestas: `UNIQUE (user_id, client_id)` e índice por `client_id`. Validar en aplicación que un mismo usuario no tenga dos fichas vinculadas de la misma tienda (la tienda se obtiene de `clients.store_id`). Un usuario `client` puede tener varias filas en `user_clients` apuntando a fichas de tiendas distintas.

Relaciones: `users.store_id` referencia `stores.id` (una tienda tiene muchas manicuristas y cada manicurista una tienda); `user_roles.user_id` referencia `users.id`; `user_roles.role_id` referencia `roles.id`; `user_clients.user_id` referencia `users.id`; `user_clients.client_id` referencia `clients.id`, que pertenece a una tienda.

## Criterios de aceptación

- [ ] Un usuario activo puede autenticarse y obtener su perfil con roles como arreglo.
- [ ] Las rutas de negocio rechazan solicitudes sin autenticación (401) y sin permiso (403).
- [ ] Los roles se resuelven mediante `roles` y `user_roles`, nunca con `ENUM` ni con `users.role_id`.
- [ ] El rol `super_admin` existe en `roles`, no requiere `store_id` y no puede ser asignado por un `admin` de tienda ni mediante auto-registro.
- [ ] Un usuario puede tener varios roles; la dueña con `admin` y `manicurist` conserva permisos de administración y puede ser asignada como manicurista en su tienda.
- [ ] `GET /auth/me` devuelve `id`, roles, `store_id` y vínculos `user_clients`; la agenda propia se resuelve por `session.user.id`, nunca por orden de lista ni redirección automática a otra manicurista.
- [ ] Cada usuario con rol `manicurist` tiene exactamente una tienda y una tienda puede tener varias manicuristas.
- [ ] Un usuario `client` puede vincularse a fichas de clienta de varias tiendas mediante `user_clients`; no existe `users.client_id` y no requiere `users.store_id`.
- [ ] Un usuario `client` no puede acceder a clientas, citas, pagos ni funciones administrativas de otra clienta o de tiendas donde no tenga ficha.
- [ ] Solo `admin` puede crear usuarios, asignar roles y dar de baja empleadas; un usuario no puede auto-asignarse roles ni escalar privilegios.
- [ ] Una dueña con rol `admin` (aunque también tenga `manicurist`) puede dar de baja lógica a una empleada `manicurist` de su tienda; la fila queda con `active = false` y el historial se conserva.
- [ ] Un `admin` con `store_id` no puede desactivar empleadas de otra tienda, a sí misma, a otro `admin` ni al último admin activo; si la empleada tiene citas futuras activas, recibe 409 hasta reasignarlas o cancelarlas.
- [ ] Tras la baja, la empleada no puede iniciar sesión ni usar tokens existentes, no aparece en disponibilidad/asignación de citas y no se borra su historial.
- [ ] Las contraseñas se almacenan con hash seguro (bcrypt/argon2) y nunca en texto plano.
- [ ] Se documentan `roles`, `users`, `user_roles` y `user_clients` en `docs/database.md`, incluidas las relaciones con `stores` y `clients`.

## Consideraciones de seguridad

- Aplicar rate limiting en login, comparación de hashes y mensajes de error genéricos.
- No devolver `password_hash` ni tokens en logs.
- Definir expiración y almacenamiento seguro de tokens/sesiones; configurar cookies seguras si aplica.
- El rol `client` no puede aprobar citas ni acceder a funciones administrativas; la aprobación es exclusiva de la manicurista asignada, incluso si la dueña tiene rol `admin`.
- No permitir que `admin` apruebe citas ajenas en nombre de otra manicurista; los permisos de roles combinados no anulan la validación de `manicurist_id = session.user.id`.
- Aislar datos por tienda: personal no admin solo opera su tienda y `client` solo sus fichas y citas.
- Proteger la asignación de roles contra escalamiento de privilegios (solo `admin` activo puede otorgar `admin`/`manicurist`; `super_admin` solo se provisiona por seed/bootstrap de plataforma).
- La baja de personal es lógica y nunca debe borrar filas referenciadas por citas o servicios emitidos; invalidar sesiones/tokens activos al desactivar y verificar la tienda del usuario objetivo para evitar abuso entre tiendas.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap`, `002-clientas` y `007-tiendas` (relaciones `users.store_id` -> `stores.id` y `user_clients` -> `clients`/`users`).
- Debe integrarse antes de exponer datos personales en un entorno real.
- Habilita el flujo de solicitud, propuesta de horario y aprobación de citas descrito en `004-citas`, incluida la validación de roles múltiples.
- Regla de negocio: cualquier servicio emitido no cobrado por completo debe validarse con el usuario antes de aprobar el inicio de la implementación.
