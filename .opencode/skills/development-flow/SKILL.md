---
name: Development Flow
description: Enforce the issue lifecycle, labels, agent handoffs, security audit and unapproved PRs targeting protected dev.
---

# Development Flow

Flujo obligatorio para cualquier issue del API de manicura.

## Labels de estado

- `to-do`: issue creado; pendiente de que el usuario lo lea y apruebe su inicio.
- `doing`: `developer` lo está implementando.
- `reviewer`: PR abierto hacia `dev`, sin aprobar, esperando revisión del usuario.
- `completed`: el usuario revisó, aprobó los cambios y autorizó cerrar.

## Secuencia

1. `product-manager` crea el issue en `to-do` con `docs/issues/` como histórico local y lo publica en GitHub con `upload-issue` para que el usuario pueda leerlo.
2. Está prohibido delegar el issue al flujo de desarrollo hasta que el usuario confirme explícitamente que ya lo leyó y autoriza comenzar. Antes de esa confirmación no se invoca a `developer`, `refactor` ni `security-auditor`, no se cambia el label `to-do`, no se crea rama ni PR.
3. Solo después de la confirmación del usuario, `developer` toma el issue aprobado, lo mueve a `doing`, crea una rama desde `dev` e implementa siguiendo `AGENTS.md`. Si un servicio fue emitido pero no cobrado por completo, el issue queda bloqueado hasta que el usuario exponga que está bien comenzar.
4. `refactor` toma los cambios después de `developer`, limpia y divide responsabilidades sin cambiar comportamiento.
5. `security-auditor` audita después de `refactor` y entrega aprobación o rechazo explícito. Si rechaza, se corrige y se re-audita.
6. Solo con aprobación del auditor: abre un PR con base en `dev`, sin aprobar y sin mergear, y mueve el issue a `reviewer`.
7. El agente nunca aprueba el PR ni mergea ni mueve a `completed`. El usuario revisa el PR y, cuando dice que está bien y aprueba, recién entonces se mueve el issue a `completed`.

## Reglas de ramas y PRs

- `dev` es la rama base protegida de integración; los PRs van siempre hacia `dev`, nunca directo a `main`.
- El PR permanece sin aprobación de agentes y sin merge automático.
- Mueve labels usando `gh issue edit <número> --remove-label "<actual>" --add-label "<nuevo>"`.
- No avances de fase sin la aprobación que corresponde: inicio aprobado por el usuario, seguridad aprobada por `security-auditor`, merge/completed aprobado por el usuario.
