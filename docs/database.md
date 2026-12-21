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
- **Migraciones:** `src/database/migrations/20261220000001-create-stores-dependency.js` (tabla base); `src/database/migrations/20261220000025-add-store-verification-fields.js` amplía la verificación.
- **Descripción:** entidad raíz del negocio multi-tienda. Cada tienda agrupa clientas, servicios, citas, servicios emitidos y usuarios/manicuristas con `store_id`. La baja lógica mediante `active = false` conserva el historial; las tiendas inactivas no se ofrecen a clientas ni aceptan nuevas citas (`400 INVALID_STORE`). La verificación es independiente de `active`: toda tienda nace `unverified` con `verified_at`/`verified_by_user_id` nulos y puede operar normalmente; solo un `super_admin` la cambia y cada transición queda auditada. No usa `ENUM`.
- **Índices y restricciones:** PK `id`; FKs `verification_status_id` -> `store_verification_statuses(id)` (NOT NULL, default `unverified`) y `verified_by_user_id` -> `users(id)` (nullable, debe ser `super_admin` activo validado en aplicación), `ON UPDATE CASCADE`/`ON DELETE RESTRICT`; índice `stores_verification_status_id_active_idx` (`verification_status_id`, `active`). No hay claves únicas ni checks sobre `name`/`address`/`phone`; las validaciones se aplican en aplicación.
- **Relaciones:** `stores.id` es referenciado por `clients.store_id`, `services.store_id`, `appointments.store_id`, `rendered_services.store_id`, `users.store_id` y `store_verification_events.store_id`; una tienda pertenece a un estado de `store_verification_statuses`.
- **Modelo Sequelize:** `src/models/store.model.ts` (`defineStoreModel`). Campos de API en camelCase (`id`, `name`, `address`, `phone`, `active`, `verificationStatusId`, `verifiedAt`, `verifiedByUserId`, `verificationNotes`, `createdAt`, `updatedAt`); las respuestas usan `verificationStatus` (`verified`/`unverified`).
- **Reglas de negocio y seguridad:** ver [database-business-rules.md](./database-business-rules.md).
| Columna      | Tipo SQL        | Nulo | Default     | Descripción              | Referencia     |
| ------------ | --------------- | ---- | ----------- | ------------------------ | -------------- |
| `id`         | `integer`       | no   | secuencia   | Clave primaria           | —              |
| `name`       | `varchar(150)`  | no   | —           | Nombre de la tienda      | —              |
| `address`    | `text`          | sí   | —           | Dirección                | —              |
| `phone`      | `varchar(30)`   | sí   | —           | Teléfono de contacto     | —              |
| `active`     | `boolean`       | no   | `true`      | Tienda activa            | —              |
| `verification_status_id` | `integer` | no | `unverified` | Estado de verificación | `store_verification_statuses(id)` |
| `verified_at` | `timestamptz`   | sí   | —           | Fecha UTC de verificación | —             |
| `verified_by_user_id` | `integer` | sí | —           | `super_admin` que verificó | `users(id)`  |
| `verification_notes` | `text`    | sí   | —           | Notas internas de verificación | —        |
| `created_at` | `timestamptz`   | no   | `now()`     | Fecha de creación        | —              |
| `updated_at` | `timestamptz`   | no   | `now()`     | Última actualización     | —              |
### `store_verification_statuses`
- **Migración:** `src/database/migrations/20261220000024-create-store-verification-statuses.js`.
- **Descripción:** catálogo de estados de verificación de tiendas (sin `ENUM`): `unverified` y `verified`; referenciado por `stores.verification_status_id` y `store_verification_events.verification_status_id`.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`store_verification_statuses_name_unique`).
- **Seeders:** `src/database/seeders/20261220000027-seed-store-verification-statuses.js` inserta `unverified` y `verified` de forma idempotente; la migración 25 también los asegura para backfill de tiendas existentes.
- **Modelo Sequelize:** `src/models/store-verification-status.model.ts` (`defineStoreVerificationStatusModel`). Asociaciones `stores` y eventos.
| Columna      | Tipo SQL      | Nulo | Default | Descripción                      | Referencia |
| ------------ | ------------- | ---- | ------- | -------------------------------- | ---------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                 | —          |
| `name`       | `varchar(50)` | no   | —       | Nombre único del estado           | —          |
| `created_at` | `timestamptz` | no   | `now()` | Fecha de creación                | —          |
| `updated_at` | `timestamptz` | no   | `now()` | Última actualización             | —          |
### `store_verification_events`
- **Migración:** `src/database/migrations/20261220000026-create-store-verification-events.js`.
- **Descripción:** historial append-only de cambios de verificación; solo inserción, nunca se actualiza ni elimina, y la baja de verificación conserva la tienda y su historial. Cada evento pertenece a una tienda, un estado y el `super_admin` que ejecutó el cambio; no tiene `updated_at`.
- **Índices y restricciones:** PK `id`; FKs `store_id` -> `stores(id)`, `verification_status_id` -> `store_verification_statuses(id)` y `changed_by_user_id` -> `users(id)` con `ON UPDATE CASCADE`/`ON DELETE RESTRICT`; índice `store_verification_events_store_id_created_at_idx` (`store_id`, `created_at`).
- **Modelo Sequelize:** `src/models/store-verification-event.model.ts` (`defineStoreVerificationEventModel`). Campos API camelCase (`storeId`, `verificationStatus`, `changedByUserId`, `notes`, `createdAt`).
| Columna      | Tipo SQL      | Nulo | Default | Descripción                          | Referencia |
| ------------ | ------------- | ---- | ------- | ------------------------------------ | ---------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                     | —          |
| `store_id`   | `integer`     | no   | —       | Tienda verificada/cambiada           | `stores(id)` |
| `verification_status_id` | `integer` | no | — | Estado resultante del cambio        | `store_verification_statuses(id)` |
| `changed_by_user_id` | `integer` | no | — | `super_admin` que ejecutó el cambio | `users(id)` |
| `notes`      | `text`        | sí   | —       | Notas de la transición               | —          |
| `created_at` | `timestamptz` | no   | `now()` | Fecha de creación del evento         | —          |
### `roles`
- **Migración:** `src/database/migrations/20261220000017-create-roles.js`.
- **Descripción:** catálogo de roles del sistema (sin `ENUM`). Un usuario puede tener varios roles mediante `user_roles`; no existe `users.role_id`. El rol `super_admin` es de plataforma y no puede ser creado ni asignado por un `admin` de tienda ni mediante auto-registro.
- **Índices y restricciones:** PK `id`; `UNIQUE (name)` (`roles_name_unique`).
- **Seeders:** `src/database/seeders/20261220000023-seed-roles.js` inserta de forma idempotente `admin`, `manicurist`, `client` y `super_admin`.
- **Modelo Sequelize:** `src/models/role.model.ts` (`defineRoleModel`).
| Columna      | Tipo SQL      | Nulo | Default | Descripción                      | Referencia |
| ------------ | ------------- | ---- | ------- | -------------------------------- | ---------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                 | —          |
| `name`       | `varchar(50)` | no   | —       | Nombre único del rol             | —          |
| `created_at` | `timestamptz` | no   | `now()` | Fecha de creación                | —          |
| `updated_at` | `timestamptz` | no   | `now()` | Última actualización             | —          |
### `users`
- **Migración:** `src/database/migrations/20261220000018-create-users.js`.
- **Descripción:** cuentas de acceso del personal y de clientas. `store_id` es nullable: obligatorio para `manicurist`, prohibido para `client` y opcional para `admin`; `client` y `manicurist` no se combinan. `active = false` es la baja lógica; la fila nunca se borra físicamente para conservar citas, aprobaciones y servicios emitidos.
- **Índices y restricciones:** PK `id`; FK `store_id` -> `stores(id)` `ON UPDATE CASCADE` `ON DELETE RESTRICT`; `UNIQUE (email)` (`users_email_unique`); índice `users_store_id_idx` (`store_id`). `password_hash` guarda bcrypt y nunca se devuelve en respuestas ni logs.
- **Relaciones:** `users.store_id` -> `stores.id`; `users.id` es referenciado por `user_roles.user_id`, `user_clients.user_id`, `user_sessions.user_id` y por `appointments.manicurist_id`, `appointments.requested_by_user_id` y `appointments.approved_by_user_id`. No existe `users.client_id`.
- **Modelo Sequelize:** `src/models/user.model.ts` (`defineUserModel`). Asociaciones `store`, `userRoles`, `sessions` y `clientLinks`.
| Columna         | Tipo SQL       | Nulo | Default | Descripción                              | Referencia      |
| --------------- | -------------- | ---- | ------- | ---------------------------------------- | --------------- |
| `id`            | `integer`      | no   | secuencia | Clave primaria                         | —               |
| `store_id`      | `integer`      | sí   | —       | Tienda asignada (reglas por rol)         | `stores(id)`    |
| `full_name`     | `varchar(150)` | no   | —       | Nombre completo normalizado              | —               |
| `email`         | `varchar(150)` | no   | —       | Email normalizado en minúsculas, único   | —               |
| `password_hash` | `varchar(255)` | no   | —       | Hash bcrypt de la contraseña             | —               |
| `active`        | `boolean`      | no   | `true`  | Cuenta activa (baja lógica)              | —               |
| `created_at`    | `timestamptz`  | no   | `now()` | Fecha de creación                        | —               |
| `updated_at`    | `timestamptz`  | no   | `now()` | Última actualización                     | —               |
### `user_roles`
- **Migración:** `src/database/migrations/20261220000019-create-user-roles.js`.
- **Descripción:** vínculo usuario <-> rol que permite roles múltiples (por ejemplo `admin` + `manicurist`). Validado en aplicación: todo usuario tiene al menos un rol y sin duplicados.
- **Índices y restricciones:** PK `id`; FKs `user_id` -> `users(id)` y `role_id` -> `roles(id)` con `ON UPDATE CASCADE` `ON DELETE CASCADE`; `UNIQUE (user_id, role_id)` (`user_roles_user_id_role_id_unique`); índice `user_roles_role_id_idx` (`role_id`).
- **Relaciones:** `user_roles.user_id` -> `users.id`; `user_roles.role_id` -> `roles.id`. Los permisos efectivos del actor son la unión de roles resueltos desde esta tabla en cada request autenticada.
- **Modelo Sequelize:** `src/models/user-role.model.ts` (`defineUserRoleModel`).
| Columna      | Tipo SQL      | Nulo | Default | Descripción         | Referencia   |
| ------------ | ------------- | ---- | ------- | ------------------- | ------------ |
| `id`         | `integer`     | no   | secuencia | Clave primaria    | —            |
| `user_id`    | `integer`     | no   | —       | Usuario             | `users(id)`  |
| `role_id`    | `integer`     | no   | —       | Rol asignado        | `roles(id)`  |
| `created_at` | `timestamptz` | no   | `now()` | Fecha de creación   | —            |
| `updated_at` | `timestamptz` | no   | `now()` | Última actualización| —            |
### `user_sessions`
- **Migración:** `src/database/migrations/20261220000021-create-user-sessions.js`.
- **Descripción:** sesiones de autenticación bearer opacas. El token aleatorio solo se entrega al cliente al hacer login; la base guarda únicamente su hash SHA-256 (`token_hash`). `expires_at` limita la vigencia (por defecto 12 h, configurable con `AUTH_SESSION_TTL_MINUTES`) y `revoked_at` soporta logout, baja lógica y reseteo de contraseña.
- **Índices y restricciones:** PK `id`; FK `user_id` -> `users(id)` `ON UPDATE CASCADE` `ON DELETE CASCADE`; `UNIQUE (token_hash)` (`user_sessions_token_hash_unique`); índice `user_sessions_user_id_idx` (`user_id`).
- **Relaciones:** `user_sessions.user_id` -> `users.id`. El middleware de autenticación rechaza con `401` sesiones ausentes, revocadas, expiradas o de usuarios inactivos.
- **Modelo Sequelize:** `src/models/user-session.model.ts` (`defineUserSessionModel`).
| Columna      | Tipo SQL      | Nulo | Default | Descripción                          | Referencia  |
| ------------ | ------------- | ---- | ------- | ------------------------------------ | ----------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                     | —           |
| `user_id`    | `integer`     | no   | —       | Usuario dueño de la sesión           | `users(id)` |
| `token_hash` | `varchar(64)` | no   | —       | SHA-256 del token bearer (único)     | —           |
| `expires_at` | `timestamptz` | no   | —       | Expiración de la sesión              | —           |
| `revoked_at` | `timestamptz` | sí   | —       | Revocación por logout/baja/reseteo   | —           |
| `created_at` | `timestamptz` | no   | `now()` | Fecha de creación                    | —           |
| `updated_at` | `timestamptz` | no   | `now()` | Última actualización                 | —           |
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
### `user_clients`
- **Migraciones:** `src/database/migrations/20261220000003-create-user-clients.js` (tabla base de #2); `src/database/migrations/20261220000020-add-user-clients-user-fk.js` añade la FK `user_id -> users(id)` sin recrear la tabla.
- **Descripción:** vínculo entre un usuario con rol `client` y una o varias fichas `clients` de tiendas distintas. No se usa `users.client_id`; un usuario `client` puede tener varias filas apuntando a fichas de tiendas diferentes. La aplicación valida que un mismo usuario no tenga dos fichas de la misma tienda y que los vínculos solo se asignen a usuarios con rol `client`.
- **Índices y restricciones:** PK `id`; FK `user_id` -> `users(id)` y FK `client_id` -> `clients(id)`, ambas con `ON UPDATE CASCADE` y `ON DELETE CASCADE`; `UNIQUE (user_id, client_id)` (`user_clients_user_id_client_id_unique`); índice `user_clients_client_id_idx` sobre `client_id`.
- **Relaciones:** `user_clients.user_id` -> `users.id`; `user_clients.client_id` -> `clients.id`, que determina la tienda mediante `clients.store_id`. `GET /api/v1/auth/me` expone los vínculos del actor y `GET /api/v1/auth/clients` sus fichas vinculadas sin notas internas.
- **Nota de seguridad:** `/api/v1/clients` usa el middleware real de autenticación bearer y rechaza con `401` sin sesión válida; soporta `admin`, `manicurist` (alcance por tienda) y `client` (solo fichas vinculadas; en el detalle solo ve su propio vínculo de usuario), sin exponer credenciales ni datos internos. Las `notes` internas solo se exponen y permiten modificar a `admin` globalmente y a `manicurist` dentro de su propia tienda (incluidos roles combinados con `client`); en el resto de accesos se devuelven como `null` y su modificación se rechaza con `403`. Las respuestas incluyen `Cache-Control: no-store`.
| Columna      | Tipo SQL      | Nulo | Default   | Descripción                          | Referencia                        |
| ------------ | ------------- | ---- | --------- | ------------------------------------ | --------------------------------- |
| `id`         | `integer`     | no   | secuencia | Clave primaria                       | —                                 |
| `user_id`    | `integer`     | no   | —         | Usuario que se vincula               | `users(id)`                       |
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
- **Migraciones:** `src/database/migrations/20261220000008-create-appointments.js` (tabla base); `20261220000010-add-appointments-approved-check.js` (check de aprobador); `20261220000022-add-appointments-user-fks.js` (FKs e índices a `users`).
- **Descripción:** citas de manicura por tienda. Cada cita referencia una tienda, una ficha de clienta, un servicio, una manicurista asignada, el usuario solicitante y un estado de `appointment_statuses`. La clienta, el servicio y la manicurista deben pertenecer a la misma tienda; esta pertenencia se valida en la capa de aplicación.
- **Índices y restricciones:** PK `id`; FKs `store_id` -> `stores(id)`, `client_id` -> `clients(id)`, `service_id` -> `services(id)`, `status_id` -> `appointment_statuses(id)`, `manicurist_id` -> `users(id)`, `requested_by_user_id` -> `users(id)` y `approved_by_user_id` -> `users(id)` (nullable), todas con `ON UPDATE CASCADE` y `ON DELETE RESTRICT`; `CHECK (ends_at > starts_at)` (`appointments_time_range_check`); `CHECK (approved_by_user_id IS NULL OR approved_by_user_id = manicurist_id)` (`appointments_approved_by_matches_manicurist_check`); índices `appointments_store_id_starts_at_idx` (`store_id`, `starts_at`), `appointments_manicurist_id_starts_at_idx` (`manicurist_id`, `starts_at`), `appointments_client_id_starts_at_idx` (`client_id`, `starts_at`), `appointments_status_id_idx` (`status_id`), `appointments_requested_by_user_id_idx` y `appointments_approved_by_user_id_idx`.
- **Relaciones:** `appointments.status_id` -> `appointment_statuses.id`; `store_id`, `client_id` y `service_id` referencian `stores.id`, `clients.id` y `services.id`; `manicurist_id`, `requested_by_user_id` y `approved_by_user_id` referencian `users.id`. `appointments.id` es referenciado por `rendered_services.appointment_id`. El modelo Sequelize declara asociaciones `status`, `client` y `service`.
- **Modelo Sequelize:** `src/models/appointment.model.ts` (`defineAppointmentModel`). Los campos de API se exponen en camelCase (`storeId`, `clientId`, `serviceId`, `manicuristId`, `requestedByUserId`, `statusId`, `status`, `approvedAt`, `approvedByUserId`, `startsAt`, `endsAt`, `notes`) y aceptan alias snake_case en las solicitudes.
- **Reglas de negocio y seguridad:** ver [database-business-rules.md](./database-business-rules.md).
| Columna                | Tipo SQL       | Nulo | Default   | Descripción                              | Referencia                              |
| ---------------------- | -------------- | ---- | --------- | ---------------------------------------- | --------------------------------------- |
| `id`                   | `integer`      | no   | secuencia | Clave primaria                           | —                                       |
| `store_id`             | `integer`      | no   | —         | Tienda de la cita                        | `stores(id)`                            |
| `client_id`            | `integer`      | no   | —         | Ficha de clienta de la misma tienda      | `clients(id)`                           |
| `service_id`           | `integer`      | no   | —         | Servicio de la misma tienda              | `services(id)`                          |
| `manicurist_id`        | `integer`      | no   | —         | Manicurista asignada (rol `manicurist`)  | `users(id)`                             |
| `requested_by_user_id` | `integer`      | no   | —         | Usuario que solicitó o agendó la cita    | `users(id)`                             |
| `status_id`            | `integer`      | no   | —         | Estado de la cita                        | `appointment_statuses(id)`              |
| `approved_at`          | `timestamptz`  | sí   | —         | Fecha UTC de aprobación                  | —                                       |
| `approved_by_user_id`  | `integer`      | sí   | —         | Manicurista que aprobó (`manicurist_id`) | `users(id)`                             |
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
  - **Alcance y seguridad:** `admin` accede globalmente; `manicurist` solo a su tienda (filtrar otra tienda responde `403`); `client` solo lectura de sus fichas vinculadas (`actor.clientIds`) y no puede emitir ni registrar pagos (`403`). Registros fuera de alcance se ocultan con `404`. Las `notes` internas de `rendered_services` solo se exponen a quien tiene acceso staff a la tienda del registro (`canManageStore` evaluado por registro): para `client` y para registros de otra tienda en alcances combinados se devuelven como `null` en listado y detalle. La búsqueda `search`/`q` sobre notas solo se permite a `admin` o a `manicurist` con alcance restringido únicamente a su tienda (sin `unionScope` con fichas `client` de otras tiendas); `client` solo o alcance combinado con `unionScope` recibe `403`. Las rutas usan el middleware real de autenticación bearer (`401` sin sesión válida) y `Cache-Control: no-store`.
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
