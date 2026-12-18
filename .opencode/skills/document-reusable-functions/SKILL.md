---
name: Document Reusable Functions
description: Document highly reusable functions used across multiple sections of the project in the repository wiki.
---

# Document Reusable Functions

Cuando crees o detectes una función utilitaria y reutilizable en varias secciones del proyecto, documéntala en la wiki del repositorio además de su JSDoc en el código.

## Cuándo aplicarla

- La función se usa o se prevé usar en más de un módulo, sección o flujo del API.
- La función encapsula lógica de negocio o infraestructura relevante (fechas, pagos, citas, validaciones, Sequelize, auth, etc.).

## Pasos

1. Verifica que la función tenga JSDoc completo en su archivo `*.ts`. Si no lo tiene, añábelo antes de documentar la wiki.
2. Localiza o clona la wiki del repositorio:

```sh
git clone "https://github.com/<owner>/<repo>.wiki.git" /tmp/opencode/<repo>-wiki
```

Si ya existe localmente, actualízala con `git pull`. Usa el remoto real de `git remote get-url origin` para construir la URL.

3. Crea o actualiza la página correspondiente en la wiki, por ejemplo `Functions.md` o una página por dominio si la wiki crece. Incluye:

```markdown
## nombreDeLaFuncion

- **Ubicación:** `src/ruta/archivo.ts`
- **Propósito:** qué problema resuelve y por qué es reutilizable.
- **Firma:** `nombreDeLaFuncion(param1: Tipo, param2: Tipo): Retorno`
- **Parámetros:** descripción y tipos.
- **Retorno:** descripción y tipos.
- **Ejemplo de uso:** fragmento mínimo en TypeScript.
- **Consideraciones:** efectos secundarios, errores, transacciones o reglas de negocio.
```

4. Añade un enlace a la página desde la portada de la wiki (`Home.md`) si corresponde.
5. Haz commit y push en el repositorio de la wiki, no en el repositorio principal, salvo que también debas actualizar `AGENTS.md` o el código.

## Reglas

- No dupliques documentación obsoleta: actualiza la página existente si la función ya estaba documentada.
- Los ejemplos y firmas deben coincidir con el código real.
- No documentes en la wiki funciones privadas de un solo uso; esas solo llevan JSDoc.
- Si no hay permisos o la wiki no está habilitada, informa al usuario en lugar de inventar una URL.
