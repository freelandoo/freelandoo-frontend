// features/meu-mundo/engine/my-idle.ts — o PARADO do meu personagem (02/12, Alex: "eles
// precisam de idles"). O shell sabe da alma (personalidade) e dos vitais (fome, humor); as
// cenas só desenham. Mesmo jeito da altura (heights.ts myHeight/onMyHeight): uma loja pequena
// que o Character "meu" lê em qualquer cena.

import type { IdleClip, IdleStyle } from "./avatars"

/** Personalidade → o parado que entra mais vezes nas variações. */
const TEMPER_IDLE: Record<string, IdleClip> = {
  bondoso: "IdleHappy",
  covarde: "IdleNervous",
  comilao: "IdleBored",
  psicopata: "IdleAngry",
  competitivo: "IdleWarrior",
}

/** NPC → parado próprio: os velhos da praça com o de idoso, o Cavaleiro com o de guerreiro. */
const NPC_IDLE: Record<string, IdleStyle> = {
  raposa_velha: { base: "IdleOld" },
  vampiro_velho: { base: "IdleOld" },
  cavaleiro: { extra: "IdleWarrior" },
}
export const npcIdleStyle = (id: string | null | undefined): IdleStyle | null => (id ? NPC_IDLE[id] ?? null : null)

/** Abaixo disto (0–100) de saciedade ou humor, o triste entra nas variações (depois de 1 min parado). */
const SAD_BELOW = 30

let style: IdleStyle | null = null
const listeners = new Set<() => void>()

/** O estilo de agora (null = o de sempre). */
export const myIdle = () => style

export function onMyIdle(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** O shell chama a cada "life": personalidade e vitais → o parado. */
export function setMyIdle(temper: string | null | undefined, satiety?: number | null, mood?: number | null) {
  const sad = (typeof satiety === "number" && satiety < SAD_BELOW) || (typeof mood === "number" && mood < SAD_BELOW)
  const extra = temper ? TEMPER_IDLE[temper] : undefined
  const next: IdleStyle | null = sad ? { base: "IdleSad", extra } : extra ? { extra } : null
  if (next?.base === style?.base && next?.extra === style?.extra) return
  style = next
  for (const l of listeners) l()
}
