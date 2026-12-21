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

### Nota de seguridad del catálogo

- Las rutas `/api/v1/service-categories` y `/api/v1/services` usan autenticación fail-closed (`401`) hasta el issue #6 y no confían en cabeceras de identidad.
- La lectura autenticada queda disponible para `admin`, `manicurist` y `client`; respuesta con `Cache-Control: no-store`.
- Las categorías son catálogo compartido: solo `admin` puede crearlas, actualizarlas o darlas de baja. Los servicios pueden ser gestionados por `admin` globalmente y por `manicurist` únicamente en su tienda; `client` no tiene escritura. El listado de servicios por defecto muestra solo activos; los inactivos solo son visibles/consultables para staff (`admin` o `manicurist`), mientras que `client` recibe `403` si intenta filtrar inactivos y `404` al consultar un registro inactivo.
