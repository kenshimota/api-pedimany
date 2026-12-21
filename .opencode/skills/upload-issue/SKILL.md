---
name: Upload Issue
description: Publish a local docs/issues draft to GitHub as an issue using gh, ensuring workflow labels exist.
---

# Upload Issue

Publica con `gh` un borrador local de `docs/issues/` en el repositorio de GitHub para que el usuario pueda leerlo. Cada issue redactado debe subirse sin esperar una confirmación adicional para publicarlo.

## Pasos

1. Verifica sesión y repo con `gh auth status` y `gh repo view --json nameWithOwner`. Si no hay autenticación, pide al usuario que ejecute `gh auth login`.
2. Lee el borrador indicado en `docs/issues/`. Si no existe, usa antes la skill `create-issue`.
3. Asegura que existan los labels del flujo:

```sh
gh label create "to-do" --color "fbca04" --description "Pendiente de aprobación e inicio" --force
gh label create "doing" --color "1d76db" --description "En implementación" --force
gh label create "reviewer" --color "d93f0b" --description "PR sin aprobar en revisión del usuario" --force
gh label create "completed" --color "0e8a16" --description "Aprobado por el usuario y completado" --force
```

4. Comprueba que no exista ya un issue abierto equivalente con `gh issue list --state all --search "<título>"`.
5. Crea el issue en estado `to-do` usando el cuerpo del borrador sin su frontmatter:

```sh
gh issue create --title "<título>" --body-file <archivo-temporal-o-cuerpo> --label "to-do"
```

6. Añade al borrador local el número y URL del issue creado.
7. Informa al usuario del issue y recuérdale que debe leerlo y confirmar explícitamente que autoriza comenzar; no delegues el issue al flujo de desarrollo ni cambies su label `to-do` hasta esa confirmación.
