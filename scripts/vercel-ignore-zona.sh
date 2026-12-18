#!/bin/sh
# Ignored Build Step das zonas (politica/, esportes/). Saída 0 = pula o build; 1 = monta.
# Só o main monta. Compara com o último deploy bom (VERCEL_GIT_PREVIOUS_SHA), não só com o
# último commit, para um push com vários commits não escapar. Argumentos = pastas da zona;
# as pastas em comum com o site entram sempre.
[ "$VERCEL_GIT_COMMIT_REF" != "main" ] && exit 0
cd "$(dirname "$0")/.." || exit 1
BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
# A Vercel clona so os ultimos ~10 commits. Se a zona fica muitos commits sem montar (ex.: uma fila de
# commits so do Meu Mundo), o ultimo deploy bom sai do clone, o git diff da erro e a Vercel marca o
# deploy como FALHO (aconteceu com esportes/ a partir de 17/12). Sem a base no clone: monta.
git cat-file -e "$BASE^{commit}" 2>/dev/null || exit 1
# features/meu-mundo como argumento = só os arquivos do Meu Mundo que o site usa (vercel-mm-relevante.mjs)
MM=0
for a in "$@"; do shift; if [ "$a" = "features/meu-mundo" ]; then MM=1; else set -- "$@" "$a"; fi; done
git diff --quiet "$BASE" HEAD -- "$@" \
  components hooks lib messages types app/globals.css package.json package-lock.json tsconfig.json || exit 1
[ "$MM" = 1 ] && exec node scripts/vercel-mm-relevante.mjs "$BASE" HEAD
exit 0
