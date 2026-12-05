// features/meu-mundo/monster-bodies.ts — 04/12: os MONSTROS DOS DOMÍNIOS v3 (Tripo do Alex).
//
// Cinco por Domínio, do M1 (o mais fraco) ao M5 (golem), híbridos dos bichos do tema do deus
// (planos/2026-12-04-monstros-dominios-v3.md). Mesma receita dos NPCs (pipeline/npcs: npc_list.py
// MONSTROS + build_deuses.py, ~7 mil tris, textura 1024/512) e todas as animações do Sergio.
// Andam soltos nos setores comuns, armados (MonsterModel). Desde 04/12 também são personagem de teste do
// admin (characters/rules.ts kind monster): estão em BODY_IDS, mas fora do CHECK chk_mm_avatar_body.
// A Floresta Vermelha e o Colosso Prismático (M5 da Orbital) chegaram no mesmo dia, à parte.

import { shopHeavy, shopStaff, shopSword } from "./engine/shop-swords"

export const MONSTER_BODIES = [
  "mon_corujinha", "mon_texugo", "mon_cervo", "mon_urso_casca", "mon_rei_gorila",
  "mon_suricato", "mon_chacal", "mon_abutre", "mon_carneiro", "mon_bisao",
  "mon_pinguim", "mon_foca", "mon_tubarao", "mon_morsa", "mon_leviata",
  "mon_pardal", "mon_corvo", "mon_gaviao", "mon_casuar", "mon_condor",
  "mon_salamandra", "mon_bode", "mon_javali", "mon_crocodilo", "mon_tatu",
  "mon_androide", "mon_sentinela", "mon_camaleao", "mon_mech_leao", "mon_colosso",
  "mon_corvo_escudeiro", "mon_hiena", "mon_lobo_guerra", "mon_rinoceronte", "mon_elefante",
] as const
export type MonsterBody = (typeof MONSTER_BODIES)[number]

export const isMonsterBody = (id: string | null | undefined): id is MonsterBody => (MONSTER_BODIES as readonly string[]).includes(id ?? "")

/** Mapa por corpo de monstro a partir de uma função (para os Record<BodyId, …>). */
export const byMonsterBody = <T>(f: (b: MonsterBody) => T) => Object.fromEntries(MONSTER_BODIES.map((b) => [b, f(b)])) as Record<MonsterBody, T>

/** Porte (1 = M1 … 5 = M5). */
const TIER: Record<MonsterBody, 1 | 2 | 3 | 4 | 5> = {
  mon_corujinha: 1, mon_texugo: 2, mon_cervo: 3, mon_urso_casca: 4, mon_rei_gorila: 5,
  mon_suricato: 1, mon_chacal: 2, mon_abutre: 3, mon_carneiro: 4, mon_bisao: 5,
  mon_pinguim: 1, mon_foca: 2, mon_tubarao: 3, mon_morsa: 4, mon_leviata: 5,
  mon_pardal: 1, mon_corvo: 2, mon_gaviao: 3, mon_casuar: 4, mon_condor: 5,
  mon_salamandra: 1, mon_bode: 2, mon_javali: 3, mon_crocodilo: 4, mon_tatu: 5,
  mon_androide: 1, mon_sentinela: 2, mon_camaleao: 3, mon_mech_leao: 4, mon_colosso: 5,
  mon_corvo_escudeiro: 1, mon_hiena: 2, mon_lobo_guerra: 3, mon_rinoceronte: 4, mon_elefante: 5,
}
export const monsterTier = (b: MonsterBody) => TIER[b]

/** Altura no jogo (m; a escala mora no GLB, npc_list.py `_H`): M1 1,5 · M2 2,2 · M3 2,5 · M4 3,0 · M5 4,0. */
const TIER_H = [1.5, 2.2, 2.5, 3.0, 4.0]
export const monsterBodyHeight = (b: MonsterBody) => TIER_H[monsterTier(b) - 1]

/** Nome de cada um (pt; a tela traduz por `domFoe_<id>`). */
export const MONSTER_NAME_PT: Record<MonsterBody, string> = {
  mon_corujinha: "Corujinha-Aprendiz", mon_texugo: "Texugo-Batedor", mon_cervo: "Cervo-Guerreiro", mon_urso_casca: "Urso de Casca", mon_rei_gorila: "Rei-Gorila de Musgo Lunar",
  mon_suricato: "Suricato-Vigia", mon_chacal: "Chacal de Areia", mon_abutre: "Abutre Para-raios", mon_carneiro: "Carneiro-Tempestade", mon_bisao: "Colosso-Bisão de Arenito",
  mon_pinguim: "Pinguim-Grumete", mon_foca: "Foca-Arpoeira", mon_tubarao: "Tubarão-Martelo de Gelo", mon_morsa: "Morsa-Marinheiro", mon_leviata: "Leviatã Urso-Polar de Gelo",
  mon_pardal: "Pardal de Engrenagem", mon_corvo: "Corvo-Mecânico", mon_gaviao: "Gavião-Rebitador", mon_casuar: "Casuar de Bronze", mon_condor: "Condor-Caldeira",
  mon_salamandra: "Salamandra de Brasa", mon_bode: "Bode de Cinza", mon_javali: "Javali de Magma", mon_crocodilo: "Crocodilo de Lava", mon_tatu: "Titã-Tatu de Magma",
  mon_androide: "Androide-Sonda", mon_sentinela: "Sentinela de Vitral", mon_camaleao: "Ciborgue-Camaleão", mon_mech_leao: "Mech-Leão de Cristal", mon_colosso: "Colosso Prismático",
  mon_corvo_escudeiro: "Corvo-Escudeiro", mon_hiena: "Hiena-Saqueadora", mon_lobo_guerra: "Lobo de Guerra", mon_rinoceronte: "Rinoceronte de Guerra", mon_elefante: "Elefante-Aríete",
}

/** Os cinco de cada Domínio, do M1 ao M5. */
export const MONSTERS_BY_DOMAIN: Partial<Record<string, readonly MonsterBody[]>> = {
  floresta: ["mon_corujinha", "mon_texugo", "mon_cervo", "mon_urso_casca", "mon_rei_gorila"],
  canion: ["mon_suricato", "mon_chacal", "mon_abutre", "mon_carneiro", "mon_bisao"],
  gelo: ["mon_pinguim", "mon_foca", "mon_tubarao", "mon_morsa", "mon_leviata"],
  fabrica: ["mon_pardal", "mon_corvo", "mon_gaviao", "mon_casuar", "mon_condor"],
  vulcao: ["mon_salamandra", "mon_bode", "mon_javali", "mon_crocodilo", "mon_tatu"],
  vermelha: ["mon_corvo_escudeiro", "mon_hiena", "mon_lobo_guerra", "mon_rinoceronte", "mon_elefante"],
  orbital: ["mon_androide", "mon_sentinela", "mon_camaleao", "mon_mech_leao", "mon_colosso"],
}

/**
 * Bando solto de um setor comum: o corpo de cada um (null = a criatura da lore do setor, como antes).
 * Setores 1–2 só o M1; 4–6 do M1 ao M3; o 8 (elite) os golens M4/M5 e um da lore. Domínio sem
 * monstros novos = null (o bando de sempre). A luta é a do setor (o servidor escolhe); o corpo é visual.
 */
export function monsterPackOf(domain: string, sector: number): (MonsterBody | null)[] | null {
  const ms = MONSTERS_BY_DOMAIN[domain]
  if (!ms) return null
  if (sector <= 2) return [ms[0]]
  if (sector <= 6) return [ms[0], ms[1], ms[2]]
  return [...ms.slice(3), null]
}

/**
 * 04/12 (Alex: "pegar armas e distribuir nesses 35 monstros, só não as divinas; quanto mais forte, mais
 * forte a arma, conforme a posição"): a arma de cada um, da loja. 05/12 (auditoria do Alex: "os grandões
 * têm que ter martelo ou machado; os menores dividindo martelo, machado e tal; os pequenininhos não todos
 * de cajado; as cores que mais combinam com as deles"): M5 = martelo ou machado; M3/M4 misturam martelo,
 * machado e espada; M1/M2 metade cajado, metade espada; cor escolhida pelo retrato de cada um contra a foto do MODELO 3D da
 * arma (a miniatura brilha mais que o modelo), nenhuma repetida. Entram as pesadas e espadas antigas da loja (aba Hammers, mm3d-66/67), que têm os martelos.
 * Plano: MEU MUNDO 3D/planos/2026-12-05-armas-e-poderes-monstros.md. É visual: a regra da luta segue a do
 * setor (servidor); o kit do monstro jogável segue a família (characters/rules MONSTER_DEFS).
 */
export const MONSTER_WEAPON: Record<MonsterBody, string> = {
  mon_corujinha: "cajado_perola", mon_texugo: "espada_prata", mon_cervo: "espada_esmeralda", mon_urso_casca: "pesada_lenhador", mon_rei_gorila: "pesada_bigorna",
  mon_suricato: "espada_carmesim", mon_chacal: "espada_arauto", mon_abutre: "cajado_prata_negra", mon_carneiro: "pesada_duas_luas", mon_bisao: "pesada_usina",
  mon_pinguim: "cajado_ancora", mon_foca: "cajado_tridente", mon_tubarao: "pesada_cravos", mon_morsa: "espada_cobre_azul", mon_leviata: "pesada_eter",
  mon_pardal: "cajado_garra_bronze", mon_corvo: "espada_circuito", mon_gaviao: "pesada_caldeira", mon_casuar: "espada_garras_bronze", mon_condor: "pesada_ornada",
  mon_salamandra: "cajado_brasa", mon_bode: "espada_chama", mon_javali: "espada_fogo_vivo", mon_crocodilo: "pesada_rubi", mon_tatu: "pesada_caveira",
  mon_androide: "cajado_safira", mon_sentinela: "cajado_orbe_azul", mon_camaleao: "espada_celeste", mon_mech_leao: "pesada_gume", mon_colosso: "pesada_neon",
  mon_corvo_escudeiro: "espada_silencio", mon_hiena: "espada_cutelo_rubro", mon_lobo_guerra: "espada_rei_carmesim", mon_rinoceronte: "pesada_mitica", mon_elefante: "pesada_lava",
}

/** Família da arma pelo prefixo do item (cajado_/espada_/pesada_). */
export const monsterWeaponFamily = (b: MonsterBody): "cajado" | "espada" | "pesada" => MONSTER_WEAPON[b].split("_")[0] as "cajado" | "espada" | "pesada"

/**
 * Arma na mão do monstro: o arquivo, o ESTILO de luta que a anima (espada/cajado = cortes do Cavaleiro;
 * martelo/machado = golpes do Brutamontes; o golpe da regra que o estilo não tem cai no 1º dele), o
 * comprimento do arquivo (espada 1,065 m e cajado 1,553 m como na luta, laminas-game SWORD_LEN/STAFF_LEN;
 * pesada 3 m) e as cores da arma (rastro).
 */
export function monsterArms(b: MonsterBody): { file: string; style: "cavaleiro" | "brute"; len: number; main: string; edge: string } | null {
  const id = MONSTER_WEAPON[b]
  const fam = monsterWeaponFamily(b)
  const w = fam === "pesada" ? shopHeavy(id) : fam === "cajado" ? shopStaff(id) : shopSword(id)
  if (!w) return null
  const heavy = fam === "pesada"
  return { file: w.file, style: heavy ? "brute" : "cavaleiro", len: heavy ? 3 : fam === "cajado" ? 1.553 : 1.065, main: w.main, edge: w.edge }
}

/** Arma do monstro na PROPORÇÃO do Kragor jovem (Alex, 04/12): martelo de 3 m num corpo de 2,27 m. */
export const MONSTER_ARMS_RATIO = 3 / 2.27
