#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo_root=$(cd "$script_dir/../../../.." && pwd)

current=""
if [ "$#" -eq 2 ] && [ "$1" = "--current" ]; then
  current=$2
elif [ "$#" -ne 0 ]; then
  echo "uso: next-version.sh [--current X.Y.Z]" >&2
  exit 2
fi

if [ -z "$current" ]; then
  latest=""
  while IFS= read -r tag; do
    if "$script_dir/validate-tag.sh" "$tag" >/dev/null 2>&1; then
      latest=$tag
      break
    fi
  done < <(git -C "$repo_root" tag --list --sort=-version:refname)
  current=${latest:-0.0.0}
fi

"$script_dir/validate-tag.sh" "$current" >/dev/null

IFS='.' read -r major minor patch <<< "$current"
major=$((10#$major))
minor=$((10#$minor))
patch=$((10#$patch))

patch=$((patch + 1))
if [ "$patch" -gt 99 ]; then
  patch=0
  minor=$((minor + 1))
fi
if [ "$minor" -gt 99 ]; then
  minor=0
  major=$((major + 1))
fi
if [ "$major" -gt 99 ]; then
  echo "Version agotada: 99.99.99 no tiene sucesor con la regla actual." >&2
  exit 1
fi

printf '%d.%d.%d\n' "$major" "$minor" "$patch"
