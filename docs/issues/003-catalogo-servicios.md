---
title: Crear catálogo de servicios de manicura y categorías
status: to-do
labels: [to-do]
area: api
github_issue: 3
github_url: "https://github.com/kenshimota/api-pedimany/issues/3"
---

## Contexto

Las citas necesitan referenciar servicios concretos de manicura con su precio y duración. El catálogo permite estandarizar la oferta y calcular la duración y el importe esperado de cada cita.

Cada tienda puede tener su propio catálogo, precios y duraciones, por lo que los servicios se asocian a `store_id`.

## Cambios propuestos en el API

- CRUD de categorías y servicios bajo `/api/v1/service-categories` y `/api/v1/services`.
- Listado de servicios activos con filtros por tienda (`store_id`) y categoría.
- Cada servicio define tienda, nombre, descripción corta, categoría, precio en centavos y duración en minutos.
- Los servicios inactivos no se ofrecen para nuevas citas, pero se conservan para el historial.
- Las categorías son catálogo compartido; los servicios son por tienda.

## Tablas

### `service_categories` (tabla de catálogo, sin ENUM)

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `name` | varchar(100) | NOT NULL, UNIQUE |
| `active` | boolean | NOT NULL, DEFAULT true |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

### `services`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NOT NULL, FK `stores.id` |
| `category_id` | integer | NOT NULL, FK `service_categories.id` |
| `name` | varchar(150) | NOT NULL |
| `description` | text | NULL |
| `price_cents` | integer | NOT NULL, CHECK >= 0 |
| `duration_minutes` | integer | NOT NULL, CHECK > 0 |
| `active` | boolean | NOT NULL, DEFAULT true |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Semillas iniciales de categorías a validar con el usuario (por ejemplo: manicura tradicional, semipermanente, acrílica, pedicura).

Relación propuesta: `services.store_id` referencia `stores.id`; índice por `(store_id, active)`. Evaluar `UNIQUE (store_id, name)` para evitar servicios duplicados en la misma tienda.

## Criterios de aceptación

- [ ] Se pueden crear, listar y actualizar categorías y servicios.
- [ ] Cada servicio pertenece a una tienda y no se puede usar en citas de otra tienda.
- [ ] Ningún tipo o categoría usa `ENUM`; las categorías viven en `service_categories`.
- [ ] Los precios se almacenan en centavos y se rechazan valores negativos.
- [ ] Los servicios inactivos no aparecen en el listado para agendar.
- [ ] Se documentan ambas tablas en `docs/database.md`, incluida la relación `services.store_id` -> `stores.id`.

## Consideraciones de seguridad

- Validar tipos, longitudes y rangos numéricos en los endpoints.
- Limitar escritura del catálogo a usuarios con rol autorizado y a su tienda correspondiente.
- Evitar filtrar datos internos en respuestas de error.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap` y `007-tiendas`.
- Es dependencia de `004-citas` y `005-servicios-emitidos-pagos`.
