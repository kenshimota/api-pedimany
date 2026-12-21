---
title: Super-administrador Pedimany: verificar registro de tiendas
status: doing
labels: [doing]
area: api
github_issue: 11
github_url: https://github.com/kenshimota/api-pedimany/issues/11
---

## Contexto

Cuando una persona o usuario registra su tienda en Pedimany, la tienda queda registrada pero no confirmada como existente. Se necesita un rol de plataforma `super_admin` (super-administrador Pedimany) que pueda revisar las tiendas registradas y marcarlas como `verified` o `unverified`.

La verificación es independiente de `stores.active` y es una señal de confianza para las clientas, no un bloqueo operativo:

- `active` indica si la tienda está operativa en su configuración.
- `verification_status` indica si Pedimany confirmó que la tienda existe (`verified` o `unverified`).
- Una tienda recién registrada nace `unverified`, pero puede funcionar normalmente: aparece en el listado público con su estado visible, recibe citas y solicitudes, ofrece disponibilidad y conserva su historial.
- Las clientas ven que la tienda está `unverified` para saber que Pedimany aún no confirmó su existencia; cuando el super-administrador la verifique, pasa a mostrarse como `verified`.
- Marcar una tienda como `unverified` no la borra, no bloquea citas nuevas ni existentes y no elimina su historial; solo actualiza la señal pública y registra la acción para auditoría.

El rol `super_admin` es de plataforma: no pertenece a una tienda (`users.store_id` NULL), no puede ser creado ni asignado por un `admin` de tienda y solo se provisiona por seed/bootstrap de plataforma (ver #6).

## Cambios propuestos en el API

- Agregar `super_admin` a las semillas de `roles` definidas en #6 y validar que solo pueda ser asignado por bootstrap/seed de plataforma.
- Toda tienda creada mediante el flujo de registro de #7 nace con `verification_status = unverified`, `verified_at = NULL` y `verified_by_user_id = NULL`.
- El CRUD de tiendas de #7 no permite que un `admin` de tienda modifique `verification_status_id`, `verified_at`, `verified_by_user_id` ni `verification_notes`; si intenta enviarlos, responder 400/403.
- Endpoints protegidos por rol `super_admin` bajo `/api/v1/super-admin/stores`:
  - `GET /` listar todas las tiendas con filtros por estado de verificación, `active`, búsqueda por nombre y paginación.
  - `GET /:id` detalle de la tienda con estado de verificación, `verified_at`, `verified_by_user_id`, notas e historial de cambios.
  - `PATCH /:id/verification` cambiar estado con body `{ "verification_status": "verified" | "unverified", "notes": "..." }`.
    - Al pasar a `verified`: registrar `verified_at`, `verified_by_user_id = session.user.id`, actualizar estado e insertar evento de auditoría.
    - Al pasar a `unverified`: limpiar `verified_at`/`verified_by_user_id`, actualizar estado e insertar evento de auditoría; la tienda y su historial se conservan.
    - Ambas transiciones son idempotentes si el estado solicitado coincide con el actual.
- El listado público de tiendas activas de #7 y el detalle público de tienda incluyen `verification_status` para que la clienta identifique si está `verified` o `unverified`; las tiendas `unverified` siguen apareciendo y pueden recibir citas y solicitudes.
- El campo de verificación en respuestas públicas es solo el nombre/estado (`verified`/`unverified`); `verified_by_user_id` y notas internas no se exponen en el listado público.
- Las citas, solicitudes y servicios existentes de una tienda que pasa a `unverified` se conservan y siguen operando; no se bloquean ni eliminan datos.
- No se cambia la regla de disponibilidad/citas de #4: las tiendas no verificadas pueden recibir citas y conservan su historial.

## Tablas

### `store_verification_statuses` (tabla de estados, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas: `unverified`, `verified`.

### `stores` (ampliación de la tabla definida en #7)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `verification_status_id` | integer | NOT NULL, FK `store_verification_statuses.id`, DEFAULT `unverified` |
| `verified_at` | timestamptz | NULL |
| `verified_by_user_id` | integer | NULL, FK `users.id` (debe tener rol `super_admin` activo) |
| `verification_notes` | text | NULL |

Índice propuesto: `(verification_status_id, active)`. Las columnas oficiales de la tienda se mantienen según #7 (`id`, `name`, `address`, `phone`, `active`, `created_at`, `updated_at`).

### `store_verification_events` (historial de verificación)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NOT NULL, FK `stores.id` |
| `verification_status_id` | integer | NOT NULL, FK `store_verification_statuses.id` |
| `changed_by_user_id` | integer | NOT NULL, FK `users.id` (super_admin que ejecutó el cambio) |
| `notes` | text | NULL |
| `created_at` | timestamptz | NOT NULL |

Índice propuesto: `(store_id, created_at)`. Los eventos son de solo inserción; no se actualizan ni eliminan.

## Criterios de aceptación

- [ ] El rol `super_admin` existe en `roles`, tiene `users.store_id` NULL y no puede ser creado ni asignado por un `admin` de tienda.
- [ ] Toda tienda creada nace `unverified` con `verified_at` y `verified_by_user_id` NULL.
- [ ] Un `super_admin` puede listar y consultar todas las tiendas filtrando por estado de verificación y actividad.
- [ ] Un `super_admin` puede marcar una tienda como `verified`; se registran `verified_at`, `verified_by_user_id` y el evento de auditoría.
- [ ] Un `super_admin` puede marcar una tienda como `unverified`; se limpian `verified_at`/`verified_by_user_id`, se registra el evento y la tienda conserva su historial sin borrarse.
- [ ] Repetir el mismo estado devuelve la tienda sin duplicar efectos ni eventos innecesarios.
- [ ] Un `admin` de tienda, `manicurist` o `client` recibe 403 en `/api/v1/super-admin/stores/*`; un `admin` de tienda no puede modificar campos de verificación por el CRUD de #7.
- [ ] El listado público de tiendas activas muestra tiendas `verified` y `unverified` e incluye el estado de verificación para que la clienta sepa si la existencia de la tienda fue confirmada.
- [ ] Una tienda `unverified` puede recibir citas, solicitudes y disponibilidad con normalidad; el estado de verificación no bloquea la operación.
- [ ] Pasar una tienda a `unverified` no bloquea ni elimina citas, solicitudes, servicios ni servicios emitidos existentes.
- [ ] Los estados de verificación se almacenan en `store_verification_statuses`, nunca con `ENUM`.
- [ ] Se documentan `store_verification_statuses`, las columnas nuevas de `stores` y `store_verification_events` en `docs/database.md`.
- [ ] Cambiar el estado de verificación y registrar el evento es transaccional.

## Consideraciones de seguridad

- Restringir todos los endpoints `/api/v1/super-admin/stores/*` a usuarios activos con rol `super_admin`; responder 401/403 sin filtrar detalles.
- Impedir escalamiento de privilegios: un `admin` de tienda no puede crear ni asignar `super_admin`, ni modificar campos de verificación; validar en backend ignorando o rechazando campos no permitidos.
- Validar IDs, estados y notas; usar consultas parametrizadas/Sequelize y transacciones con bloqueo para evitar carreras entre dos cambios de verificación.
- Auditar actor y fecha de cada verificación/desverificación en `store_verification_events`; no registrar datos sensibles innecesarios en logs.
- La baja de verificación no debe usarse para borrar datos de la tienda; conservar historial y permitir trazabilidad.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap`, `006-autenticacion-usuarios` (roles `super_admin` y `user_roles`) y `007-tiendas` (`stores`).
- Se relaciona con `004-citas` y el listado público de `007-tiendas`: ambos incluyen tiendas `verified` y `unverified`, mostrando el estado de verificación sin bloquear la operación.
- Regla de negocio: cualquier servicio emitido no cobrado por completo debe validarse con el usuario antes de aprobar el inicio de la implementación.
