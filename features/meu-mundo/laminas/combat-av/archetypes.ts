// features/meu-mundo/laminas/combat-av/archetypes.ts — o JEITO DE LUTAR de cada corpo no motor Combat AV (07/12).
//
// O elenco inteiro (58 assinaturas) entra no motor, mas os movimentos do Kimodo são feitos por
// ARQUÉTIPO (a arma e a postura), não por personagem: cajado, espada, pesada, garras, arco, arma de
// fogo, mãos livres e manopla. Zephyra e Golem têm os seus (piloto). O arquétipo sai dos MESMOS sinais
// que já escolhem os golpes do corpo em laminas-game.ts (bow, gun, brute, claws, clan…), então o gesto
// novo nunca briga com a arma que está na mão.
//
// Sem Babylon: avatars.ts lê a lista de clipes daqui.

export type AvArch = "st" | "sw" | "hm" | "cl" | "bw" | "gn" | "bx" | "hd" | "zp" | "gl"

/** Prefixo dos clipes no jogo (anim-kimodo-<arch>-k1.glb): st → KstIdle, KstSlash… */
const PREFIX: Record<AvArch, string> = { st: "Kst", sw: "Ksw", hm: "Khm", cl: "Kcl", bw: "Kbw", gn: "Kgn", bx: "Kbx", hd: "Khd", zp: "Kz", gl: "Kg" }

export const KIMODO_ARCH_FILE: Record<AvArch, string> = {
  st: "anim-kimodo-st-k1.glb",
  sw: "anim-kimodo-sw-k1.glb",
  hm: "anim-kimodo-hm-k1.glb",
  cl: "anim-kimodo-cl-k1.glb",
  bw: "anim-kimodo-bw-k1.glb",
  gn: "anim-kimodo-gn-k1.glb",
  bx: "anim-kimodo-bx-k1.glb",
  hd: "anim-kimodo-hd-k1.glb",
  zp: "anim-kimodo-zephyra-k2.glb",
  gl: "anim-kimodo-golem-k2.glb",
}

export type AvMove = "Idle" | "Slash" | "Dash" | "Shield" | "Ult"
export const archClip = (a: AvArch, m: AvMove) => `${PREFIX[a]}${m}`

/** Pesado = carga mais longa, mistura mais lenta, inclina pouco. */
export const ARCH_WEIGHT: Record<AvArch, "light" | "mid" | "heavy"> = { st: "light", sw: "mid", hm: "heavy", cl: "mid", bw: "light", gn: "mid", bx: "mid", hd: "light", zp: "light", gl: "heavy" }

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
  if (f.clan === "raposa") return /^raposa_manopla/.test(b) ? "hd" : "st"
  if (f.clan === "vampiro") return "sw"
  return "bx"
}
