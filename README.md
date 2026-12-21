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
- Gestión de tiendas bajo `/api/v1/stores` (escritura solo `admin`; lectura para actores autenticados):
  - `POST /api/v1/stores`: crea una tienda (`name`, `address`, `phone` opcionales) siempre `unverified` con `verifiedAt`/`verifiedByUserId` nulos; solo `admin`.
  - `GET /api/v1/stores`: lista con filtros `search`/`q`, `active`, `page` y `pageSize`/`page_size`. `admin` ve todas (incluidas inactivas) y campos completos incluidos los de verificación; los demás roles solo ven tiendas activas con campos públicos (`id`, `name`, `address`, `phone`, `verificationStatus`) y reciben `403` al pedir `active=false`. Las tiendas `unverified` siguen apareciendo y operando.
  - `GET /api/v1/stores/:id`: detalle con manicuristas activas y servicios activos de esa tienda; los no-admin reciben `404` para tiendas inactivas y nunca ven `verifiedAt`, `verifiedByUserId` ni `verificationNotes`.
  - `GET /api/v1/stores/:id/manicurists` y `GET /api/v1/stores/:id/services`: catálogo activo de la tienda sin mezclar datos de otras tiendas.
  - `PATCH /api/v1/stores/:id`: actualiza `name`, `address`, `phone` o `active`; `DELETE /api/v1/stores/:id`: baja lógica (`active: false`). Un `admin` mantiene alcance global aunque tenga `storeId` asignado y recibe `403` si intenta escribir campos de verificación (camelCase o snake_case); las tiendas inactivas no se ofrecen para nuevas citas (`400 INVALID_STORE`).
  - **Verificación de tiendas (`super_admin`):** `/api/v1/super-admin/stores` exige usuario activo con rol `super_admin` (`401` sin sesión, `403` para otros roles). `GET /` lista todas las tiendas con filtros `verificationStatus`/`verification_status`, `active`, `search`/`q` y paginación; `GET /:id` devuelve detalle con `verifiedAt`, `verifiedByUserId`, `verificationNotes` e historial `verificationEvents`; `PATCH /:id/verification` acepta `{ verificationStatus|verification_status, notes? }` con validación estricta. La transición es transaccional con bloqueo de fila, registra `verifiedAt`/`verifiedByUserId` y evento en `store_verification_events` al verificar, limpia esos campos al desverificar (conservando tienda e historial) y es idempotente si se repite el estado actual (no cambia notas ni inserta eventos).
- CRUD de categorías de servicios bajo `/api/v1/service-categories` (catálogo compartido, escritura solo `admin`):
  - `POST /api/v1/service-categories`: crea una categoría (`name`).
  - `GET /api/v1/service-categories`: lista con filtros `search`/`q`, `active`, `page` y `pageSize`/`page_size`; por defecto solo activas.
  - `GET /api/v1/service-categories/:id`: detalle.
  - `PATCH /api/v1/service-categories/:id`: actualiza `name` o `active`.
  - `DELETE /api/v1/service-categories/:id`: baja lógica (`active: false`).
- CRUD del catálogo de servicios bajo `/api/v1/services` (`admin` global; `manicurist` solo su tienda; `client` solo lectura de activos):
  - `POST /api/v1/services`: crea un servicio (`storeId`/`store_id`, `categoryId`/`category_id`, `name`, `description`, `priceCents`/`price_cents`, `durationMinutes`/`duration_minutes`).
  - `GET /api/v1/services`: lista con filtros `storeId`/`store_id`, `categoryId`/`category_id`, `search`/`q`, `active`, `page` y `pageSize`/`page_size`; por defecto solo activos y los inactivos solo para staff.
  - `GET /api/v1/services/:id`: detalle.
  - `PATCH /api/v1/services/:id`: actualiza campos del servicio; no permite cambiar `storeId`.
  - `DELETE /api/v1/services/:id`: baja lógica (`active: false`).
- Citas bajo `/api/v1/appointments` y catálogo de estados en `/api/v1/appointment-statuses` (alias `/api/v1/appointments/statuses`):
  - `GET /api/v1/appointment-statuses`: catálogo de solo lectura (`requested`, `approved`, `completed`, `cancelled`, `no_show`).
  - `POST /api/v1/appointments`: crea una cita con `storeId`/`store_id`, `clientId`/`client_id`, `serviceId`/`service_id`, `manicuristId`/`manicurist_id`, `startsAt`/`starts_at` (ISO-8601 con zona horaria) y `notes` opcional. Una clienta vinculada crea en estado `requested`; `admin` o `manicurist` de la tienda crean en `approved`. Calcula `endsAt` en UTC con la duración del servicio y rechaza fechas pasadas, referencias de otra tienda y solapamientos (`409 APPOINTMENT_OVERLAP`).
  - `GET /api/v1/appointments`: lista con filtros `storeId`/`store_id`, `clientId`/`client_id`, `manicuristId`/`manicurist_id`, `status` o `statusId`/`status_id`, `date` (día UTC) o `from`/`to`, `page` y `pageSize`/`page_size`. `admin` ve todo, `manicurist` su tienda y `client` solo sus fichas vinculadas.
  - `GET /api/v1/appointments/:id`: detalle; las citas fuera de alcance responden `404`.
  - `PATCH /api/v1/appointments/:id`: reprograma o cambia `serviceId`, `manicuristId`, `startsAt` o `notes`; solo `admin` o la manicurista asignada de la tienda y citas `requested`/`approved`; no permite cambiar `storeId`/`clientId` ni `manicuristId` en citas `approved` (`409 APPOINTMENT_MANICURIST_LOCKED`); revalida solapamientos excluyendo la propia cita.
  - `POST /api/v1/appointments/:id/approve`: solo la manicurista asignada puede aprobar una solicitud `requested` (cualquier otra persona recibe `403`); registra `approved_at` y `approved_by_user_id`.
  - `POST /api/v1/appointments/:id/reject`: rechaza una solicitud `requested` pasándola a `cancelled` (manicurista asignada de la misma tienda o staff con acceso a la tienda).
  - `PATCH /api/v1/appointments/:id/status`: cambios genéricos permitidos (`requested -> cancelled`; `approved -> completed|cancelled|no_show`; terminales no salen); aprobar debe hacerse por `/approve`.
- Servicios emitidos y pagos bajo `/api/v1/rendered-services` y catálogos de solo lectura en `/api/v1/payment-statuses` y `/api/v1/payment-methods` (`unpaid`/`partial`/`paid`; `cash`/`card`/`transfer`):
  - `POST /api/v1/rendered-services`: emite un servicio para una clienta de la tienda (`storeId`/`store_id`, `clientId`/`client_id`, `serviceId`/`service_id`, `appointmentId`/`appointment_id` opcional, `issuedAt`/`issued_at` ISO con zona opcional sin fechas futuras, `notes` y pago inicial opcional `paidAmountCents`/`paid_amount_cents` + `paymentMethodId`/`payment_method_id`). El precio se toma siempre de `services.price_cents` como snapshot inmutable; `priceCents`/`price_cents` se rechazan como campos desconocidos. Valida pertenencia a tienda, clienta/servicio activos y coherencia de cita (misma tienda y clienta; cita inexistente, de otra tienda o de otra clienta responde el mismo `400 INVALID_APPOINTMENT` genérico); la emisión y el pago inicial son transaccionales. Estado `paid` si lo pagado cubre el precio (incluido precio 0 con pago 0), `unpaid` si no hay pago con precio positivo y `partial` en el resto; rechaza sobrepagos (`409 PAYMENT_EXCEEDS_BALANCE`).
  - `GET /api/v1/rendered-services`: lista con filtros `storeId`/`store_id`, `clientId`/`client_id`, `appointmentId`/`appointment_id`, `serviceId`/`service_id`, `paymentStatusId`/`payment_status_id` (alias `statusId`/`status_id`) o nombre `status`, `date` o `from`/`to`, `search`/`q` sobre notas, `unpaid`/`pending` (`true` = `paidAmountCents < priceCents`, no cobrado por completo) y paginación. `admin` ve todo, `manicurist` su tienda (otra tienda responde `403`) y `client` solo sus fichas vinculadas. Las `notes` se devuelven como `null` cuando la tienda del registro no es gestionable por el actor (por registro); `search` sobre notas solo se permite a `admin` o `manicurist` con alcance únicamente de su tienda (sin `unionScope`), y el resto recibe `403`.
  - `GET /api/v1/rendered-services/:id`: detalle con `paymentStatus`, montos y `payments` aplicados ordenados; fuera de alcance responde `404` y `notes` se enmascara como `null` si la tienda no es gestionable por el actor.
  - `POST /api/v1/rendered-services/:id/payments`: registra un pago parcial o total (`amountCents`/`amount_cents` entero `> 0`, `paymentMethodId`/`payment_method_id`, `paidAt`/`paid_at` opcional ISO con zona sin fechas futuras) solo para staff con acceso a la tienda; actualiza `paidAmountCents` y estado en transacción con bloqueo de fila y rechaza sobrepagos (`409 PAYMENT_EXCEEDS_BALANCE`). Respuesta `201` con `{ data: { payment, renderedService } }`.
  - `GET /api/v1/rendered-services/:id/payments`: pagos del servicio emitido ordenados por fecha con paginación y alcance por rol/tienda/clientIds.
  - `GET /api/v1/payment-statuses` y `GET /api/v1/payment-methods`: catálogos de solo lectura para actores autenticados. Los pagos son inmutables: no existen rutas de actualización ni borrado.
- Las respuestas de error usan `{ "error": { "code", "message" } }`; los duplicados de teléfono/email en una tienda y los nombres duplicados de categoría/servicio responden `409` con código específico; tienda o categoría inexistente responde `400`; referencias inválidas de cita responden `400` (`INVALID_CLIENT`, `INVALID_SERVICE`, `INVALID_MANICURIST`) y conflictos de cita `409` (`APPOINTMENT_OVERLAP`, `INVALID_STATUS_TRANSITION`, `APPOINTMENT_NOT_EDITABLE`, `APPOINTMENT_MANICURIST_LOCKED`). En servicios emitidos, referencias inválidas responden `400` (`INVALID_CLIENT`, `INVALID_SERVICE`, `INVALID_APPOINTMENT`, `INVALID_PAYMENT_METHOD`, `INVALID_PAYMENT_STATUS`, `INVALID_REFERENCE`) y conflictos de cobro `409` (`PAYMENT_EXCEEDS_BALANCE`).
- **Autenticación y usuarios:** `POST /api/v1/auth/login` (email+contraseña, token bearer opaco con expiración y rate limiting atómico por IP y por cuenta/email con `Retry-After`), `POST /api/v1/auth/logout` (revoca la sesión actual), `GET /api/v1/auth/me` (perfil con `roles`, `storeId`/`store_id` y vínculos `userClients`), `GET /api/v1/auth/clients` (fichas vinculadas del usuario) y `POST /api/v1/auth/register` (rate limit por IP; cuenta `client` vinculada a fichas `clients` activas de tiendas distintas verificadas por teléfono y email no nulo, sin fichas ya vinculadas a otro usuario activo). El resto de rutas exige `Authorization: Bearer <token>` y responde `401` si no hay sesión válida, usuario inactivo o sesión expirada/revocada; no se confía en cabeceras de identidad. `/api/v1/users` permite CRUD solo a `admin` (roles múltiples, tienda obligatoria para `manicurist`, `client` sin tienda, vínculos `user_clients`, `super_admin` no asignable, alcance por tienda para admins con `store_id`, sin auto-cambio de roles/tienda y baja lógica con `DELETE` que bloquea citas futuras activas y revoca sesiones). El acceso a datos sigue el alcance de `admin`, `manicurist` (su tienda) y `client` (sus fichas vinculadas). `ManicuristDirectory` y `StoreManicuristDirectory` usan implementaciones Sequelize reales sobre `users`/`user_roles`.

## Documentación de la API (Swagger)

La documentación OpenAPI 3.0 está disponible públicamente en:

- Swagger UI: `/api/docs`
- Especificación JSON: `/api/docs.json`

Incluye todos los endpoints versionados, esquemas de solicitud/respuesta, parámetros de consulta, códigos de error y autenticación bearer (`Authorize` con el token de `POST /api/v1/auth/login`).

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
| `npm run db:create:if-missing`              | Crea la base configurada si todavía no existe.      |
| `npm run db:seed` / `npm run db:seed:undo`  | Ejecuta o revierte seeders con Sequelize CLI.       |
| `npm run create:super-admin`                | Pide email y contraseña (oculta) y crea un usuario `super_admin` activo. |

Para crear el primer super administrador dentro del contenedor:

```bash
docker exec -it pedimany-api npm run create:super-admin
```

El comando valida el email y la contraseña, hashea la contraseña con bcrypt y crea el usuario con `store_id = NULL` y su vínculo en `user_roles` dentro de una transacción. Falla si ya existe un usuario con ese email.

## Pipeline de despliegue

El workflow `.github/workflows/ci.yml` ejecuta `npm run verify` en cada pull request y push a `dev`/`main`, y despliega al publicar un tag con formato `X.Y.Z` donde cada componente va de `0` a `99` (por ejemplo `0.0.1`; sin prefijo `v` ni sufijos). El skill `.opencode/skills/deploy-contabo/SKILL.md` documenta el flujo y sus scripts calculan la siguiente versión con acarreo.

El job `deploy` corre en el runner self-hosted con label `contabo`, construye la imagen `pedimany-api:X.Y.Z` (y `:latest`), prepara la base (`db:create:if-missing`, `db:migrate` y `db:seed`), recrea el contenedor `pedimany-api` en la red `strixcryptoapp` escuchando en `127.0.0.1:3004` y verifica `GET /api/v1/health`.

Secretos requeridos en GitHub (Settings > Secrets and variables > Actions):

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`.
- Opcionales: `DB_SSL` (por defecto `false`) y `CORS_ORIGINS` (por defecto `https://pedimany.strixcryptoapp.site`).

El subdominio `pedimany.strixcryptoapp.site` debe enrutar `/api` hacia `127.0.0.1:3004` conservando el prefijo `/api/v1`, y el resto de rutas hacia el contenedor de frontend.

## Estructura

- `src/app.ts`: configuración de Express (helmet, CORS, límites de payload, rutas y errores).
- `src/server.ts`: arranque del servidor y cierre ordenado.
- `src/config/`: validación de entorno, CORS y configuración de Sequelize CLI.
- `src/database/`: instancia de Sequelize, migraciones y seeders.
- `src/routes/v1/`: rutas versionadas bajo `/api/v1`.
- `src/middleware/`: manejo seguro de errores y 404.
- `src/stores/`: validación, política de alcance, servicio, directorio de manicuristas, repositorios Sequelize de tiendas y verificación y rutas de tiendas.
- `src/super-admin/`: política, validación, servicio y rutas de super-administración para verificar tiendas.
- `src/clients/`: validación, política de alcance, servicio, repositorio Sequelize y rutas de clientas.
- `src/catalog/`: validación, políticas de alcance, servicios, repositorios Sequelize y rutas de categorías y servicios.
- `src/appointments/`: validación, máquina de estados, políticas de alcance, directorio de manicuristas, servicios, repositorios Sequelize y rutas de citas y estados.
- `src/billing/`: validación, políticas de alcance, servicios, repositorios Sequelize y rutas de servicios emitidos, pagos y catálogos de estados/métodos de pago.
- `src/auth/`: actor autenticado, contraseñas bcrypt, tokens/sesiones, rate limiting, middleware real y rutas de autenticación.
- `src/users/`: validación, políticas, servicio, repositorio Sequelize, checker de citas futuras y rutas administrativas de usuarios.
- `src/models/`: modelos Sequelize (`stores`, `store_verification_statuses`, `store_verification_events`, `roles`, `users`, `user_roles`, `user_sessions`, `clients`, `user_clients`, `service_categories`, `services`, `appointment_statuses`, `appointments`, `payment_statuses`, `payment_methods`, `rendered_services` y `payments`).
- `docs/database.md`: diccionario de tablas y convenciones de base de datos.
- `tests/`: pruebas automatizadas.

## Base de datos

Ver `docs/database.md`. Está prohibido usar `ENUM` de PostgreSQL; los valores fijos se almacenan en tablas de catálogo.
