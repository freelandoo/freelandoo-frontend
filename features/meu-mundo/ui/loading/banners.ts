// features/meu-mundo/ui/loading/banners.ts — o banner de cada personagem na tela de carregamento.
//
// Os banners são feitos à parte em `MEU MUNDO 3D/arte/banners-carregamento/` (ChatGPT/Gemini, key art
// anime com a mesma linha de luz) e publicados por `tools/publicar.py` dessa pasta:
//   - paisagem 16:9 `public/meu-mundo/banners/carregamento/<body>.webp` (personagem à direita,
//     esquerda e faixa de baixo livres para o texto) → lista `BANNERS`;
//   - retrato 9:16 `<body>-v.webp` (personagem em cima, terço de baixo livre) → lista `VERTICAL`.
// Corpo jovem sem arte própria usa a do adulto; com só um dos formatos, ele vale para os dois.
// Corpo sem nenhuma = provisório: o retrato dele (`PORTRAIT`) sobre o fundo escuro.

import type { BodyId } from "../../types"
import { ADULT_OF, isYoungBody } from "../../gods"

const BASE = "/meu-mundo/banners/carregamento"

/** Corpos com banner paisagem publicado. */
export const BANNERS: ReadonlySet<string> = new Set<string>([
  "aeryn", "aeryn_jovem", "aurion", "aurion_jovem", "brutamontes", "cavaleiro", "ciborgue", "ciborgue_jovem", "ekaterina",
  "garras", "garras_jovem", "golem", "iris", "kragor", "kragor_jovem", "maru", "maru_jovem", "morkhan", "noctis", "noctis_jovem",
  "raposa", "raposa_adulta", "raposa_adulto", "sergio", "vampira", "vampira_adulta", "vampiro", "vampiro_adulto", "varkos",
  "varkos_jovem", "zephyra", "zephyra_jovem",  // 07/12: os 16 corpos das linhas (Brasa, Rochedo, Manopla, Bruxa), arte em MEU MUNDO 3D/arte/personagens-novos
  "vampiro_brasa_jovem", "vampiro_brasa", "vampira_brasa_jovem", "vampira_brasa", "vampiro_rochedo_jovem", "vampiro_rochedo",
  "vampira_rochedo_jovem", "vampira_rochedo", "raposa_manopla_jovem", "raposa_manopla", "raposa_manopla_f_jovem", "raposa_manopla_f",
  "raposa_bruxa_jovem", "raposa_bruxa", "raposa_bruxa_f_jovem", "raposa_bruxa_f",
])
/** Corpos com banner retrato (celular em pé) publicado. */
export const VERTICAL: ReadonlySet<string> = new Set<string>([
  "aeryn", "aeryn_jovem", "aurion", "aurion_jovem", "brutamontes", "cavaleiro", "ciborgue", "ekaterina", "garras",
  "garras_jovem", "golem", "iris", "kragor", "maru", "maru_jovem", "morkhan", "morkhan_jovem", "noctis", "noctis_jovem",
  "raposa", "raposa_adulta", "raposa_adulto", "raposa_f", "sergio", "vampira", "vampira_adulta", "vampiro", "vampiro_adulto",
  "varkos", "zephyra", "zephyra_jovem",  // 07/12: os 16 corpos das linhas (Brasa, Rochedo, Manopla, Bruxa), arte em MEU MUNDO 3D/arte/personagens-novos
  "vampiro_brasa_jovem", "vampiro_brasa", "vampira_brasa_jovem", "vampira_brasa", "vampiro_rochedo_jovem", "vampiro_rochedo",
  "vampira_rochedo_jovem", "vampira_rochedo", "raposa_manopla_jovem", "raposa_manopla", "raposa_manopla_f_jovem", "raposa_manopla_f",
  "raposa_bruxa_jovem", "raposa_bruxa", "raposa_bruxa_f_jovem", "raposa_bruxa_f",
])

const candidates = (body: string): string[] => (isYoungBody(body) ? [body, ADULT_OF[body]] : [body])
const pick = (body: string, set: ReadonlySet<string>) => candidates(body).find((b) => set.has(b)) ?? null

/** As duas artes do corpo (`h` paisagem, `v` retrato); null = sem banner. */
export function bannersOf(body: BodyId | null | undefined): { h: string; v: string } | null {
  if (!body) return null
  const h = pick(body, BANNERS)
  const v = pick(body, VERTICAL)
  if (!h && !v) return null
  const hu = h ? `${BASE}/${h}.webp` : `${BASE}/${v}-v.webp`
  const vu = v ? `${BASE}/${v}-v.webp` : hu
  return { h: hu, v: vu }
}

/** A arte paisagem (ou a única que houver). */
export function bannerOf(body: BodyId | null | undefined): string | null {
  return bannersOf(body)?.h ?? null
}
