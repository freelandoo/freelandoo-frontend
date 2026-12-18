#!/bin/sh
# Ignored Build Step do site principal (freelandoo-frontend). Saída 0 = pula o build; 1 = monta.
# As zonas (mundo/, politica/, esportes/) têm build próprio. Do Meu Mundo (features/meu-mundo) só contam
# os arquivos que o site usa de verdade (vercel-mm-relevante.mjs segue os imports); os modelos e sons de
# public/meu-mundo continuam saindo daqui, então mudança neles monta.
[ "$VERCEL_GIT_COMMIT_REF" != "main" ] && exit 0
cd "$(dirname "$0")/.." || exit 1
BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
# clone raso da Vercel: sem a base, monta (mesma regra das zonas)
git cat-file -e "$BASE^{commit}" 2>/dev/null || exit 1
git diff --quiet "$BASE" HEAD -- . ':!docs' ':!e2e' ':!scripts' ':!*.md' ':!.github' ':!mundo' ':!politica' ':!esportes' ':!features/meu-mundo' || exit 1
node scripts/vercel-mm-relevante.mjs "$BASE" HEAD
