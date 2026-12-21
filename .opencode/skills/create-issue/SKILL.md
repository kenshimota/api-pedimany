---
name: Create Issue
description: Draft a local issue in docs/issues/ as historical record of a proposed API change, ready to publish later with gh.
---

# Create Issue

Crea el borrador local del issue en `docs/issues/` sin publicarlo todavía en GitHub. Esto mantiene un histórico versionado de los cambios planteados sobre el API.

## Pasos

1. Comprueba el contexto en `AGENTS.md`, el código existente y `docs/issues/` para evitar duplicados.
2. Crea `docs/issues/<slug-corto>.md` con este formato:

```markdown
---
title: <título claro>
status: to-do
labels: [to-do]
area: api
---

## Contexto
<problema de negocio o técnico>

## Cambios propuestos en el API
<endpoints, contratos, modelos Sequelize/PostgreSQL o migraciones afectadas>

## Criterios de aceptación
- [ ] <criterio verificable>

## Consideraciones de seguridad
<autenticación, autorización, validación, datos de clientas, pagos>

## Dependencias y bloqueos
<incluye si hay un servicio emitido pero no cobrado por completo>
```

3. Usa kebab-case único para `<slug-corto>`.
4. Valida que el issue incluya criterios de aceptación verificables y el impacto explícito en el API.
5. No ejecutes `gh` en esta skill; una vez listo el borrador, usa la skill `upload-issue` para publicarlo en GitHub y que el usuario pueda leerlo.
6. Informa al usuario de la ruta del borrador y de que el issue no puede delegarse al flujo de desarrollo ni implementarse hasta que lo lea y confirme explícitamente que autoriza comenzar.
