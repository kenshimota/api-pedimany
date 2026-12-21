---
title: Gestionar tiendas y alcance multi-tienda
status: to-do
labels: [to-do]
area: api
github_issue: 7
github_url: "https://github.com/kenshimota/api-pedimany/issues/7"
---

## Contexto

El negocio puede operar varias tiendas. Cada manicurista trabaja en una tienda, una tienda puede tener varias manicuristas y una clienta con usuario puede ser clienta de varias tiendas, solicitando citas en cualquiera de ellas.

Las clientas, servicios y citas deben quedar asociados a una tienda para aislar datos y permitir que una misma persona tenga ficha e historial en tiendas distintas.

## Cambios propuestos en el API

- CRUD de tiendas bajo `/api/v1/stores`, restringido a rol `admin`.
- Listado de tiendas activas para que una clienta autenticada elija dónde solicitar una cita.
- Exponer tienda, manicuristas activas y servicios activos por tienda.
- Aplicar alcance por tienda (`store_id`) en clientas, servicios, citas y servicios emitidos.

## Tablas

### `stores`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(150) | NOT NULL |
| `address` | text | NULL |
| `phone` | varchar(30) | NULL |
| `active` | boolean | NOT NULL, DEFAULT true |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Relaciones: `stores.id` será referenciado por `clients.store_id`, `services.store_id`, `appointments.store_id`, `rendered_services.store_id` y `users.store_id`.

## Criterios de aceptación

- [ ] Un admin puede crear, listar y actualizar tiendas; las tiendas inactivas no se ofrecen para nuevas citas.
- [ ] Las entidades operativas (`clients`, `services`, `appointments`, `rendered_services`) tienen `store_id` obligatorio.
- [ ] No se mezclan datos entre tiendas en consultas ni operaciones.
- [ ] Se documenta la tabla `stores` en `docs/database.md`.
- [ ] Ningún estado o tipo se representa con `ENUM`.

## Consideraciones de seguridad

- Restringir escritura de tiendas a `admin`.
- Verificar que cada usuario opere solo en las tiendas permitidas según su rol y vínculos.
- Validar que las relaciones entre entidades pertenezcan a la misma tienda antes de guardar.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap`.
- Es dependencia de `002-clientas`, `003-catalogo-servicios`, `004-citas`, `005-servicios-emitidos-pagos` y `006-autenticacion-usuarios`.
