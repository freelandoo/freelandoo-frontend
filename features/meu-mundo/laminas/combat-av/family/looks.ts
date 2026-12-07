// features/meu-mundo/laminas/combat-av/family/looks.ts — a RECEITA de cada família de efeito (Combat AV, elenco, 07/12).
//
// O elenco tem 58 assinaturas e 13 famílias. Cada família diz COMO o poder se comporta (matéria,
// textura, peso, forma do escudo e do rastro, banco de sons); a assinatura do personagem diz a COR
// (pal) e a FORMA do golpe (strike/rise/back). Assim dois personagens da mesma família se parecem no
// jeito, mas nunca na cor nem na silhueta.
//
// Texturas: máscaras em cinza (o shader pinta pela rampa do personagem). zp_* e gl_* vieram do
// piloto; fx_* são as da família (pipeline/combat-av/comfy/gen_tex.py).

import type { FxFamily } from "../../abilities/signatures"

export type ShieldShape = "spiral" | "plates" | "dome" | "flames" | "orbit"
export type DashShape = "bolt" | "dust" | "streak" | "smoke"

export interface FamilyLook {
  /** Textura que corre ao longo das fitas (lâmina, rastro). */
  streak: string
  /** Grão das partículas. */
  grain: string
  /** Decalque no chão (marca do impacto). */
  ground: string
  /** Casca do escudo / aura. */
  shell: string
  /** Partículas são fumaça opaca (pedra, sombra, guerra) em vez de brilho. */
  smoke: boolean
  /** Gravidade dos grãos (m/s²; negativo = cai). */
  gravity: number
  /** 0 = leve e rápido; 1 = pesado (carga e dissipação mais longas). */
  weight: number
  shield: ShieldShape
  dash: DashShape
  /** Raios tremendo na borda da lâmina (tempestade, prisma). */
  bolts: boolean
  /** Banco de sons: fam_<sfx>_<camada>.mp3 */
  sfx: string
}

const L = (o: Partial<FamilyLook> & Pick<FamilyLook, "streak" | "shield" | "dash" | "sfx">): FamilyLook => ({
  grain: "zp_spark",
  ground: "gl_cracks",
  shell: o.streak,
  smoke: false,
  gravity: -4,
  weight: 0.4,
  bolts: false,
  ...o,
})

export const FAMILY_LOOK: Record<FxFamily, FamilyLook> = {
  blood: L({ streak: "zp_wind_streak", grain: "fx_blood", shell: "zp_wind_streak", gravity: -9, weight: 0.45, shield: "orbit", dash: "streak", sfx: "blood" }),
  ember: L({ streak: "fx_flame", grain: "zp_spark", shell: "fx_flame", gravity: 3, weight: 0.5, shield: "flames", dash: "streak", sfx: "ember" }),
  storm: L({ streak: "zp_wind_streak", grain: "zp_spark", shell: "zp_wind_streak", gravity: -6, weight: 0.15, bolts: true, shield: "spiral", dash: "bolt", sfx: "storm" }),
  stone: L({ streak: "gl_rock", grain: "gl_dust", ground: "gl_cracks", shell: "gl_rock", smoke: true, gravity: -14, weight: 1, shield: "plates", dash: "dust", sfx: "stone" }),
  shadow: L({ streak: "fx_smoke", grain: "fx_smoke", shell: "fx_smoke", smoke: true, gravity: 1.5, weight: 0.4, shield: "spiral", dash: "smoke", sfx: "shadow" }),
  solar: L({ streak: "fx_rays", grain: "zp_spark", ground: "fx_rays", shell: "fx_rays", gravity: 1, weight: 0.5, shield: "dome", dash: "streak", sfx: "solar" }),
  tide: L({ streak: "fx_ripple", grain: "fx_ripple", ground: "fx_ripple", shell: "fx_ripple", gravity: -10, weight: 0.5, shield: "spiral", dash: "streak", sfx: "tide" }),
  prism: L({ streak: "fx_hex", grain: "zp_spark", ground: "fx_hex", shell: "fx_hex", gravity: -2, weight: 0.3, bolts: true, shield: "dome", dash: "streak", sfx: "prism" }),
  gear: L({ streak: "fx_hex", grain: "zp_spark", ground: "fx_hex", shell: "fx_hex", gravity: -12, weight: 0.7, shield: "dome", dash: "streak", sfx: "gear" }),
  steel: L({ streak: "zp_wind_streak", grain: "zp_spark", shell: "zp_wind_streak", gravity: -10, weight: 0.55, shield: "dome", dash: "streak", sfx: "steel" }),
  verdant: L({ streak: "fx_leaf", grain: "fx_leaf", ground: "gl_cracks", shell: "fx_leaf", gravity: -1.5, weight: 0.4, shield: "spiral", dash: "streak", sfx: "verdant" }),
  frost: L({ streak: "fx_ice", grain: "zp_spark", ground: "fx_ice", shell: "fx_ice", gravity: -6, weight: 0.55, shield: "plates", dash: "streak", sfx: "frost" }),
  war: L({ streak: "zp_wind_streak", grain: "gl_dust", shell: "zp_wind_streak", smoke: true, gravity: -9, weight: 0.8, shield: "orbit", dash: "dust", sfx: "war" }),
}

/** Camadas de som de cada família (o que gen_sfx.py gera por família). */
export const FAMILY_SFX_LAYERS = ["slash_cast", "slash_travel", "slash_impact", "dash", "dash_end", "shield_up", "shield_hit", "shield_off", "ult_charge", "ult_impact"] as const
export type FamilySfxLayer = (typeof FAMILY_SFX_LAYERS)[number]
export const famSfx = (look: FamilyLook, layer: FamilySfxLayer) => `fam_${look.sfx}_${layer}`

/** Texturas novas da família (o resto já existe do piloto). */
export const FAMILY_TEXTURES = ["fx_blood", "fx_flame", "fx_smoke", "fx_rays", "fx_ripple", "fx_hex", "fx_leaf", "fx_ice"] as const
