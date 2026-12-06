// features/meu-mundo/clan-lines.ts — 05/12: as LINHAS DE CORPO das classes.
//
// Pedido do Alex: além do jovem magrinho que vira musculoso (raposa/vampiro de sempre), personagens
// bem diferentes. 06/12, pelas inspirações dele (MEU MUNDO 3D/arte/personagens-novos/PLANO.md): 4
// desenhos com menino e menina — Brasa e Rochedo (vampiros), Manopla e Bruxa (raposas). Regra em characters/rules.ts
// (LINE_SPECIES: espécie de sexo fixo, jovem `<id>_jovem` → adulto `<id>`, kit da luta); aqui só o
// que é desenho: corpos, nomes, alturas do modelo e o PROVISÓRIO.
//
// Provisório (até o Tripo do Alex chegar): o corpo usa o GLB da classe (vampiro/vampira/raposa…)
// com a largura mudada no nó do esqueleto (LINE_SHAPE) e o retrato da arte nova quando já existe
// (ui/portraits.ts). Chegou o modelo: pipeline/npcs (npc_list.py) + build_deuses.py como os
// monstros v3, arquivo `avatar-<corpo>-p4.glb`; tirar o corpo de LINE_STANDIN e pôr a altura
// do modelo em LINE_MODEL_H (front e meuMundoHeights.js no back).

import type { ClanBody } from "./classes"

export const LINE_BODIES = [
  "vampiro_brasa_jovem", "vampiro_brasa",
  "vampira_brasa_jovem", "vampira_brasa",
  "vampiro_rochedo_jovem", "vampiro_rochedo",
  "vampira_rochedo_jovem", "vampira_rochedo",
  "raposa_manopla_jovem", "raposa_manopla",
  "raposa_manopla_f_jovem", "raposa_manopla_f",
  "raposa_bruxa_jovem", "raposa_bruxa",
  "raposa_bruxa_f_jovem", "raposa_bruxa_f",
] as const
export type LineBody = (typeof LINE_BODIES)[number]
/** O adulto de cada linha (o id da espécie). */
export type LineSpecies = "vampiro_brasa" | "vampira_brasa" | "vampiro_rochedo" | "vampira_rochedo" | "raposa_manopla" | "raposa_manopla_f" | "raposa_bruxa" | "raposa_bruxa_f"

export const isLineBody = (id: string | null | undefined): id is LineBody => (LINE_BODIES as readonly string[]).includes(id ?? "")
/** Mapa por corpo de linha a partir de uma função (para os Record<BodyId, …>). */
export const byLineBody = <T>(f: (b: LineBody) => T) => Object.fromEntries(LINE_BODIES.map((b) => [b, f(b)])) as Record<LineBody, T>
/** Espécie (= corpo adulto) de um corpo de linha. */
export const lineSpeciesOf = (b: LineBody): LineSpecies => b.replace(/_jovem$/, "") as LineSpecies
export const isYoungLine = (b: LineBody) => b.endsWith("_jovem")
const isFemLine = (b: LineBody) => /^vampira_|_f(_jovem)?$/.test(b)

/**
 * Corpo da classe que empresta o GLB enquanto o modelo próprio não chega (o mesmo sexo e a mesma fase).
 * Corpo fora daqui = já tem `avatar-<corpo>-p4.glb` próprio.
 */
export const LINE_STANDIN: Partial<Record<LineBody, ClanBody>> = byLineBody((b): ClanBody => {
  const fox = b.startsWith("raposa")
  const fem = isFemLine(b)
  if (isYoungLine(b)) return fox ? (fem ? "raposa_f" : "raposa") : fem ? "vampira" : "vampiro"
  return fox ? (fem ? "raposa_adulta" : "raposa_adulto") : fem ? "vampira_adulta" : "vampiro_adulto"
})

/** Altura dos GLB das classes (heights.ts): o provisório nasce do tamanho do corpo emprestado. */
const STANDIN_H: Record<string, number> = { vampiro: 1.7, raposa: 1.7, vampira: 1.65, raposa_f: 1.65, vampiro_adulto: 2.7, vampira_adulta: 2.7, raposa_adulto: 2.7, raposa_adulta: 2.7 }
/** Altura do modelo próprio (m) quando chegar: a do personagem na regra (characters/rules LINE_DEFS). */
const LINE_MODEL_H: Partial<Record<LineBody, number>> = {}
/** Altura do MODELO de cada corpo de linha (heights.ts). A sala escala para a altura de agora (rules). */
export const lineBodyHeight = (b: LineBody): number => LINE_MODEL_H[b] ?? STANDIN_H[LINE_STANDIN[b] ?? "vampiro"] ?? 1.7

/**
 * Silhueta do provisório: largura (x) e profundidade (z) no nó do esqueleto, sobre o corpo emprestado.
 * Brasa fininho; Rochedo troncudo → gigante (a altura de 4 m vem da regra); Manopla forte; Bruxa jovem é um bichinho.
 */
const SHAPE_OF: Record<LineSpecies, [young: { w: number; d: number }, adult: { w: number; d: number }]> = {
  vampiro_brasa: [{ w: 0.8, d: 0.84 }, { w: 0.82, d: 0.86 }],
  vampira_brasa: [{ w: 0.8, d: 0.84 }, { w: 0.82, d: 0.86 }],
  vampiro_rochedo: [{ w: 1.25, d: 1.2 }, { w: 1.5, d: 1.38 }],
  vampira_rochedo: [{ w: 1.22, d: 1.18 }, { w: 1.42, d: 1.32 }],
  raposa_manopla: [{ w: 1.1, d: 1.08 }, { w: 1.15, d: 1.1 }],
  raposa_manopla_f: [{ w: 1.05, d: 1.04 }, { w: 1.08, d: 1.05 }],
  raposa_bruxa: [{ w: 1.15, d: 1.15 }, { w: 1.05, d: 1.04 }],
  raposa_bruxa_f: [{ w: 1.12, d: 1.12 }, { w: 0.95, d: 0.96 }],
}
export const LINE_SHAPE: Partial<Record<LineBody, { w: number; d: number }>> = byLineBody((b) => SHAPE_OF[lineSpeciesOf(b)][isYoungLine(b) ? 0 : 1])
/** Silhueta que vale agora (só enquanto o corpo usa o GLB emprestado). */
export const lineShapeOf = (b: string): { w: number; d: number } | null => (isLineBody(b) && LINE_STANDIN[b] ? LINE_SHAPE[b] ?? null : null)

/** Nome de cada linha (pt; a tela traduz por `lineBody_<espécie>`). Adulto não muda o nome. */
export const LINE_NAME_PT: Record<LineSpecies, string> = {
  vampiro_brasa: "Vampiro Brasa",
  vampira_brasa: "Vampira Brasa",
  vampiro_rochedo: "Vampiro Rochedo",
  vampira_rochedo: "Vampira Rochedo",
  raposa_manopla: "Raposo Manopla",
  raposa_manopla_f: "Raposa Manopla",
  raposa_bruxa: "Raposo Bruxo",
  raposa_bruxa_f: "Raposa Bruxa",
}
/** O jeito do corpo, para a escolha (pt; chave `lineBodyHint_<espécie>`). */
export const LINE_HINT_PT: Record<LineSpecies, string> = {
  vampiro_brasa: "Diabrete magrelo; adulto vira um demônio de chama roxa, de espada.",
  vampira_brasa: "Diabrete magrela; adulta vira uma demônia de chama roxa, de espada.",
  vampiro_rochedo: "Demônio forte; adulto vira um gigante de armadura de 4 m, de martelo.",
  vampira_rochedo: "Demônia parruda; adulta vira uma gigante de armadura, de martelo.",
  raposa_manopla: "Manoplas mecânicas mágicas: atira com as mãos, o cajado fica nas costas.",
  raposa_manopla_f: "Manoplas mecânicas mágicas: atira com as mãos, o cajado fica nas costas.",
  raposa_bruxa: "Raposinho bruxo de chapéu; adulto vira um bruxo encapuzado, de cajado.",
  raposa_bruxa_f: "Raposinha bruxa de chapéu; adulta vira uma bruxa encapuzada, de cajado.",
}

type Tr = (key: string, fallback: string) => string
export const lineBodyName = (b: LineBody, t: Tr) => {
  const s = lineSpeciesOf(b)
  return t(`lineBody_${s}`, LINE_NAME_PT[s])
}
export const lineBodyNames = (t: Tr) => byLineBody((b) => lineBodyName(b, t))
