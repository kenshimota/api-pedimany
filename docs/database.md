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

### `stores` (dependencia mínima de #7)

- **Migración:** `src/database/migrations/20261220000001-create-stores-dependency.js`.
- **Descripción:** tabla mínima requerida por la FK `clients.store_id`. El CRUD `/api/v1/stores`, su documentación completa y el resto de su alcance corresponden al issue #7 (tiendas), que debe reutilizar o ampliar esta base sin recrearla.
- **Índices y restricciones:** PK `id`.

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
- **Relaciones:** `clients.store_id` referencia `stores.id`. `clients.id` será referenciado por `appointments.client_id` (issue #4), `rendered_services.client_id` (issue #5) y `user_clients.client_id` (issue #6). La baja lógica mediante `active = false` conserva el historial de citas y servicios.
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
- **Relaciones:** `services.store_id` referencia `stores.id` (tienda dueña del servicio y alcance operativo); `services.category_id` referencia `service_categories.id` (catálogo compartido). `services.id` será referenciado por las citas y servicios emitidos de los issues #4 y #5.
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
- **Relaciones:** `appointments.status_id` referencia `appointment_statuses.id`; `appointments.store_id`, `client_id` y `service_id` referencian `stores.id`, `clients.id` y `services.id` respectivamente. `appointments.id` será referenciado por `rendered_services.appointment_id` (issue #5). El modelo Sequelize también declara asociaciones `status`, `client` y `service`.
- **Modelo Sequelize:** `src/models/appointment.model.ts` (`defineAppointmentModel`). Los campos de API se exponen en camelCase (`storeId`, `clientId`, `serviceId`, `manicuristId`, `requestedByUserId`, `statusId`, `status`, `approvedAt`, `approvedByUserId`, `startsAt`, `endsAt`, `notes`) y aceptan alias snake_case en las solicitudes.
- **Reglas de negocio y seguridad:**
  - **UTC y duración:** `starts_at` y `ends_at` son `timestamptz`. La API exige ISO-8601 con zona horaria explícita, normaliza a UTC y calcula `ends_at = starts_at + services.duration_minutes`. El filtro `date` y los límites con solo fecha (`from`/`to`) se interpretan como día UTC completo. La zona horaria configurable por tienda queda pendiente del issue #7 (tiendas); #7 debe definirla y ajustar la interpretación de fechas.
  - **Solapamientos:** se rechazan citas que se solapen en la misma tienda y manicurista usando intervalos semiabiertos `[starts_at, ends_at)`, ignorando citas en estado `cancelled`. El repositorio Sequelize ejecuta la comprobación y el alta/actualización en una transacción con bloqueo `pg_advisory_xact_lock(store_id, manicurist_id)` para evitar carreras; en actualizaciones se excluye la propia cita. Un conflicto responde `409` con código `APPOINTMENT_OVERLAP`.
  - **Máquina de estados:** `requested` puede pasar a `approved` solo mediante `POST /api/v1/appointments/:id/approve` (exclusivo de la manicurista asignada: `actor.id = manicurist_id`, rol `manicurist` y misma tienda) y a `cancelled` mediante `reject` o `PATCH .../status`. `approved` puede pasar a `completed`, `cancelled` o `no_show` mediante `PATCH .../status`. `completed`, `cancelled` y `no_show` son terminales. El endpoint genérico de estado no permite aprobar. Transiciones inválidas responden `409 INVALID_STATUS_TRANSITION`; el catálogo inválido responde `400 INVALID_STATUS`.
  - **Origen y aprobación:** una clienta vinculada (`user_clients`/`actor.clientIds`) crea la cita en `requested` sin `approved_at` ni `approved_by_user_id`; el personal (`admin` o `manicurist` de la tienda) la crea en `approved` registrando `approved_at` y `approved_by_user_id = manicurist_id` asignada. `requested_by_user_id` guarda siempre al actor que crea la cita. Para una clienta, la API valida primero que `clientId` esté en `actor.clientIds` y responde `403` uniforme para cualquier ficha no vinculada antes de consultar la ficha o la tienda. La restricción `appointments_approved_by_matches_manicurist_check` garantiza que `approved_by_user_id` sea nulo o igual a `manicurist_id`; por eso no se permite cambiar `manicurist_id` en citas `approved` (`409 APPOINTMENT_MANICURIST_LOCKED`).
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

### Nota de seguridad del catálogo

- Las rutas `/api/v1/service-categories` y `/api/v1/services` usan autenticación fail-closed (`401`) hasta el issue #6 y no confían en cabeceras de identidad.
- La lectura autenticada queda disponible para `admin`, `manicurist` y `client`; respuesta con `Cache-Control: no-store`.
- Las categorías son catálogo compartido: solo `admin` puede crearlas, actualizarlas o darlas de baja. Los servicios pueden ser gestionados por `admin` globalmente y por `manicurist` únicamente en su tienda; `client` no tiene escritura. El listado de servicios por defecto muestra solo activos; los inactivos solo son visibles/consultables para staff (`admin` o `manicurist`), mientras que `client` recibe `403` si intenta filtrar inactivos y `404` al consultar un registro inactivo.
