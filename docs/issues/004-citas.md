---
title: Agendar y gestionar citas de manicura
status: to-do
labels: [to-do]
area: api
github_issue: 4
github_url: "https://github.com/kenshimota/api-pedimany/issues/4"
---

## Contexto

El objetivo principal de la webapp es resolver el agendamiento de manicura. El API debe permitir reservar una cita para una clienta y un servicio, evitar solapamientos y controlar el estado de la cita.

Una clienta con usuario puede solicitar una cita desde su cuenta, eligiendo una tienda donde tenga ficha de clienta. La solicitud queda en estado `requested` y solo la manicurista asignada a esa cita puede aprobarla; ninguna otra manicurista ni la propia clienta puede aprobarla.

Cada cita pertenece a una tienda (`store_id`). La clienta, el servicio y la manicurista asignada deben pertenecer a esa misma tienda. Cada manicurista trabaja en una tienda y una tienda puede tener varias manicuristas.

## Cambios propuestos en el API

- CRUD y consulta de citas bajo `/api/v1/appointments`:
  - `POST /appointments` crear cita con `store_id`, `client_id`, `service_id` y `manicurist_id`. Si la crea una clienta queda como solicitud `requested`; el personal autorizado puede crearla aprobada según regla acordada.
  - `GET /appointments` listar con filtros por tienda, fecha, clienta, manicurista y estado; un usuario `client` solo ve sus propias citas en cualquiera de las tiendas donde tenga ficha.
  - `GET /appointments/:id` detalle.
  - `PATCH /appointments/:id` reprogramar o cambiar datos.
  - `POST /appointments/:id/approve` aprobar una solicitud; solo permitido para la manicurista asignada.
  - `POST /appointments/:id/reject` o cambio de estado a `cancelled`/`no_show` según corresponda.
  - `PATCH /appointments/:id/status` cambiar estado respetando transiciones permitidas.
- Validar que `client_id`, `service_id` y `manicurist_id` pertenezcan a `store_id`; la manicurista debe tener rol `manicurist` y `users.store_id = store_id`.
- Calcular la hora de fin a partir de la duración del servicio.
- Rechazar citas solapadas para una misma tienda y manicurista.
- Exponer el catálogo de estados de cita.

## Tablas

### `appointment_statuses` (tabla de estados, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas propuestas: `requested`, `approved`, `completed`, `cancelled`, `no_show`. Una solicitud de clienta nace en `requested`; solo la manicurista asignada la pasa a `approved`.

### `appointments`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NOT NULL, FK `stores.id` |
| `client_id` | integer | NOT NULL, FK `clients.id` (debe pertenecer a `store_id`) |
| `service_id` | integer | NOT NULL, FK `services.id` (debe pertenecer a `store_id`) |
| `manicurist_id` | integer | NOT NULL, FK `users.id` (rol `manicurist` con `users.store_id = store_id`) |
| `requested_by_user_id` | integer | NOT NULL, FK `users.id` (clienta que solicita o personal que agenda) |
| `status_id` | integer | NOT NULL, FK `appointment_statuses.id` |
| `approved_at` | timestamptz | NULL |
| `approved_by_user_id` | integer | NULL, FK `users.id` (debe ser `manicurist_id`) |
| `starts_at` | timestamptz | NOT NULL |
| `ends_at` | timestamptz | NOT NULL, CHECK `ends_at > starts_at` |
| `notes` | text | NULL |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Índices propuestos: `(store_id, starts_at)`, `(manicurist_id, starts_at)` y `(client_id, starts_at)` para consultas y detección de solapamientos por tienda/manicurista.

## Criterios de aceptación

- [ ] Se puede agendar una cita válida y consultar su detalle.
- [ ] Una clienta autenticada puede solicitar una cita en una tienda donde tenga ficha de clienta y el resultado queda en `requested`.
- [ ] Se rechaza una cita si `client_id`, `service_id` o `manicurist_id` no pertenecen a `store_id`.
- [ ] Solo la manicurista asignada puede aprobar la solicitud; otra manicurista, un admin no autorizado o la clienta reciben 403.
- [ ] Al aprobar se registran `approved_at`, `approved_by_user_id` y el estado pasa a `approved`.
- [ ] Las transiciones de estado inválidas se rechazan con error 400/409.
- [ ] Se rechazan citas solapadas en la misma tienda/manicurista y citas con `starts_at` en el pasado según regla acordada.
- [ ] El estado se almacena mediante `appointment_statuses`, nunca con `ENUM`.
- [ ] Se documentan ambas tablas en `docs/database.md`.
- [ ] Las fechas se manejan en UTC en base de datos y se define el manejo de zona horaria de cada tienda.

## Consideraciones de seguridad

- Validar IDs, fechas, tienda y estados contra catálogos y relaciones existentes.
- Prevenir IDOR: un usuario `client` solo puede operar sus propias citas; una manicurista solo aprueba citas asignadas a ella en su tienda.
- Verificar autorización por rol (`client`, `manicurist`, `admin`) y aislamiento por tienda en cada endpoint.
- Usar transacciones o restricciones para evitar dobles reservas concurrentes.

## Dependencias y bloqueos

- Depende de `002-clientas`, `003-catalogo-servicios`, `006-autenticacion-usuarios` y `007-tiendas`.
- Es dependencia de `005-servicios-emitidos-pagos`.
