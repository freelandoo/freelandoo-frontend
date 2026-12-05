// features/meu-mundo/ui/loading/banners.ts — o banner de cada personagem na tela de carregamento.
//
// Os banners (arte de cena larga, um por personagem) são feitos à parte em
// `MEU MUNDO 3D/arte/banners-carregamento/` (Gemini/ChatGPT). Para entrar no jogo:
//   1. gravar `public/meu-mundo/banners/carregamento/<body>.webp` (o nome do corpo, ex.: `aurion`,
//      `kragor_jovem`, `raposa_adulta`; paisagem ~1600×900, webp ~80% — o centro é o que aparece no celular);
//   2. pôr o `<body>` na lista `BANNERS` abaixo.
// Corpo fora da lista = provisório: o retrato dele (`PORTRAIT`) sobre o fundo escuro.

import type { BodyId } from "../../types"

const BASE = "/meu-mundo/banners/carregamento"

/** Corpos que já têm banner publicado. Vazia = todos no provisório. */
export const BANNERS: ReadonlySet<string> = new Set<string>([])

export function bannerOf(body: BodyId | null | undefined): string | null {
  return body && BANNERS.has(body) ? `${BASE}/${body}.webp` : null
}
