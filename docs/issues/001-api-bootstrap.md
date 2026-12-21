---
title: Inicializar API TypeScript con Express, Sequelize y PostgreSQL
status: to-do
labels: [to-do]
area: api
github_issue: 1
github_url: "https://github.com/kenshimota/api-pedimany/issues/1"
---

## Contexto

El repositorio está vacío y el proyecto necesita una base ejecutable para construir el API de la webapp de manicura. Debe permitir agendar citas, gestionar clientas y registrar servicios emitidos con su estado de cobro.

## Cambios propuestos en el API

- Inicializar proyecto TypeScript para Node.js con Express y Sequelize sobre PostgreSQL.
- Estructura base: `src/app.ts`, `src/server.ts`, configuración de base de datos, rutas versionadas bajo `/api/v1`, middleware de errores y endpoint `GET /api/v1/health`.
- Configuración de entorno con variables validadas (`PORT`, `DATABASE_URL` o credenciales Postgres, `NODE_ENV`).
- Configurar Sequelize CLI para migraciones y seeders.
- Configurar scripts de desarrollo, build, migraciones, seeders, formato con Prettier y ejecución de pruebas.
- Configurar Prettier para formatear únicamente archivos `*.ts`.
- Crear `docs/database.md` como referencia viva del diccionario de tablas; cada migración debe actualizarlo.

## Tablas

Este issue no crea tablas de dominio. Debe dejar lista la infraestructura de migraciones y documentación de tablas para los issues siguientes.

## Criterios de aceptación

- [ ] El proyecto compila con TypeScript y arranca el servidor Express.
- [ ] `GET /api/v1/health` responde 200 con estado de la API y conexión a PostgreSQL.
- [ ] Existe configuración de migraciones y seeders de Sequelize.
- [ ] Existe configuración de Prettier aplicada solo a `*.ts`.
- [ ] Existe `docs/database.md` con la convención de documentar cada tabla y sus columnas.
- [ ] Se prohíbe el uso de `ENUM` de PostgreSQL en migraciones y modelos.

## Consideraciones de seguridad

- No versionar secretos ni credenciales reales; usar variables de entorno.
- Configurar CORS, manejo seguro de errores y límites de payload desde la base.
- No exponer stack traces ni detalles de conexión en producción.

## Dependencias y bloqueos

- Bloquea a los issues de modelo de datos y endpoints.
- Requiere una instancia PostgreSQL accesible para desarrollo y pruebas.
