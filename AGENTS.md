# AGENTS.md

## Current state

- Initial TypeScript API scaffold: Express, Sequelize, PostgreSQL, Sequelize CLI migrations/seeders, Prettier and tests.
- Entry points: `src/app.ts` (Express app) and `src/server.ts` (startup and graceful shutdown).
- Validated environment config in `src/config/env.ts`; `.env.example` documents required variables.
- Versioned routes under `src/routes/v1/`, including `GET /api/v1/health`, authentication under `/api/v1/auth`, admin user management under `/api/v1/users`, store management and active store exposure under `/api/v1/stores`, super-admin store verification under `/api/v1/super-admin/stores`, client CRUD under `/api/v1/clients`, service catalog routes under `/api/v1/service-categories` and `/api/v1/services`, appointments under `/api/v1/appointments`, appointment status catalog under `/api/v1/appointment-statuses` (alias `/api/v1/appointments/statuses`), rendered services and payments under `/api/v1/rendered-services`, and payment catalogs under `/api/v1/payment-statuses` and `/api/v1/payment-methods`.
- Sequelize CLI config in `.sequelizerc` and `src/config/sequelize.cjs`; migrations/seeders live in `src/database/migrations` and `src/database/seeders`.
- Auth and user domain: migrations/models/seeders for `roles` (`admin`, `manicurist`, `client`, `super_admin`), `users`, `user_roles`, `user_sessions` and the `user_clients.user_id` FK; bcrypt passwords, opaque bearer sessions stored as SHA-256 hashes with expiration/revocation, atomic per-IP/per-account login rate limiting and per-IP registration rate limiting with `Retry-After` (in-memory per process; `trust proxy` false), generic credential errors; `/api/v1/auth` login/logout/me/clients/register-client (registration requires matching phone and non-null client email and rejects active link conflicts); `/api/v1/users` admin CRUD with multiple roles, store/client-link invariants, `super_admin` protection, store-scoped admin restrictions, logical deletion blocking future active appointments and revoking sessions; real `AuthenticateMiddleware` wired to all routers.
- Store domain: model/repository/routes for `stores` (`admin`-only writes; admin global even with `actor.storeId`; authenticated active-store listing with public fields; detail and subroutes exposing only active services and active manicurists of that store), real `SequelizeStoreManicuristDirectory` querying active users with role `manicurist`, and inactive-store rejection for new appointments. Store verification: `store_verification_statuses` (`unverified`/`verified`, no `ENUM`), `store_verification_events` append-only audit, `stores` verification columns with DB default `unverified`, every new store born `unverified`, admin CRUD rejecting verification field writes (`403`, including snake_case aliases), public store list/detail exposing only `verificationStatus` while `unverified` stores remain visible/operational, and `/api/v1/super-admin/stores` (`super_admin`-only list/detail/`PATCH /:id/verification`) with strict validation, idempotent same-status transitions (no notes/event change), transactional row-locked updates and actor/timestamp audit events.
- Client domain: migrations/models for `clients` and `user_clients` scoped to `stores`; users linked to client records through `user_clients` and authenticated via real bearer sessions.
- Catalog domain: migrations/models for shared `service_categories` and store-scoped `services`, idempotent initial category seeder, and role/store-scoped catalog policies (admin global, manicurist own store, client read-only active entries).
- Appointment domain: migrations/models for `appointment_statuses` and store-scoped `appointments`, idempotent status seeder, UTC start/end calculation with overlap detection (ignoring cancelled appointments), active-store validation on creation, state machine (`requested` approval exclusive to assigned store manicurist; `approved` to `completed`/`cancelled`/`no_show`; terminal states), role/store-scoped policies (edits limited to `admin` or the assigned store manicurist; `manicuristId` immutable on approved appointments with DB check `approved_by_user_id = manicurist_id`), injectable `ManicuristDirectory` port with real `SequelizeManicuristDirectory` production implementation, and FKs from `manicurist_id`, `requested_by_user_id` and `approved_by_user_id` to `users`.
- Billing domain: migrations/models for `payment_statuses`, `payment_methods`, store-scoped `rendered_services` (catalog-derived immutable price snapshot, optional appointment with generic invalid-reference error, paid amount and status checks) and immutable `payments`; idempotent status/method seeders; transactional emission with optional initial payment; row-locked transactional payment registration rejecting overpayments; role/store/read-only client policies (`admin` global, `manicurist` own store, `client` linked read-only, out-of-scope records hidden as 404, other-store filters 403, per-record `notes` masking and staff-only notes search).
- Database dictionary and conventions in `docs/database.md`; `ENUM` usage is forbidden and checked by `npm run check:enums`.
- CI/CD in `.github/workflows/ci.yml`: tests on PR/push with `npm run verify`; tag deploy builds the Docker image, runs `db:create:if-missing`/`db:migrate`/`db:seed`, recreates `pedimany-api` on `127.0.0.1:3004` in network `strixcryptoapp`, and checks `/api/v1/health`. Production domain `pedimany.strixcryptoapp.site` proxies `/api` to the API and other routes to the frontend container.
- Commands: `npm run dev`, `npm run build`, `npm start`, `npm run typecheck`, `npm test`, `npm run format`, `npm run format:check`, `npm run check:enums`, `npm run verify`, `npm run db:create:if-missing`, `npm run db:migrate`, `npm run db:migrate:undo`, `npm run db:seed`, `npm run db:seed:undo`.

## Project conventions

- Stack: TypeScript API using Express and Sequelize with PostgreSQL.
- Never use database `ENUM` types. Store types, statuses, and similar fixed values in lookup tables with their names.
- No file may exceed 300 lines.
- No function may exceed 100 lines; split its responsibilities if it does.
- Every function must have JSDoc, except closures.
- Format every edited `*.ts` file with Prettier. Only `*.ts` files are formatted; do not apply formatting to other file types.
- Document functions reused across multiple project sections in the repository wiki, in addition to their inline JSDoc.

## Domain

- Webapp for manicure appointments: schedule appointments, track clients, and track whether a rendered service has been fully paid.
- Multi-store business: each manicurist belongs to one store, one store has many manicurists, and a client user can be a client of multiple stores. Do not link a user directly to a single client with `users.client_id`; use `stores` and `user_clients` membership tables, with `store_id` scoping on operational entities.
- A service that was issued but not fully paid blocks starting an issue until the user confirms it is OK to start.
- The user must read the issues to be implemented before work begins.

## Agents and skills

- Primary agent `product-manager`; subagents `developer`, `refactor`, `security-auditor` (defined in `.opencode/agents/`).
- Skills in `.opencode/skills/`: `create-issue` (local issue history), `upload-issue` (publish with `gh`), `development-flow` (labels and PR lifecycle), `document-reusable-functions` (document widely reused functions in the repository wiki), `deploy-contabo` (X.Y.Z tags 0-99, Docker build and deploy on contabo).

## Issue and development flow

- Create issues in status `to-do`; keep local drafts in `docs/issues/` as API change history and publish them to GitHub with `gh` so the user can read them.
- Do not delegate an issue to the development flow (do not invoke `developer`, `refactor`, or `security-auditor`, change labels, create branches, or open PRs) until the user confirms they read the issue and explicitly authorize starting. `developer` then moves it to `doing`.
- After `developer`, `refactor` cleans up; then `security-auditor` gives approval or rejection.
- After security approval, open a PR targeting the protected `dev` branch, leave the PR unapproved, and move the issue to `reviewer`.
- Only the user can approve changes and move the issue to `completed`.
