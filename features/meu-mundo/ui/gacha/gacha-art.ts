// features/meu-mundo/ui/gacha/gacha-art.ts — 03/12/2026: arte das Convocações (key art 16:9 em estilo anime).
//
// Cada banner troca a arte do topo E o fundo da janela inteira: Personagens = o alvo escolhido; Armas = roda
// entre as armas SSR, Lendárias e Divinas; Proteções = o conjunto da peça-alvo (sem alvo, roda os conjuntos).
// Arte nova: só pôr o arquivo em public/meu-mundo/convocacao/v1/ e o id na lista daqui.

import type { Rank } from "../kit/aether-tokens"

const BASE = "/meu-mundo/convocacao/v1"

export type GachaArt = { src: string; small: string; rank?: Rank }

const art = (name: string, rank?: Rank): GachaArt => ({ src: `${BASE}/${name}.webp`, small: `${BASE}/${name}-1024.webp`, rank })

/** Personagens jogáveis com banner próprio (id da espécie = id do alvo no servidor). */
const CHARACTER_ART = new Set(["brutamontes", "ciborgue", "garras", "golem", "cavaleiro", "noctis", "zephyra", "maru", "aeryn", "kragor", "iris", "varkos"])

/** Armas e escudos SSR / Lendários / Divinos com banner próprio, na ordem em que a vitrine roda. */
const WEAPON_ART: [string, Rank][] = [
  ["cajado_cosmos", "divine"],
  ["cajado_aurora_viva", "divine"],
  ["espada_pira", "divine"],
  ["espada_ceu", "divine"],
  ["pesada_panteao", "divine"],
  ["pesada_eclipse", "divine"],
  ["arco_oito_estrelas", "divine"],
  ["fogo_celeste", "divine"],
  ["fogo_cometa", "divine"],
  ["escudo_pira", "divine"],
  ["escudo_ceu", "divine"],
  ["linha_primeira_chama", "legendary"],
  ["linha_tridente_mares", "legendary"],
  ["linha_lamina_correntes", "legendary"],
  ["linha_martelo_incandescente", "legendary"],
  ["linha_sabre_vendaval", "legendary"],
  ["linha_arco_prismatico", "legendary"],
  ["linha_garras_lunares", "legendary"],
  ["linha_arco_bronze_vivo", "legendary"],
  ["linha_cajado_moldes", "legendary"],
  ["cajado_farao", "legendary"],
  ["cajado_dragao_ouro", "legendary"],
  ["cajado_geada_eterna", "legendary"],
  ["cajado_vulcao", "legendary"],
  ["cajado_fenix", "legendary"],
  ["espada_grande_dragao", "legendary"],
  ["espada_osso_dourado", "legendary"],
  ["espada_fenix_dourada", "legendary"],
  ["espada_cristal_gelo", "legendary"],
  ["espada_vazio_violeta", "legendary"],
  ["espada_abismo", "SSR"],
  ["espada_alvorada", "SSR"],
  ["espada_morkhan", "SSR"],
  ["pesada_espinhos", "SSR"],
  ["pesada_praga", "SSR"],
  ["pesada_neon", "SSR"],
  ["arco_estrelas", "SSR"],
  ["arco_dragao", "SSR"],
  ["arco_rubro", "SSR"],
  ["fogo_pulso", "SSR"],
  ["fogo_assalto", "SSR"],
  ["fogo_sombra", "SSR"],
  ["escudo_alvorada", "SSR"],
  ["escudo_fe", "SSR"],
  ["escudo_fera", "SSR"],
  ["cajado_anel_dourado", "SSR"],
  ["cajado_asas_cristal", "SSR"],
  ["cajado_lua_prata", "SSR"],
  ["cajado_estrela_violeta", "SSR"],
  ["cajado_crescente_gelo", "SSR"],
  ["cajado_sol_ambar", "SSR"],
  ["cajado_coroa_solar", "SSR"],
  ["cajado_deserto_rosa", "SSR"],
  ["espada_gemea_negra", "SSR"],
  ["espada_magma", "SSR"],
  ["espada_gemea_dourada", "SSR"],
  ["espada_paladino", "SSR"],
  ["pesada_foice_brasa", "SSR"],
  ["espada_crepusculo", "SSR"],
]

/** Conjuntos de proteção com banner (as 4 peças montadas): prefixo do id da peça → classe. */
const SET_ART: [string, Rank][] = [
  ["pira", "divine"],
  ["ceu", "divine"],
  ["aurion", "legendary"],
  ["morkhan", "legendary"],
  ["zephyra", "legendary"],
  ["bastor", "legendary"],
  ["dragao", "SSR"],
]

export const WEAPON_ARTS: GachaArt[] = WEAPON_ART.map(([id, rank]) => art(`arma-${id}`, rank))
export const SET_ARTS: GachaArt[] = SET_ART.map(([id, rank]) => art(`conjunto-${id}`, rank))

export const characterArt = (id: string | null): GachaArt | null => (id && CHARACTER_ART.has(id) ? art(`personagem-${id}`) : null)

/** Peça de proteção → banner do conjunto dela (null se o conjunto não tem arte). */
export const pieceSetArt = (pieceId: string | null): GachaArt | null => {
  if (!pieceId) return null
  const set = SET_ART.find(([s]) => pieceId.startsWith(`${s}_`))
  return set ? art(`conjunto-${set[0]}`, set[1]) : null
}

/** Personagem sem alvo escolhido ainda: roda entre todos. */
export const CHARACTER_ARTS: GachaArt[] = [...CHARACTER_ART].map((id) => art(`personagem-${id}`))
