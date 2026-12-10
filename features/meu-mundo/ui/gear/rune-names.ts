// features/meu-mundo/ui/gear/rune-names.ts — Runas v2 (09/12/2026): nomes que a tela mostra para uma runa.
// A regra (graus, conjuntos, chaves) mora no servidor (`rules/runesV2.js`); aqui só os rótulos traduzidos.

type Tr = (key: string, fallback: string) => string

/** Os 7 conjuntos (um por Domínio), na ordem da travessia, e o de Conservação (F5). */
export const RUNE_SET_NAME: Record<string, string> = {
  noctis: "Lua de Noctis",
  zephyra: "Tempestade de Zéphyra",
  maru: "Maré de Marú",
  aeryn: "Engenharia Arcana de Aeryn",
  kragor: "Chama Eterna de Kragor",
  iris: "Prisma de Íris",
  varkos: "Estandarte de Varkos",
  // F5: conjunto de utilidade (fora dos Domínios): as runas dele na peça cortam o desgaste
  conservacao: "Conservação",
}

/** As 7 chaves da luta que uma runa pode ter (o rótulo da tela de Status). */
export const RUNE_KEY_NAME: Record<string, string> = {
  dmg: "Dano",
  def: "Defesa",
  hp: "Vida",
  acc: "Acuracidade",
  spd: "Velocidade",
  int: "Inteligência",
  dex: "Destreza",
}

const ROMAN = ["I", "II", "III", "IV", "V"]
/** Grau → classe de raridade (cor/selo), igual ao `GRADE_RANK` da regra: I=D, II=C, III=A, IV=SS, V=Lendária. */
export const GRADE_RANK = ["D", "C", "A", "SS", "legendary"] as const
export const gradeRank = (g: number) => GRADE_RANK[Math.max(1, Math.min(5, Math.floor(g || 1))) - 1]
export const gradeRoman = (g: number) => ROMAN[Math.max(1, Math.min(5, Math.floor(g))) - 1]

export const runeSetName = (id: string | null | undefined, t: Tr) => (id && RUNE_SET_NAME[id] ? t(`mmRuneSet_${id}`, RUNE_SET_NAME[id]) : "")
export const runeKeyName = (k: string, t: Tr) => t(`mmRuneKey_${k}`, RUNE_KEY_NAME[k] || k)

/** "Runa de Dano II · Chama Eterna de Kragor" */
export function runeName(r: { key?: string; grade?: number; set?: string | null }, t: Tr) {
  const base = t("mmRuneOf", "Runa de {key} {grade}")
    .replace("{key}", r.key ? runeKeyName(r.key, t) : "?")
    .replace("{grade}", gradeRoman(r.grade || 1))
  const set = runeSetName(r.set, t)
  return set ? `${base} · ${set}` : base
}

/** Id sintético que o painel das Convocações usa para mostrar a runa sorteada (`rune:<set>:<key>:<grau>`). */
export const runeRevealId = (r: { key?: string; grade?: number; set?: string | null }) => `rune:${r.set || "-"}:${r.key || "-"}:${r.grade || 1}`
export function parseRuneRevealId(id: string): { key: string; grade: number; set: string | null } | null {
  const m = /^rune:([a-z-]+):([a-z-]+):(\d)$/.exec(id)
  return m ? { set: m[1] === "-" ? null : m[1], key: m[2], grade: Number(m[3]) } : null
}
