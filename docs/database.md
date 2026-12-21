# Diccionario de base de datos

Referencia viva del esquema PostgreSQL del API de manicura. Cada migración que crea, modifica o elimina una tabla debe actualizar este documento en el mismo cambio.

## Convenciones

- Nombres de tablas en inglés, plural y `snake_case` (por ejemplo `appointments`, `clients`).
- Nombres de columnas en inglés y `snake_case`.
- Clave primaria `id` entera autogenerada, salvo justificación explícita.
- Columnas de auditoría `created_at` y `updated_at` en todas las tablas de dominio.
- Claves foráneas `<tabla_singular>_id` con `REFERENCES` e índice asociado.
- Valores fijos (tipos, estados, categorías) se guardan en tablas de catálogo con su nombre descriptivo. **Prohibido usar `ENUM` de PostgreSQL** en migraciones, modelos o cualquier archivo de `src/`, `migrations/` o `seeders/`.
- Los datos iniciales de catálogos se cargan mediante seeders versionados.
- No documentar secretos ni cadenas de conexión reales.

## Validación automática

`npm run check:enums` recorre `src/`, `migrations/` y `seeders/` y falla si encuentra uso de `ENUM`. Debe ejecutarse antes de abrir un cambio que incluya migraciones o modelos.

## Migraciones y seeders

- Migraciones: `src/database/migrations/` (generadas y ejecutadas con Sequelize CLI).
- Seeders: `src/database/seeders/`.
- Configuración CLI: `.sequelizerc` y `src/config/sequelize.cjs`.
- Comandos: `npm run db:migrate`, `npm run db:migrate:undo`, `npm run db:seed`, `npm run db:seed:undo`.

## Plantilla de tabla

Copiar esta sección al añadir cada tabla, indicando la migración que la crea y las relaciones:

### `nombre_tabla`

- **Migración:** `src/database/migrations/<archivo>.js` (o `.ts` si el proyecto lo adopta).
- **Descripción:** propósito de la tabla.
- **Índices y restricciones:** claves únicas, foreign keys, checks.

| Columna     | Tipo SQL      | Nulo | Default          | Descripción              | Referencia            |
| ----------- | ------------- | ---- | ---------------- | ------------------------ | --------------------- |
| `id`        | `integer`     | no   | secuencia        | Clave primaria           | —                     |
| `nombre`    | `varchar(80)` | no   | —                | Nombre del registro      | —                     |
| `estado_id` | `integer`     | no   | —                | Catálogo de estado       | `estados(id)`         |
| `created_at`| `timestamptz` | no   | `now()`          | Fecha de creación        | —                     |
| `updated_at`| `timestamptz` | no   | `now()`          | Última actualización     | —                     |

## Tablas de dominio

### `stores`

- **Migración:** `src/database/migrations/20261220000001-create-stores-dependency.js`.
- **Descripción:** entidad raíz del negocio multi-tienda. Cada tienda agrupa clientas, servicios, citas, servicios emitidos y (en #6) usuarios/manicuristas con `store_id`. La baja lógica mediante `active = false` conserva el historial; las tiendas inactivas no se ofrecen a clientas ni aceptan nuevas citas (`400 INVALID_STORE`). La tabla se creó como dependencia mínima de #2 y #7 la reutiliza sin recrearla; no usa `ENUM`.
- **Índices y restricciones:** PK `id`. No hay claves únicas ni checks adicionales sobre `name`, `address`, `phone` o `active`; las validaciones de formato y longitudes se aplican en la capa de aplicación. Las tablas dependientes declaran FK `store_id` -> `stores(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`, por lo que no se puede borrar físicamente una tienda con registros asociados.
- **Relaciones:** `stores.id` es referenciado por `clients.store_id`, `services.store_id`, `appointments.store_id` y `rendered_services.store_id`; `users.store_id` se añadirá en el issue #6.
- **Modelo Sequelize:** `src/models/store.model.ts` (`defineStoreModel`). Campos de API en camelCase (`id`, `name`, `address`, `phone`, `active`, `createdAt`, `updatedAt`).
- **Reglas de negocio y seguridad:**
  - **CRUD:** `POST`, `PATCH` y `DELETE` (baja lógica) bajo `/api/v1/stores` están restringidos al rol `admin`. Un actor `admin` es global aunque tenga `actor.storeId` asignado (ese campo solo actúa como tienda por defecto en operaciones con alcance de tienda); `manicurist` y `client` no pueden escribir tiendas.
  - **Listado y detalle:** cualquier actor autenticado (`admin`, `manicurist` o `client`) puede listar tiendas activas y consultar su detalle. Los no-admin solo ven tiendas activas (`active=false` responde `403` y una tienda inactiva responde `404` como si no existiera) y reciben únicamente campos públicos (`id`, `name`, `address`, `phone`), sin `active` ni marcas de auditoría. El detalle y las subrutas `/:id/manicurists` y `/:id/services` exponen únicamente servicios activos y manicuristas activas de esa tienda, sin mezclar datos de otras tiendas.
  - **Manicuristas:** las manicuristas activas por tienda se obtienen mediante el puerto `StoreManicuristDirectory`. En producción se inyecta `FailClosedStoreManicuristDirectory` (lista vacía) hasta que #6 cree `users`/`user_roles` y cablee la consulta real; el detalle nunca expone credenciales ni campos internos.
  - **Autenticación:** las rutas usan autenticación fail-closed (`401`) hasta #6, responden con `Cache-Control: no-store` y no confían en cabeceras de identidad. No hay zona horaria por tienda en #7: las fechas de citas y servicios emitidos se mantienen en UTC.

| Columna      | Tipo SQL        | Nulo | Default     | Descripción              | Referencia     |
| ------------ | --------------- | ---- | ----------- | ------------------------ | -------------- |
| `id`         | `integer`       | no   | secuencia   | Clave primaria           | —              |
| `name`       | `varchar(150)`  | no   | —           | Nombre de la tienda      | —              |
| `address`    | `text`          | sí   | —           | Dirección                | —              |
| `phone`      | `varchar(30)`   | sí   | —           | Teléfono de contacto     | —              |
| `active`     | `boolean`       | no   | `true`      | Tienda activa            | —              |
| `created_at` | `timestamptz`   | no   | `now()`     | Fecha de creación        | —              |
| `updated_at` | `timestamptz`   | no   | `now()`     | Última actualización     | —              |

### `clients`

- **Migración:** `src/database/migrations/20261220000002-create-clients.js`.
- **Descripción:** fichas de clientas del salón. Cada ficha pertenece a una sola tienda (`store_id`), y una misma persona puede tener fichas independientes en tiendas distintas sin mezclar su historial. Una clienta puede existir sin usuario y vincularse más adelante a una o varias cuentas mediante `user_clients`, sin duplicar la ficha.
- **Índices y restricciones:** PK `id`; FK `store_id` -> `stores(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; `UNIQUE (store_id, phone)` (`clients_store_id_phone_unique`); `UNIQUE (store_id, email)` (`clients_store_id_email_unique`), que en PostgreSQL permite repetir `email` nulo dentro de la misma tienda; índice `clients_store_id_idx` sobre `store_id`.
- **Relaciones:** `clients.store_id` referencia `stores.id`. `clients.id` es referenciado por `appointments.client_id`, `rendered_services.client_id` y `user_clients.client_id`. La baja lógica mediante `active = false` conserva el historial de citas y servicios.
- **Modelo Sequelize:** `src/models/client.model.ts` (`defineClientModel`). Los campos de API se exponen en camelCase (`storeId`, `fullName`) y aceptan alias snake_case en las solicitudes.

| Columna      | Tipo SQL       | Nulo | Default   | Descripción                          | Referencia        |
| ------------ | -------------- | ---- | --------- | ------------------------------------ | ----------------- |
| `id`         | `integer`      | no   | secuencia | Clave primaria                       | —                 |
| `store_id`   | `integer`      | no   | —         | Tienda a la que pertenece la ficha   | `stores(id)`      |
| `full_name`  | `varchar(150)` | no   | —         | Nombre completo normalizado          | —                 |
| `phone`      | `varchar(30)`  | no   | —         | Teléfono normalizado                 | —                 |
| `email`      | `varchar(150)` | sí   | —         | Email normalizado en minúsculas      | —                 |
| `notes`      | `text`         | sí   | —         | Notas internas de la clienta         | —                 |
| `active`     | `boolean`      | no   | `true`    | Ficha activa (baja lógica)           | —                 |
| `created_at` | `timestamptz`  | no   | `now()`   | Fecha de creación                    | —                 |
| `updated_at` | `timestamptz`  | no   | `now()`   | Última actualización                 | —                 |

### `user_clients` (base para #6)

- **Migración:** `src/database/migrations/20261220000003-create-user-clients.js`.
- **Descripción:** vínculo entre un usuario con rol `client` y una o varias fichas `clients` de tiendas distintas. No se usa `users.client_id`; un usuario `client` puede tener varias filas apuntando a fichas de tiendas diferentes y una ficha puede vincularse más adelante a una cuenta sin duplicar el registro. La creación de credenciales, el rol `client`, la FK `user_id -> users(id)` y la protección completa de autorización corresponden al issue #6 (`006-autenticacion-usuarios`), que debe añadir esa FK cuando cree `users`.
- **Índices y restricciones:** PK `id`; FK `client_id` -> `clients(id)` con `ON UPDATE CASCADE` y `ON DELETE CASCADE`; `UNIQUE (user_id, client_id)` (`user_clients_user_id_client_id_unique`); índice `user_clients_client_id_idx` sobre `client_id`. La unicidad por tienda para un mismo usuario se valida en aplicación usando `clients.store_id` (issue #6).
- **Relaciones:** `user_clients.client_id` referencia `clients.id`; `user_clients.user_id` se conectará con `users.id` en #6. `clients.id` es el lado referenciado de esta relación.
- **Nota de seguridad:** hasta implementar #6, las rutas `/api/v1/clients` usan una autenticación base que deniega todas las solicitudes con `401` (fail-closed) y no confían en cabeceras del cliente. La política base ya soporta `admin`, `manicurist` (alcance por tienda) y `client` (solo fichas vinculadas; en el detalle solo ve su propio vínculo de usuario), y no expone credenciales ni datos internos. Las `notes` internas solo se exponen y permiten modificar a `admin` globalmente y a `manicurist` dentro de su propia tienda (incluidos roles combinados con `client`); en el resto de accesos se devuelven como `null` y su modificación se rechaza con `403`. Las respuestas de `/api/v1/clients` incluyen `Cache-Control: no-store`.

| Columna      | Tipo SQL      | Nulo | Default   | Descripción                          | Referencia                        |
| ------------ | ------------- | ---- | --------- | ------------------------------------ | --------------------------------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                       | —                                 |
| `user_id`    | `integer`     | no   | —         | Usuario que se vincula               | `users(id)` en issue #6           |
| `client_id`  | `integer`     | no   | —         | Ficha de clienta vinculada           | `clients(id)`                     |
| `created_at` | `timestamptz` | no   | `now()`   | Fecha de creación                    | —                                 |
| `updated_at` | `timestamptz` | no   | `now()`   | Última actualización                 | —                                 |

### `service_categories`

- **Migración:** `src/database/migrations/20261220000004-create-service-categories.js`.
- **Descripción:** catálogo compartido de categorías de servicios de manicura (sin `ENUM`). Las categorías no pertenecen a una tienda concreta; los servicios de cada tienda las referencian. La baja lógica mediante `active = false` conserva el historial.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`service_categories_name_unique`).
- **Relaciones:** `service_categories.id` será referenciado por `services.category_id`.
- **Modelo Sequelize:** `src/models/service-category.model.ts` (`defineServiceCategoryModel`).
- **Seeders:** `src/database/seeders/20261220000006-seed-service-categories.js` inserta de forma idempotente las categorías iniciales propuestas, pendientes de validación con el usuario: `Manicura tradicional`, `Semipermanente`, `Acrílica` y `Pedicura`.

| Columna      | Tipo SQL       | Nulo | Default   | Descripción                          | Referencia        |
| ------------ | -------------- | ---- | --------- | ------------------------------------ | ----------------- |
| `id`         | `integer`      | no   | secuencia | Clave primaria                       | —                 |
| `name`       | `varchar(100)` | no   | —         | Nombre único de la categoría         | —                 |
| `active`     | `boolean`      | no   | `true`    | Categoría activa (baja lógica)       | —                 |
| `created_at` | `timestamptz`  | no   | `now()`   | Fecha de creación                    | —                 |
| `updated_at` | `timestamptz`  | no   | `now()`   | Última actualización                 | —                 |

### `services`

- **Migración:** `src/database/migrations/20261220000005-create-services.js`.
- **Descripción:** catálogo de servicios por tienda. Cada servicio define tienda, categoría, nombre, descripción corta, precio en centavos y duración en minutos. Los servicios con `active = false` no se ofrecen para nuevas citas, pero se conservan para el historial. El precio se almacena en centavos y la duración en minutos.
- **Índices y restricciones:** PK `id`; FK `store_id` -> `stores(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; FK `category_id` -> `service_categories(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; `UNIQUE (store_id, name)` (`services_store_id_name_unique`); `CHECK (price_cents >= 0)` (`services_price_cents_non_negative`); `CHECK (duration_minutes > 0)` (`services_duration_minutes_positive`); índice `services_store_id_active_idx` sobre `(store_id, active)`; índice `services_category_id_idx` sobre `category_id`.
- **Relaciones:** `services.store_id` referencia `stores.id` (tienda dueña del servicio y alcance operativo); `services.category_id` referencia `service_categories.id` (catálogo compartido). `services.id` es referenciado por `appointments.service_id` y `rendered_services.service_id`.
- **Modelo Sequelize:** `src/models/service.model.ts` (`defineServiceModel`). Los campos de API se exponen en camelCase (`storeId`, `categoryId`, `priceCents`, `durationMinutes`) y aceptan alias snake_case en las solicitudes.

| Columna            | Tipo SQL       | Nulo | Default   | Descripción                          | Referencia                |
| ------------------ | -------------- | ---- | --------- | ------------------------------------ | ------------------------- |
| `id`               | `integer`      | no   | secuencia | Clave primaria                       | —                         |
| `store_id`         | `integer`      | no   | —         | Tienda dueña del servicio            | `stores(id)`              |
| `category_id`      | `integer`      | no   | —         | Categoría del servicio               | `service_categories(id)`  |
| `name`             | `varchar(150)` | no   | —         | Nombre único dentro de la tienda     | —                         |
| `description`      | `text`         | sí   | —         | Descripción corta                    | —                         |
| `price_cents`      | `integer`      | no   | —         | Precio en centavos (`>= 0`)          | —                         |
| `duration_minutes` | `integer`      | no   | —         | Duración en minutos (`> 0`)          | —                         |
| `active`           | `boolean`      | no   | `true`    | Servicio activo (baja lógica)        | —                         |
| `created_at`       | `timestamptz`  | no   | `now()`   | Fecha de creación                    | —                         |
| `updated_at`       | `timestamptz`  | no   | `now()`   | Última actualización                 | —                         |

### `appointment_statuses`

- **Migración:** `src/database/migrations/20261220000007-create-appointment-statuses.js`.
- **Descripción:** catálogo de estados de cita (sin `ENUM`). Cada cita referencia un estado mediante `appointments.status_id`.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`appointment_statuses_name_unique`).
- **Modelo Sequelize:** `src/models/appointment-status.model.ts` (`defineAppointmentStatusModel`).
- **Seeders:** `src/database/seeders/20261220000009-seed-appointment-statuses.js` inserta de forma idempotente `requested`, `approved`, `completed`, `cancelled` y `no_show`.

| Columna      | Tipo SQL       | Nulo | Default   | Descripción                       | Referencia |
| ------------ | -------------- | ---- | --------- | --------------------------------- | ---------- |
| `id`         | `integer`      | no   | secuencia | Clave primaria                    | —          |
| `name`       | `varchar(50)`  | no   | —         | Nombre único del estado de cita   | —          |
| `created_at` | `timestamptz`  | no   | `now()`   | Fecha de creación                 | —          |
| `updated_at` | `timestamptz`  | no   | `now()`   | Última actualización              | —          |

### `appointments`

- **Migración:** `src/database/migrations/20261220000008-create-appointments.js`; migración complementaria: `src/database/migrations/20261220000010-add-appointments-approved-check.js`.
- **Descripción:** citas de manicura por tienda. Cada cita referencia una tienda, una ficha de clienta, un servicio, una manicurista asignada, el usuario solicitante y un estado de `appointment_statuses`. La clienta, el servicio y la manicurista deben pertenecer a la misma tienda; esta pertenencia se valida en la capa de aplicación.
- **Índices y restricciones:** PK `id`; FKs `store_id` -> `stores(id)`, `client_id` -> `clients(id)`, `service_id` -> `services(id)` y `status_id` -> `appointment_statuses(id)`, todas con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; `CHECK (ends_at > starts_at)` (`appointments_time_range_check`); `CHECK (approved_by_user_id IS NULL OR approved_by_user_id = manicurist_id)` (`appointments_approved_by_matches_manicurist_check`, añadido por la migración `20261220000010`); índices `appointments_store_id_starts_at_idx` sobre `(store_id, starts_at)`, `appointments_manicurist_id_starts_at_idx` sobre `(manicurist_id, starts_at)`, `appointments_client_id_starts_at_idx` sobre `(client_id, starts_at)` y `appointments_status_id_idx` sobre `status_id`.
- **FKs pendientes de #6:** `manicurist_id`, `requested_by_user_id` y `approved_by_user_id` son columnas `integer` (la última nullable) sin FK a `users` porque la tabla `users` pertenece al issue #6 (`006-autenticacion-usuarios`). #6 debe añadir las FK a `users(id)` y el índice correspondiente cuando cree esa tabla.
- **Relaciones:** `appointments.status_id` referencia `appointment_statuses.id`; `appointments.store_id`, `client_id` y `service_id` referencian `stores.id`, `clients.id` y `services.id` respectivamente. `appointments.id` es referenciado por `rendered_services.appointment_id`. El modelo Sequelize también declara asociaciones `status`, `client` y `service`.
- **Modelo Sequelize:** `src/models/appointment.model.ts` (`defineAppointmentModel`). Los campos de API se exponen en camelCase (`storeId`, `clientId`, `serviceId`, `manicuristId`, `requestedByUserId`, `statusId`, `status`, `approvedAt`, `approvedByUserId`, `startsAt`, `endsAt`, `notes`) y aceptan alias snake_case en las solicitudes.
- **Reglas de negocio y seguridad:**
  - **UTC y duración:** `starts_at` y `ends_at` son `timestamptz`. La API exige ISO-8601 con zona horaria explícita, normaliza a UTC y calcula `ends_at = starts_at + services.duration_minutes`. El filtro `date` y los límites con solo fecha (`from`/`to`) se interpretan como día completo UTC. La tabla `stores` de #7 no incluye zona horaria por tienda; las fechas permanecen en UTC.
  - **Solapamientos:** se rechazan citas que se solapen en la misma tienda y manicurista usando intervalos semiabiertos `[starts_at, ends_at)`, ignorando citas en estado `cancelled`. El repositorio Sequelize ejecuta la comprobación y el alta/actualización en una transacción con bloqueo `pg_advisory_xact_lock(store_id, manicurist_id)` para evitar carreras; en actualizaciones se excluye la propia cita. Un conflicto responde `409` con código `APPOINTMENT_OVERLAP`.
  - **Máquina de estados:** `requested` puede pasar a `approved` solo mediante `POST /api/v1/appointments/:id/approve` (exclusivo de la manicurista asignada: `actor.id = manicurist_id`, rol `manicurist` y misma tienda) y a `cancelled` mediante `reject` o `PATCH .../status`. `approved` puede pasar a `completed`, `cancelled` o `no_show` mediante `PATCH .../status`. `completed`, `cancelled` y `no_show` son terminales. El endpoint genérico de estado no permite aprobar. Transiciones inválidas responden `409 INVALID_STATUS_TRANSITION`; el catálogo inválido responde `400 INVALID_STATUS`.
  - **Origen y aprobación:** una clienta vinculada (`user_clients`/`actor.clientIds`) crea la cita en `requested` sin `approved_at` ni `approved_by_user_id`; el personal (`admin` o `manicurist` de la tienda) la crea en `approved` registrando `approved_at` y `approved_by_user_id = manicurist_id` asignada. `requested_by_user_id` guarda siempre al actor que crea la cita. Para una clienta, la API valida primero que `clientId` esté en `actor.clientIds` y responde `403` uniforme para cualquier ficha no vinculada antes de consultar la ficha o la tienda. La tienda debe existir y estar activa para crear citas nuevas (`400 INVALID_STORE`); las tiendas inactivas no se ofrecen. La restricción `appointments_approved_by_matches_manicurist_check` garantiza que `approved_by_user_id` sea nulo o igual a `manicurist_id`; por eso no se permite cambiar `manicurist_id` en citas `approved` (`409 APPOINTMENT_MANICURIST_LOCKED`).
  - **Directorio de manicuristas:** la pertenencia y el rol de la manicurista se validan mediante el puerto `ManicuristDirectory`. En producción `server.ts` inyecta `FailClosedManicuristDirectory` (siempre `false`) hasta que #6 cree `users`/`user_roles` y cablee la consulta real (`rol manicurist` y `users.store_id = store_id`).
  - **Alcance:** `admin` accede globalmente; `manicurist` solo a su tienda; `client` solo a citas de sus fichas vinculadas (`actor.clientIds`) en cualquiera de sus tiendas. Las citas fuera de alcance se ocultan con `404`; las rutas usan autenticación fail-closed (`401`) hasta #6, `Cache-Control: no-store` y nunca confían en cabeceras de identidad.
  - **Edición:** `PATCH /api/v1/appointments/:id` solo admite a `admin` o a la manicurista actualmente asignada de la tienda (`actor.id = manicurist_id` y misma tienda); otro personal de la tienda recibe `403` y personal de otra tienda `404`. Solo se editan citas `requested`/`approved`, no se permite cambiar `storeId` ni `clientId` (se rechazan como campos desconocidos), no se permite cambiar `manicuristId` en citas `approved` (`409 APPOINTMENT_MANICURIST_LOCKED`) y la actualización envía `expectedStatusId` para detectar cambios concurrentes de estado en transacción. Las citas terminales responden `409 APPOINTMENT_NOT_EDITABLE`.

| Columna                | Tipo SQL       | Nulo | Default   | Descripción                              | Referencia                              |
| ---------------------- | -------------- | ---- | --------- | ---------------------------------------- | --------------------------------------- |
| `id`                   | `integer`      | no   | secuencia | Clave primaria                           | —                                       |
| `store_id`             | `integer`      | no   | —         | Tienda de la cita                        | `stores(id)`                            |
| `client_id`            | `integer`      | no   | —         | Ficha de clienta de la misma tienda      | `clients(id)`                           |
| `service_id`           | `integer`      | no   | —         | Servicio de la misma tienda              | `services(id)`                          |
| `manicurist_id`        | `integer`      | no   | —         | Manicurista asignada (rol `manicurist`)  | `users(id)` en issue #6                 |
| `requested_by_user_id` | `integer`      | no   | —         | Usuario que solicitó o agendó la cita    | `users(id)` en issue #6                 |
| `status_id`            | `integer`      | no   | —         | Estado de la cita                        | `appointment_statuses(id)`              |
| `approved_at`          | `timestamptz`  | sí   | —         | Fecha UTC de aprobación                  | —                                       |
| `approved_by_user_id`  | `integer`      | sí   | —         | Manicurista que aprobó (`manicurist_id`) | `users(id)` en issue #6                 |
| `starts_at`            | `timestamptz`  | no   | —         | Inicio de la cita en UTC                 | —                                       |
| `ends_at`              | `timestamptz`  | no   | —         | Fin calculado en UTC (`> starts_at`)     | —                                       |
| `notes`                | `text`         | sí   | —         | Notas de la cita                         | —                                       |
| `created_at`           | `timestamptz`  | no   | `now()`   | Fecha de creación                        | —                                       |
| `updated_at`           | `timestamptz`  | no   | `now()`   | Última actualización                     | —                                       |

### `payment_statuses`

- **Migración:** `src/database/migrations/20261220000011-create-payment-statuses.js`.
- **Descripción:** catálogo de estados de cobro de un servicio emitido (sin `ENUM`). Cada `rendered_services` referencia un estado mediante `payment_status_id`.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`payment_statuses_name_unique`).
- **Modelo Sequelize:** `src/models/payment-status.model.ts` (`definePaymentStatusModel`). Asociación `PaymentStatus.hasMany(RenderedService)` como `renderedServices`.
- **Seeders:** `src/database/seeders/20261220000015-seed-payment-statuses.js` inserta de forma idempotente `unpaid`, `partial` y `paid`.

| Columna      | Tipo SQL      | Nulo | Default   | Descripción                        | Referencia |
| ------------ | ------------- | ---- | --------- | ---------------------------------- | ---------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                     | —          |
| `name`       | `varchar(50)` | no   | —         | Nombre único del estado de cobro   | —          |
| `created_at` | `timestamptz` | no   | `now()`   | Fecha de creación                  | —          |
| `updated_at` | `timestamptz` | no   | `now()`   | Última actualización               | —          |

### `payment_methods`

- **Migración:** `src/database/migrations/20261220000012-create-payment-methods.js`.
- **Descripción:** catálogo de métodos de pago (sin `ENUM`). Cada `payments` referencia un método mediante `payment_method_id`.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`payment_methods_name_unique`).
- **Modelo Sequelize:** `src/models/payment-method.model.ts` (`definePaymentMethodModel`). Asociación `PaymentMethod.hasMany(Payment)` como `payments`.
- **Seeders:** `src/database/seeders/20261220000016-seed-payment-methods.js` inserta de forma idempotente `cash`, `card` y `transfer`.

| Columna      | Tipo SQL      | Nulo | Default   | Descripción                        | Referencia |
| ------------ | ------------- | ---- | --------- | ---------------------------------- | ---------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                     | —          |
| `name`       | `varchar(50)` | no   | —         | Nombre único del método de pago    | —          |
| `created_at` | `timestamptz` | no   | `now()`   | Fecha de creación                  | —          |
| `updated_at` | `timestamptz` | no   | `now()`   | Última actualización               | —          |

### `rendered_services`

- **Migración:** `src/database/migrations/20261220000013-create-rendered-services.js`.
- **Descripción:** servicios efectivamente emitidos a una clienta en una tienda, opcionalmente asociados a una cita. Guarda un snapshot inmutable de `price_cents` al momento de emitir, el importe pagado acumulado, el estado de cobro y las notas. La pertenencia de clienta, servicio y cita a `store_id` se valida en la capa de aplicación.
- **Índices y restricciones:**
  - PK `id`.
  - FKs con `ON UPDATE CASCADE`: `store_id` -> `stores(id)` `ON DELETE RESTRICT`, `appointment_id` -> `appointments(id)` `ON DELETE SET NULL` (nullable, conserva historial si se elimina la cita), `client_id` -> `clients(id)` `ON DELETE RESTRICT`, `service_id` -> `services(id)` `ON DELETE RESTRICT`, `payment_status_id` -> `payment_statuses(id)` `ON DELETE RESTRICT`.
  - `CHECK (price_cents >= 0)` (`rendered_services_price_cents_non_negative`), `CHECK (paid_amount_cents >= 0)` (`rendered_services_paid_amount_cents_non_negative`), `CHECK (paid_amount_cents <= price_cents)` (`rendered_services_paid_not_above_price_check`).
  - Índices: `rendered_services_store_id_issued_at_idx` (`store_id`, `issued_at`), `rendered_services_client_id_issued_at_idx` (`client_id`, `issued_at`), `rendered_services_appointment_id_idx` (`appointment_id`), `rendered_services_service_id_idx` (`service_id`), `rendered_services_payment_status_id_idx` (`payment_status_id`).
- **Relaciones:** `rendered_services.store_id` -> `stores.id`; `appointment_id` -> `appointments.id`; `client_id` -> `clients.id`; `service_id` -> `services.id`; `payment_status_id` -> `payment_statuses.id`. `rendered_services.id` es referenciado por `payments.rendered_service_id` (`ON DELETE RESTRICT`).
- **Modelo Sequelize:** `src/models/rendered-service.model.ts` (`defineRenderedServiceModel`). Asociaciones `paymentStatus`, `client`, `service`, `appointment` y `payments`. Campos de API en camelCase (`storeId`, `appointmentId`, `clientId`, `serviceId`, `priceCents`, `paidAmountCents`, `paymentStatusId`, `paymentStatus`, `issuedAt`, `notes`) con alias snake_case en solicitudes.
- **Reglas de negocio y transacciones:**
  - **Fechas:** `issued_at` es UTC. La API exige ISO-8601 con zona horaria explícita para `issuedAt`/`issued_at`, normaliza a UTC y usa el instante actual por defecto; rechaza fechas futuras respecto al reloj inyectado y permite fechas pasadas para registrar servicios históricos. Los filtros `date` y `from`/`to` se interpretan como día UTC completo o instantes ISO con zona.
  - **Precio y estado inicial:** el precio no se acepta en el cuerpo de emisión (`priceCents`/`price_cents` se rechazan como campos desconocidos): se toma siempre de `services.price_cents`, se valida `>= 0` y queda como snapshot inmutable del precio cobrado aunque el catálogo cambie después. Importes estrictamente enteros en centavos (`>= 0`). El pago inicial opcional (`paidAmountCents`, default `0`) exige `paymentMethodId` válido si es mayor que cero y no puede exceder el precio. Estado calculado por importe pagado: `paid_amount_cents >= price_cents -> paid` (incluido `0/0`), `paid_amount_cents = 0` con `price_cents > 0 -> unpaid`, y `partial` en el resto.
  - **Emisión transaccional:** la creación del servicio emitido y el registro del pago inicial se ejecutan en la misma transacción de Sequelize; un fallo revierte ambos. Si hay `appointmentId`, la cita debe existir, pertenecer a la misma tienda y a la misma clienta; cualquier cita inexistente, de otra tienda o de otra clienta responde el mismo error genérico `400 INVALID_APPOINTMENT` (`appointmentId is not valid for storeId and clientId`) sin distinguir el motivo. No se exige que su `service_id` coincida, ya que pueden emitirse servicios adicionales para una cita. La clienta y el servicio deben estar activos y pertenecer a la tienda.
  - **Pagos y consistencia:** `POST /api/v1/rendered-services/:id/payments` bloquea la fila del servicio emitido (`SELECT ... FOR UPDATE` dentro de transacción), rechaza el pago si `paid_amount_cents + amount_cents > price_cents` (`409 PAYMENT_EXCEEDS_BALANCE`), inserta el pago y actualiza `paid_amount_cents` y `payment_status_id` según el nuevo total (`unpaid`/`partial`/`paid`). `paid_at` por defecto es el instante actual UTC, rechaza fechas futuras y normaliza zonas horarias. Los pagos son inmutables: no existen endpoints de actualización ni borrado.
  - **Alcance y seguridad:** `admin` accede globalmente; `manicurist` solo a su tienda (filtrar otra tienda responde `403`); `client` solo lectura de sus fichas vinculadas (`actor.clientIds`) y no puede emitir ni registrar pagos (`403`). Registros fuera de alcance se ocultan con `404`. Las `notes` internas de `rendered_services` solo se exponen a quien tiene acceso staff a la tienda del registro (`canManageStore` evaluado por registro): para `client` y para registros de otra tienda en alcances combinados se devuelven como `null` en listado y detalle. La búsqueda `search`/`q` sobre notas solo se permite a `admin` o a `manicurist` con alcance restringido únicamente a su tienda (sin `unionScope` con fichas `client` de otras tiendas); `client` solo o alcance combinado con `unionScope` recibe `403`. Las rutas usan autenticación fail-closed (`401`) hasta #6 y `Cache-Control: no-store`.
  - **Listado:** filtros por `storeId`/`store_id`, `clientId`/`client_id`, `appointmentId`/`appointment_id`, `serviceId`/`service_id`, `paymentStatusId`/`payment_status_id` (alias `statusId`/`status_id`) o nombre `status`, rango `date` o `from`/`to`, `search`/`q` sobre notas y `unpaid`/`pending` (true = `paid_amount_cents < price_cents`, false = `paid_amount_cents >= price_cents`). Los filtros de estado se validan antes de devolver un listado vacío por alcance sin vínculos. Incluye `paymentStatus` y montos en cada fila.

| Columna            | Tipo SQL      | Nulo | Default   | Descripción                                | Referencia                |
| ------------------ | ------------- | ---- | --------- | ------------------------------------------ | ------------------------- |
| `id`               | `integer`     | no   | secuencia | Clave primaria                             | —                         |
| `store_id`         | `integer`     | no   | —         | Tienda dueña del servicio emitido          | `stores(id)`              |
| `appointment_id`   | `integer`     | sí   | —         | Cita asociada (misma tienda y clienta)     | `appointments(id)`        |
| `client_id`        | `integer`     | no   | —         | Ficha de clienta de la misma tienda        | `clients(id)`             |
| `service_id`       | `integer`     | no   | —         | Servicio de catálogo de la misma tienda    | `services(id)`            |
| `price_cents`      | `integer`     | no   | —         | Snapshot del precio cobrado (`>= 0`)       | —                         |
| `paid_amount_cents`| `integer`     | no   | `0`       | Importe pagado acumulado (`>= 0`, `<= price_cents`) | —               |
| `payment_status_id`| `integer`     | no   | —         | Estado de cobro                            | `payment_statuses(id)`    |
| `issued_at`        | `timestamptz` | no   | —         | Fecha de emisión en UTC                    | —                         |
| `notes`            | `text`        | sí   | —         | Notas del servicio emitido                 | —                         |
| `created_at`       | `timestamptz` | no   | `now()`   | Fecha de creación                          | —                         |
| `updated_at`       | `timestamptz` | no   | `now()`   | Última actualización                       | —                         |

### `payments`

- **Migración:** `src/database/migrations/20261220000014-create-payments.js`.
- **Descripción:** pagos aplicados a un servicio emitido. Son inmutables a través de la API: no hay endpoints de actualización ni eliminación; las correcciones requieren un flujo explícito auditado.
- **Índices y restricciones:** PK `id`; FK `rendered_service_id` -> `rendered_services(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; FK `payment_method_id` -> `payment_methods(id)` con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; `CHECK (amount_cents > 0)` (`payments_amount_cents_positive`); índice `payments_rendered_service_id_paid_at_idx` (`rendered_service_id`, `paid_at`) e índice `payments_payment_method_id_idx` (`payment_method_id`).
- **Relaciones:** `payments.rendered_service_id` referencia `rendered_services.id`; `payments.payment_method_id` referencia `payment_methods.id`. El modelo declara asociaciones `paymentMethod` y `renderedService`; `RenderedService.hasMany(Payment)` como `payments`.
- **Modelo Sequelize:** `src/models/payment.model.ts` (`definePaymentModel`). Campos de API en camelCase (`renderedServiceId`, `amountCents`, `paymentMethodId`, `paymentMethod`, `paidAt`).

| Columna             | Tipo SQL      | Nulo | Default   | Descripción                          | Referencia                 |
| ------------------- | ------------- | ---- | --------- | ------------------------------------ | -------------------------- |
| `id`                | `integer`     | no   | secuencia | Clave primaria                       | —                          |
| `rendered_service_id`| `integer`    | no   | —         | Servicio emitido al que se aplica    | `rendered_services(id)`    |
| `amount_cents`      | `integer`     | no   | —         | Importe del pago en centavos (`> 0`) | —                          |
| `payment_method_id` | `integer`     | no   | —         | Método de pago                       | `payment_methods(id)`      |
| `paid_at`           | `timestamptz` | no   | —         | Fecha del pago en UTC                | —                          |
| `created_at`        | `timestamptz` | no   | `now()`   | Fecha de creación                    | —                          |
| `updated_at`        | `timestamptz` | no   | `now()`   | Última actualización                 | —                          |

### Nota de seguridad del catálogo

- Las rutas `/api/v1/service-categories` y `/api/v1/services` usan autenticación fail-closed (`401`) hasta el issue #6 y no confían en cabeceras de identidad.
- La lectura autenticada queda disponible para `admin`, `manicurist` y `client`; respuesta con `Cache-Control: no-store`.
- Las categorías son catálogo compartido: solo `admin` puede crearlas, actualizarlas o darlas de baja. Los servicios pueden ser gestionados por `admin` globalmente y por `manicurist` únicamente en su tienda; `client` no tiene escritura. El listado de servicios por defecto muestra solo activos; los inactivos solo son visibles/consultables para staff (`admin` o `manicurist`), mientras que `client` recibe `403` si intenta filtrar inactivos y `404` al consultar un registro inactivo.
