#!/usr/bin/env bash
set -euo pipefail

tag=${1:-}

if [[ ! "$tag" =~ ^(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)$ ]]; then
  echo "Tag invalido: '$tag'. Usa X.Y.Z con cada componente entre 0 y 99, sin prefijo ni sufijos." >&2
  exit 1
fi

printf '%s\n' "$tag"
