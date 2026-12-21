---
name: Deploy Contabo
description: Publica un tag X.Y.Z (componentes de 0 a 99) para construir la imagen Docker de la API y desplegarla en contabo mediante GitHub Actions.
---

# Deploy Contabo

Usa este skill cuando haya que preparar, revisar o publicar un despliegue de
`api-pedimany` en el servidor de contabo.

## Regla de versión

- Cada despliegue usa un tag `X.Y.Z`; `X`, `Y` y `Z` son enteros de `0` a `99`.
- No uses prefijo `v`, sufijos, fechas ni metadatos: solo `X.Y.Z`, sin ceros a
  la izquierda (por ejemplo `0.0.1`, `1.4.27`, `99.99.99`).
- Se incrementa `Z`. Al pasar de `99`, vuelve a `0` y se incrementa `Y`; si `Y`
  también pasa de `99`, vuelve a `0` y se incrementa `X`.
- Ejemplos: `0.0.1` -> `0.0.2`; `0.0.99` -> `0.1.0`; `0.99.99` -> `1.0.0`.
- Sin tags previos, la primera versión es `0.0.1`.
- `99.99.99` no tiene sucesor dentro de la regla. Detente y pide una decisión
  antes de inventar una versión.
- No reutilices, muevas ni borres un tag ya publicado. Si un despliegue falla,
  corrige y publica la siguiente versión.

## Qué hace el pipeline

El push de un tag `X.Y.Z` dispara `.github/workflows/ci.yml`:

1. `test`: ejecuta `npm run verify` con Node 24.
2. `deploy` en el runner self-hosted con label `contabo`: valida el formato del
   tag, construye la imagen Docker `pedimany-api:X.Y.Z` (y `pedimany-api:latest`),
   ejecuta `db:create:if-missing`, `db:migrate` y `db:seed`, recrea el contenedor
   `pedimany-api` en la red `strixcryptoapp` sobre `127.0.0.1:3004` y comprueba
   `GET /api/v1/health`.

## Flujo obligatorio

1. Revisa el estado del repositorio y trae los tags remotos:

   ```bash
   git status --short
   git fetch origin --tags --prune
   ```

   Si hay cambios sin commitear que pertenecen al despliegue, commitealos y
   publícalos antes de taggear. No mezcles cambios ajenos en el tag. Confirma
   que el tag apuntará al commit correcto y que el repositorio tiene configurado
   el runner `contabo` y los secretos de base de datos/CORS. Si faltan, detente
   e informa al usuario.

2. Calcula la siguiente versión a partir de los tags existentes:

   ```bash
   next=$(.opencode/skills/deploy-contabo/scripts/next-version.sh)
   echo "$next"
   ```

   El script aplica el acarreo 0-99. Si el usuario indicó un tag concreto,
   valídalo antes de usarlo:

   ```bash
   .opencode/skills/deploy-contabo/scripts/validate-tag.sh "$TAG"
   ```

3. Comprueba que la versión no exista ni local ni remotamente:

   ```bash
   git rev-parse --verify --quiet "refs/tags/$next" && exit 1
   git ls-remote --exit-code --tags origin "refs/tags/$next"
   ```

   El primer comando debe fallar; el segundo también debe fallar con código 2
   si el tag no existe. Detente si aparece cualquier tag existente.

4. Crea y publica el tag anotado:

   ```bash
   git tag -a "$next" -m "release $next"
   git push origin "$next"
   ```

5. Verifica el despliegue. Si `gh` está autenticado:

   ```bash
   gh run list --workflow ci.yml --limit 5
   gh run watch <run-id>
   gh run view <run-id> --log-failed
   ```

   Si `gh` no está autenticado, pide al usuario que lo autentique con
   `gh auth login` o que revise el workflow en GitHub. Al terminar, comprueba:

   ```bash
   curl -fsS https://pedimany.strixcryptoapp.site/api/v1/health
   ```

   Si hay acceso SSH al servidor, confirma también el contenedor:

   ```bash
   ssh contabo-programer "docker ps --filter name=pedimany-api"
   ```

6. Informa al usuario del tag publicado, la imagen
   `pedimany-api:X.Y.Z`, el estado del run y la respuesta del healthcheck.

## Errores frecuentes

- Tag con prefijo `v`, sufijos (`-rc`, `+meta`), ceros a la izquierda o algún
  componente mayor a `99`: el pipeline rechaza el deploy y no se publica imagen.
- Tag ya existente: no lo reutilices; calcula el siguiente con
  `next-version.sh`.
- Fallo de test, migración o healthcheck: revisa logs del run/contenedor,
  corrige en un commit nuevo y despliega con una versión nueva.
