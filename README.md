# api-pedimany

API TypeScript con Express, Sequelize y PostgreSQL para agendar citas de manicura, gestionar clientas y registrar servicios emitidos con su estado de cobro.

## Requisitos

- Node.js 20 o superior
- PostgreSQL accesible

## Configuración

1. Instalar dependencias:

   ```bash
   npm install
   ```

2. Crear `.env` a partir de `.env.example` y completar credenciales locales (nunca versionar `.env`):

   ```bash
   cp .env.example .env
   ```

   Se debe configurar `DATABASE_URL` o las variables `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`.

3. Ejecutar migraciones cuando existan:

   ```bash
   npm run db:migrate
   ```

4. Iniciar en desarrollo:

   ```bash
   npm run dev
   ```

## Endpoints iniciales

- `GET /api/v1/health`: responde `200` con `{ "status": "ok", "database": "connected" }` cuando PostgreSQL responde; `503` con estado `degraded` y `database: "disconnected"` si no está disponible.
- CRUD de clientas bajo `/api/v1/clients` (requiere autenticación; ver nota de seguridad):
  - `POST /api/v1/clients`: crea una clienta en una tienda (`storeId`/`store_id`, `fullName`/`full_name`, `phone`, `email`, `notes`).
  - `GET /api/v1/clients`: lista con filtros `storeId`/`store_id`, `search`/`q`, `active`, `page` y `pageSize`/`page_size`.
  - `GET /api/v1/clients/:id`: detalle con vínculos `userLinks` (`id`, `userId`).
  - `PATCH /api/v1/clients/:id`: actualiza nombre, teléfono, email o notas.
  - `DELETE /api/v1/clients/:id`: baja lógica (`active: false`) conservando historial.
- Las respuestas de error usan `{ "error": { "code", "message" } }`; los duplicados de teléfono/email en una tienda responden `409` con código específico.
- **Autenticación base:** hasta el issue #6, el middleware de `/api/v1/clients` deniega todas las solicitudes con `401` (fail-closed); no se confía en cabeceras de identidad. La política base ya contempla `admin`, `manicurist` acotado a su tienda y `client` limitado a sus fichas vinculadas.

## Scripts

| Comando                                     | Descripción                                         |
| ------------------------------------------- | --------------------------------------------------- |
| `npm run dev`                               | Servidor en modo watch con `tsx`.                   |
| `npm run build`                             | Compila TypeScript a `dist/`.                       |
| `npm start`                                 | Ejecuta el servidor compilado.                      |
| `npm run typecheck`                         | Verifica tipos de `src/` y `tests/`.                |
| `npm test`                                  | Ejecuta las pruebas con el runner de Node.          |
| `npm run format` / `npm run format:check`   | Formatea o verifica solo archivos `*.ts` con Prettier. |
| `npm run check:enums`                       | Falla si detecta uso de `ENUM` en código o migraciones. |
| `npm run verify`                            | Ejecuta typecheck, check de enums, formato, tests y build. |
| `npm run db:migrate` / `npm run db:migrate:undo` | Aplica o revierte migraciones con Sequelize CLI. |
| `npm run db:seed` / `npm run db:seed:undo`  | Ejecuta o revierte seeders con Sequelize CLI.       |

## Estructura

- `src/app.ts`: configuración de Express (helmet, CORS, límites de payload, rutas y errores).
- `src/server.ts`: arranque del servidor y cierre ordenado.
- `src/config/`: validación de entorno, CORS y configuración de Sequelize CLI.
- `src/database/`: instancia de Sequelize, migraciones y seeders.
- `src/routes/v1/`: rutas versionadas bajo `/api/v1`.
- `src/middleware/`: manejo seguro de errores y 404.
- `src/clients/`: validación, política de alcance, servicio, repositorio Sequelize y rutas de clientas.
- `src/auth/`: tipos de actor autenticado y middleware base fail-closed (se completa en #6).
- `src/models/`: modelos Sequelize (`clients` y `user_clients`).
- `docs/database.md`: diccionario de tablas y convenciones de base de datos.
- `tests/`: pruebas automatizadas.

## Base de datos

Ver `docs/database.md`. Está prohibido usar `ENUM` de PostgreSQL; los valores fijos se almacenan en tablas de catálogo.
