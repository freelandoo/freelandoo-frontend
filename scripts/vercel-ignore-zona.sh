#!/bin/sh
# Ignored Build Step das zonas (politica/, esportes/). Saída 0 = pula o build; 1 = monta.
# Só o main monta. Compara com o último deploy bom (VERCEL_GIT_PREVIOUS_SHA), não só com o
# último commit, para um push com vários commits não escapar. Argumentos = pastas da zona;
# as pastas em comum com o site entram sempre.
[ "$VERCEL_GIT_COMMIT_REF" != "main" ] && exit 0
cd "$(dirname "$0")/.." || exit 1
git diff --quiet "${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}" HEAD -- "$@" \
  components hooks lib messages types app/globals.css package.json package-lock.json tsconfig.json
