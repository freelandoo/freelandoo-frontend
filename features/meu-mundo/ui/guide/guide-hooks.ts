"use client"

// features/meu-mundo/ui/guide/guide-hooks.ts — o guia na interface: estado da seta (distância,
// chegada) e quem está falando (o card grande do personagem esconde as notificações enquanto fala).

import { useSyncExternalStore } from "react"
import { guideHidden, guideLayer, guideStatus, onGuide, onGuideStatus } from "../../engine/guide-target"
import { guideFood, onGuideFridge } from "../../guide"

/** Itens na geladeira de casa (o passo "comer" muda de mercado para casa). */
export function useGuideFood() {
  return useSyncExternalStore(onGuideFridge, guideFood, guideFood)
}

export function useGuideStatus() {
  return useSyncExternalStore(onGuideStatus, guideStatus, guideStatus)
}

const layerSnap = () => `${guideLayer() ?? ""}|${guideHidden() ? 1 : 0}`
/** "quest|0" etc.: quem aponta e se a seta está escondida. */
export function useGuideLayer() {
  const v = useSyncExternalStore(onGuide, layerSnap, layerSnap)
  const [layer, hid] = v.split("|")
  return { layer: (layer || null) as ReturnType<typeof guideLayer>, hidden: hid === "1" }
}

// ── quem fala (um card grande por vez) ──────────────────────────────────────
let speaking: string | null = null
const listeners = new Set<() => void>()
/** Pede a vez de falar (`who`) ou solta (null). Devolve se conseguiu. */
export function claimSpeech(who: string | null, release?: string): boolean {
  if (who === null) {
    if (release && speaking !== release) return false
    speaking = null
  } else if (speaking && speaking !== who) return false
  else speaking = who
  for (const l of listeners) l()
  return true
}
const speakSnap = () => speaking
/** Algum card grande está falando agora? (fora do React) */
export const speechBusy = () => speaking !== null
export function useSpeaking() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    speakSnap,
    () => null,
  )
}
