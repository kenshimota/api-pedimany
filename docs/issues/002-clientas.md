---
title: Gestionar clientas del salón de manicura
status: to-do
labels: [to-do]
area: api
github_issue: 2
github_url: "https://github.com/kenshimota/api-pedimany/issues/2"
---

## Contexto

El sistema debe saber quiénes son las clientas para asociarles citas y servicios emitidos. Sin un registro de clientas no se puede construir el flujo de agendamiento ni el seguimiento de cobros.

Una clienta también puede tener su propio usuario (rol `client`) para iniciar sesión y solicitar una cita. Esa solicitud no se confirma automáticamente: solo la manicurista asignada a la cita puede aprobarla.

El negocio tiene varias tiendas: cada clienta pertenece a una tienda (`store_id`), la misma persona puede tener ficha en varias tiendas y un usuario `client` puede vincularse a varias fichas `clients` de tiendas distintas mediante `user_clients` (ver `006-autenticacion-usuarios`). No se usa `users.client_id`.

## Cambios propuestos en el API

- CRUD de clientas bajo `/api/v1/clients`, siempre acotado a una tienda (`store_id`):
  - `POST /clients` crear clienta en una tienda.
  - `GET /clients` listar con filtros por tienda, búsqueda por nombre/teléfono y paginación.
  - `GET /clients/:id` obtener detalle.
  - `PATCH /clients/:id` actualizar datos de contacto y notas.
  - `DELETE /clients/:id` desactivar clienta (baja lógica) si tiene historial.
- Validar nombre obligatorio, teléfono normalizado y email opcional válido.
- Evitar duplicados por tienda: una misma persona puede existir como clienta en tiendas distintas, pero no duplicarse dentro de la misma tienda.
- Soportar que un usuario `client` se vincule a 0..N fichas de clienta en distintas tiendas mediante `user_clients`; exponer los vínculos en los endpoints administrativos y de perfil. La creación de credenciales y el rol `client` se especifican en `006-autenticacion-usuarios`.

## Tablas

### `clients`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | integer identity | PK |
| `store_id` | integer | NOT NULL, FK `stores.id` |
| `full_name` | varchar(150) | NOT NULL |
| `phone` | varchar(30) | NOT NULL |
| `email` | varchar(150) | NULL |
| `notes` | text | NULL |
| `active` | boolean | NOT NULL, DEFAULT true |
| `created_at` | timestamptz | NOT NULL |
| `updated_at` | timestamptz | NOT NULL |

Restricciones propuestas: `UNIQUE (store_id, phone)` y `UNIQUE (store_id, email)` (permitiendo emails nulos repetidos), e índice por `store_id`.

Relaciones: `clients.store_id` referencia `stores.id`; `clients.id` será referenciado por `appointments.client_id`, `rendered_services.client_id` y `user_clients.client_id`. Un usuario `client` puede vincularse a varias fichas `clients` mediante `user_clients` (documentada en `006-autenticacion-usuarios`); una ficha `clients` pertenece a una sola tienda.

## Criterios de aceptación

- [ ] Se pueden crear, listar, consultar y actualizar clientas.
- [ ] La baja es lógica y conserve el historial de citas y servicios.
- [ ] Se rechazan teléfonos o emails duplicados dentro de la misma tienda con un error 409 claro.
- [ ] La misma persona puede tener fichas de clienta distintas en tiendas distintas sin mezclar historial.
- [ ] Se documenta la tabla `clients` en `docs/database.md`, incluidas su relación con `stores` y `user_clients`.
- [ ] Una clienta puede existir sin usuario y luego vincularse a una cuenta sin duplicar su registro.
- [ ] Un usuario con rol `client` puede tener fichas en varias tiendas y solo puede operar sus propias fichas.
- [ ] Las respuestas no exponen datos innecesarios ni información interna.

## Consideraciones de seguridad

- Validar y sanear todos los campos de entrada; usar consultas parametrizadas o métodos de Sequelize.
- Restringir el acceso a datos personales de clientas a usuarios autenticados.
- Prevenir IDOR: un usuario `client` solo puede acceder a sus propias fichas y citas; el personal solo a las tiendas que le corresponden.
- No registrar datos personales completos en logs.

## Dependencias y bloqueos

- Depende de `001-api-bootstrap` y `007-tiendas`.
- Se relaciona con `006-autenticacion-usuarios` para la cuenta y vínculos `user_clients`; las citas y la aprobación por la manicurista se especifican en `004-citas`.
- Requiere autenticación para producción; puede desarrollarse con la protección base y completarse con el issue de autenticación.
