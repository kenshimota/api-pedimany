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

Aún no existen tablas de dominio; este issue solo deja la infraestructura de migraciones y seeders. Las tablas se documentarán aquí a medida que se creen.
