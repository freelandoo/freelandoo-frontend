// features/meu-mundo/laminas/combat-av/archetypes.ts — o JEITO DE LUTAR de cada corpo no motor Combat AV (07/12).
//
// O elenco inteiro (58 assinaturas) entra no motor, mas os movimentos do Kimodo são feitos por
// ARQUÉTIPO (a arma e a postura), não por personagem: cajado, espada, pesada, garras, arco, arma de
// fogo, mãos livres e manopla. Zephyra e Golem têm os seus (piloto). O arquétipo sai dos MESMOS sinais
// que já escolhem os golpes do corpo em laminas-game.ts (bow, gun, brute, claws, clan…), então o gesto
// novo nunca briga com a arma que está na mão.
//
// Sem Babylon: avatars.ts lê a lista de clipes daqui.

export type AvArch = "st" | "sw" | "hm" | "cl" | "bw" | "gn" | "bx" | "hd" | "m1" | "cn" | "zp" | "gl"

/** Prefixo dos clipes no jogo (anim-kimodo-<arch>-k1.glb): st → KstIdle, KstSlash… */
const PREFIX: Record<AvArch, string> = { st: "Kst", sw: "Ksw", hm: "Khm", cl: "Kcl", bw: "Kbw", gn: "Kgn", bx: "Kbx", hd: "Khd", m1: "Km1", cn: "Kcn", zp: "Kz", gl: "Kg" }

// 08/12 (Alex: "liga tudo já pra eu testar"): as 10 famílias passam a tocar os golpes do Tripo por família de arma
// (texto→movimento, mesmos nomes K<arch><Move>; MEU MUNDO 3D/pipeline/locomocao/tripo-anim/FAMILIAS.md, spec-fam.json).
// t2 (08/12): o mesmo arquivo ganha ataques comuns, combo, levar golpe e morrer (family/common.ts, spec-fam2.json).
// Os anim-kimodo-<arch>-k1.glb ficam no public para voltar trocando só o nome. Zephyra e Golem seguem com a ficha à mão.
export const KIMODO_ARCH_FILE: Record<AvArch, string> = {
  st: "anim-tripo-st-t2.glb",
  sw: "anim-tripo-sw-t2.glb",
  hm: "anim-tripo-hm-t2.glb",
  cl: "anim-tripo-cl-t2.glb",
  bw: "anim-tripo-bw-t2.glb",
  gn: "anim-tripo-gn-t2.glb",
  bx: "anim-tripo-bx-t2.glb",
  hd: "anim-tripo-hd-t2.glb",
  m1: "anim-tripo-m1-t2.glb",
  cn: "anim-tripo-cn-t2.glb",
  zp: "anim-kimodo-zephyra-k2.glb",
  gl: "anim-kimodo-golem-k2.glb",
}

export type AvMove = "Idle" | "Slash" | "Dash" | "Shield" | "Ult" | "Atk1" | "Atk2" | "Atk3" | "Atk4" | "Combo" | "Hit" | "Die"
export const archClip = (a: AvArch, m: AvMove) => `${PREFIX[a]}${m}`

/** Pesado = carga mais longa, mistura mais lenta, inclina pouco. */
export const ARCH_WEIGHT: Record<AvArch, "light" | "mid" | "heavy"> = { st: "light", sw: "mid", hm: "heavy", cl: "mid", bw: "light", gn: "mid", bx: "mid", hd: "light", m1: "light", cn: "mid", zp: "light", gl: "heavy" }

export interface ArchFlags {
  body: string
  ring: boolean
  claws: boolean
  stoneHero: boolean
  bow: boolean
  gun: boolean
  brute: boolean
  clan: "raposa" | "vampiro" | null
}

/**
 * Quem solta os poderes com as MÃOS (pedido do Alex, 07/12): Manopla e Brasa. A arma fica nas costas e
 * brilha antes de soltar; só o golpe básico usa a arma. Jovem = as duas mãos; adulto = uma: o Brasa a
 * direita, a Manopla o canhão do braço esquerdo.
 */
export type CastHands = "two" | "right" | "left"
export function castHandsOf(body: string): CastHands | null {
  const m = /^(vampiro_brasa|vampira_brasa|raposa_manopla|raposa_manopla_f)(_jovem)?$/.exec(body)
  if (!m) return null
  if (m[2]) return "two"
  return m[1].startsWith("raposa") ? "left" : "right"
}

/** Corpo + sinais da luta → arquétipo (null = ringue do Boxe, fica no sistema de sempre). */
export function archOf(f: ArchFlags): AvArch | null {
  if (f.ring) return null
  const b = f.body.replace(/_jovem$/, "")
  if (b === "zephyra") return "zp"
  if (f.stoneHero) return "gl"
  if (f.claws) return "cl"
  if (f.bow) return "bw"
  if (f.gun) return "gn"
  if (f.brute) return "hm"
  const hands = castHandsOf(f.body)
  if (hands) return hands === "two" ? "hd" : hands === "left" ? "cn" : "m1"
  if (f.clan === "raposa") return "st"
  if (f.clan === "vampiro") return "sw"
  return "bx"
}
