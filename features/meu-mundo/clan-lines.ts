// features/meu-mundo/clan-lines.ts — 05/12: as LINHAS DE CORPO das classes.
//
// Pedido do Alex: além do jovem magrinho que vira musculoso (raposa/vampiro de sempre), personagens
// bem diferentes. 06/12, pelas inspirações dele (MEU MUNDO 3D/arte/personagens-novos/PLANO.md): 4
// desenhos com menino e menina — Brasa e Rochedo (vampiros), Manopla e Bruxa (raposas). Regra em characters/rules.ts
// (LINE_SPECIES: espécie de sexo fixo, jovem `<id>_jovem` → adulto `<id>`, kit da luta); aqui só o
// que é desenho: corpos, nomes, alturas do modelo e o PROVISÓRIO.
//
// 07/12: os 16 corpos chegaram do Tripo do Alex (MEU MUNDO 3D/arte/personagens-novos/tripo, MAPA.md) →
// pipeline/npcs (npc_list.py LINHAS) + build_deuses.py como os monstros v3, arquivo `avatar-<corpo>-p4.glb`.
// LINE_OWN_GLB diz quem já tem modelo (todos); LINE_STANDIN segue como o corpo da classe de referência
// (retrato do adulto até a arte dele chegar, ui/portraits.ts) e LINE_MODEL_H tem a altura de cada modelo.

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

/** Corpo da classe de referência de cada linha (o mesmo sexo e a mesma fase): retrato provisório e GLB emprestado. */
export const LINE_STANDIN: Partial<Record<LineBody, ClanBody>> = byLineBody((b): ClanBody => {
  const fox = b.startsWith("raposa")
  const fem = isFemLine(b)
  if (isYoungLine(b)) return fox ? (fem ? "raposa_f" : "raposa") : fem ? "vampira" : "vampiro"
  return fox ? (fem ? "raposa_adulta" : "raposa_adulto") : fem ? "vampira_adulta" : "vampiro_adulto"
})
/** Corpos que já têm `avatar-<corpo>-p4.glb` próprio (07/12: os 16); fora daqui, o GLB de LINE_STANDIN. */
export const LINE_OWN_GLB: ReadonlySet<LineBody> = new Set(LINE_BODIES)
/** O GLB emprestado de um corpo de linha (null = tem o próprio). */
export const lineBorrowOf = (b: LineBody): ClanBody | null => (LINE_OWN_GLB.has(b) ? null : LINE_STANDIN[b] ?? null)
/**
 * Versão do arquivo próprio quando o corpo foi refeito (GLB publicado não se sobrescreve: nome novo).
 * 09/12 `a1`: Brasa adultos regerados em A-pose (braços a ~35° do corpo, asas longe do ombro) — o bíceps esticava.
 */
const LINE_FILE_TAG: Partial<Record<LineBody, string>> = { vampiro_brasa: "a1", vampira_brasa: "a1" }
/**
 * Versão só do GLB, quando o corpo muda sem mudar a pele (a textura continua a do LINE_FILE_TAG).
 * 10/12 `t1`: Brasa adulto com ossos de rabo (Tail1…Tail6, pipeline/rigging/add_tail_chain.py) para o rabo vivo
 * (engine/tail-sway.ts); malha e pesos fora do rabo iguais ao `-a1`.
 * 10/12 `t2`: + 3 ossos em cada asa (WingL1…3 / WingR1…3, pipeline/rigging/add_wing_chain.py) para as asas batendo
 * (engine/wing-flap.ts); a asa sai do ombro/braço e fica no Spine2; fora das asas igual ao `-t1`.
 */
const LINE_GLB_TAG: Partial<Record<LineBody, string>> = {
  vampiro_brasa: "t2",
  // 10/12 `w1`: os mesmos ossos de asa nos outros Brasa (pipeline/rigging/add_wing_chain.py; fora das asas igual)
  // 10/12 `wt1`: + ossos de rabo Tail1…6 por cima do `w1` (add_tail_chain.py --tip longe --root-geo auto)
  // `wt1e1`: + ossos de orelha (orelha de morcego dos jovens; add_ear_bone.py, engine/ear-twitch.ts)
  vampira_brasa: "wt1", vampiro_brasa_jovem: "wt1e1", vampira_brasa_jovem: "wt1e1",
  vampiro_rochedo_jovem: "w1", vampira_rochedo_jovem: "w1", vampiro_rochedo: "w1", vampira_rochedo: "w1",
  // 10/12 `t1` (sem asa): ossos de rabo Tail1…6 (add_tail_chain.py --tip longe --root-geo auto) para o rabo vivo;
  // `…e1` = + ossos de orelha EarL1/2, EarR1/2 (add_ear_bone.py) para as orelhas mexendo (engine/ear-twitch.ts)
  // 11/12 `t1e1m1` (Alex: "as manoplas estão todas distorcidas", "o canhão do Manopla adulto"): manopla/canhão
  // inteiros no osso da mão (Rig Doctor receita `maos`: costuras + mãos rígidas); mão nos clipes 170→6 (canhão do
  // adulto), 247→6 (adulta), 362→22 (fêmea jovem); fora das mãos igual ao `-t1e1`
  raposa_manopla: "t1e1m1", raposa_manopla_f: "t1e1m1", raposa_manopla_jovem: "t1e1m1", raposa_manopla_f_jovem: "t1e1m1",
  raposa_bruxa: "t1e1", raposa_bruxa_f: "t1e1", raposa_bruxa_jovem: "t1e1", raposa_bruxa_f_jovem: "t1e1",
}
/** `avatar-<corpo>-p4.glb` / `avatar-<corpo>-basecolor-1024.jpg`, ou com a versão nova (`-a1`). */
export const lineOwnFile = (b: LineBody, kind: "glb" | "basecolor"): string => {
  const tag = LINE_FILE_TAG[b]
  if (kind === "glb") return `avatar-${b}-${LINE_GLB_TAG[b] ?? tag ?? "p4"}.glb`
  return `avatar-${b}${tag ? `-${tag}` : ""}-basecolor-1024.jpg`
}

/** Altura dos GLB das classes (heights.ts): o provisório nasce do tamanho do corpo emprestado. */
const STANDIN_H: Record<string, number> = { vampiro: 1.7, raposa: 1.7, vampira: 1.65, raposa_f: 1.65, vampiro_adulto: 2.7, vampira_adulta: 2.7, raposa_adulto: 2.7, raposa_adulta: 2.7 }
/** Altura do modelo próprio (m): a do personagem na regra (characters/rules LINE_DEFS; npc_list.py LINHAS `h`). */
const LINE_MODEL_H: Partial<Record<LineBody, number>> = {
  vampiro_brasa_jovem: 1.7, vampiro_brasa: 2.9, vampira_brasa_jovem: 1.65, vampira_brasa: 2.85,
  vampiro_rochedo_jovem: 1.6, vampiro_rochedo: 2.8, vampira_rochedo_jovem: 1.6, vampira_rochedo: 2.7,
  raposa_manopla_jovem: 1.7, raposa_manopla: 2.8, raposa_manopla_f_jovem: 1.65, raposa_manopla_f: 2.7,
  raposa_bruxa_jovem: 1.3, raposa_bruxa: 2.8, raposa_bruxa_f_jovem: 1.3, raposa_bruxa_f: 2.7,
}
/** Altura do MODELO de cada corpo de linha (heights.ts). A sala escala para a altura de agora (rules). */
export const lineBodyHeight = (b: LineBody): number => LINE_MODEL_H[b] ?? STANDIN_H[lineBorrowOf(b) ?? "vampiro"] ?? 1.7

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
export const lineShapeOf = (b: string): { w: number; d: number } | null => (isLineBody(b) && lineBorrowOf(b) ? LINE_SHAPE[b] ?? null : null)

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
  vampiro_brasa: "Diabrete de orelhonas; adulto vira um demônio de armadura de pedra, de espada.",
  vampira_brasa: "Diabrete de orelhonas; adulta vira uma demônia de armadura de pedra, de espada.",
  vampiro_rochedo: "Demônio de rachaduras brilhando; adulto de cabelo branco e sobretudo prata, de martelo.",
  vampira_rochedo: "Demônia de rachaduras brilhando; adulta de cabelo branco e sobretudo prata, de martelo.",
  raposa_manopla: "Manoplas de latão: atira com as mãos; adulto vira mecha de mão e canhão.",
  raposa_manopla_f: "Manoplas de latão: atira com as mãos; adulta vira mecha de mão e canhão.",
  raposa_bruxa: "Raposinho bruxo de chapéu; adulto vira fera de juba com cristal verde, de cajado.",
  raposa_bruxa_f: "Raposinha bruxa de chapéu; adulta vira fera de juba com cristal verde, de cajado.",
}
/** A família de uma linha (o desenho, com menino e menina): brasa, rochedo, manopla, bruxa. */
export type LineFamily = "brasa" | "rochedo" | "manopla" | "bruxa"
export const lineFamilyOf = (s: LineSpecies): LineFamily => s.split("_")[1] as LineFamily
/** Nome da família na escolha (pt; chave `lineFamily_<família>`). */
export const LINE_FAMILY_PT: Record<LineFamily, string> = { brasa: "Brasa", rochedo: "Rochedo", manopla: "Manopla", bruxa: "Bruxa" }

type Tr = (key: string, fallback: string) => string
export const lineBodyName = (b: LineBody, t: Tr) => {
  const s = lineSpeciesOf(b)
  return t(`lineBody_${s}`, LINE_NAME_PT[s])
}
export const lineBodyNames = (t: Tr) => byLineBody((b) => lineBodyName(b, t))
