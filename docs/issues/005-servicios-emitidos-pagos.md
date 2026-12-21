---
title: Registrar servicios emitidos y controlar cobros parciales o completos
status: to-do
labels: [to-do]
area: api
github_issue: 5
github_url: "https://github.com/kenshimota/api-pedimany/issues/5"
---

## Contexto

El salón debe saber si un servicio fue emitido y si ya se cobró por completo. Un servicio emitido con cobro incompleto debe quedar visible como pendiente, permitir pagos parciales y cambiar a pagado solo cuando el total esté cubierto.

Cada servicio emitido pertenece a una tienda (`store_id`); la clienta, el servicio de catálogo y la cita asociada deben ser de esa misma tienda.

## Cambios propuestos en el API

- Registrar servicios emitidos bajo `/api/v1/rendered-services`:
  - `POST /rendered-services` emitir servicio para una clienta en una tienda, opcionalmente asociado a una cita.
  - `GET /rendered-services` listar con filtros por tienda, clienta, estado de pago y fechas.
  - `GET /rendered-services/:id` detalle con pagos aplicados.
- Registrar pagos bajo `/api/v1/rendered-services/:id/payments`:
  - `POST` agregar pago total o parcial.
  - `GET` listar pagos del servicio emitido.
- Mantener `paid_amount_cents` y `payment_status_id` de forma consistente con la suma de pagos.
- Exponer `payment_statuses` y `payment_methods` como catálogos.

## Tablas

### `payment_statuses` (tabla de estados, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas propuestas: `unpaid`, `partial`, `paid`.

### `payment_methods` (tabla de métodos, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(50) | NOT NULL, UNIQUE |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas propuestas: `cash`, `card`, `transfer`.

### `rendered_services`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NOT NULL, FK `stores.id` |
| `appointment_id` | integer | NULL, FK `appointments.id` (misma tienda) |
| `client_id` | integer | NOT NULL, FK `clients.id` (misma tienda) |
| `service_id` | integer | NOT NULL, FK `services.id` (misma tienda) |
| `price_cents` | integer | NOT NULL, CHECK >= 0 (snapshot del precio cobrado) |
| `paid_amount_cents` | integer | NOT NULL, DEFAULT 0, CHECK >= 0 |
| `payment_status_id` | integer | NOT NULL, FK `payment_statuses.id` |
| `issued_at` | timestamptz | NOT NULL |
| `notes` | text | NULL |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Restricción propuesta: `paid_amount_cents <= price_cents`.

### `payments`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `rendered_service_id` | integer | NOT NULL, FK `rendered_services.id` |
| `amount_cents` | integer | NOT NULL, CHECK > 0 |
| `payment_method_id` | integer | NOT NULL, FK `payment_methods.id` |
| `paid_at` | timestamptz | NOT NULL |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

## Criterios de aceptación

- [ ] Se emite un servicio con estado inicial `unpaid` o `paid` según el importe pagado inicial.
- [ ] Se rechaza emitir un servicio si clienta, servicio de catálogo o cita no pertenecen a `store_id`.
- [ ] Se permiten pagos parciales y el estado pasa a `partial`; al cubrir el total pasa a `paid`.
- [ ] Se rechaza un pago que exceda el saldo pendiente.
- [ ] La actualización de pago y estado es transaccional ante fallos.
- [ ] `rendered_services.price_cents` conserva el precio al momento de emitir aunque el catálogo cambie.
- [ ] Se documentan las cuatro tablas en `docs/database.md`, incluida la relación `rendered_services.store_id` -> `stores.id`.
- [ ] El listado permite identificar claramente servicios emitidos no cobrados por completo y filtrar por tienda.

## Consideraciones de seguridad

- Validar importes en centavos y evitar problemas de redondeo con decimales flotantes.
- Autorizar quién puede registrar pagos y consultar información financiera según rol y tienda.
- No permitir modificar pagos ya registrados sin auditoría o corrección explícita.

## Dependencias y bloqueos

- Depende de `002-clientas`, `003-catalogo-servicios`, `004-citas` y `007-tiendas`.
- Regla de negocio: un servicio emitido no cobrado por completo queda pendiente; cualquier bloqueo operativo derivado debe validarse con el usuario.
