// GameFeedbackEngine (B1): um ponto só para o retorno de cada ação do jogo —
// som curto (WebAudio de ui/prefs.ts, respeita o mudo) e duração das
// animações (0 com movimento reduzido). Componentes chamam `feedback(kind)`;
// ninguém toca som ou decide duração por conta própria.
import { cue, reducedMotion, type Cue } from "../ui/prefs"
import { DUR } from "./tokens"

export type FeedbackKind =
  | "open" | "close" | "select" | "confirm" | "success" | "error" | "coin"
  | "stamp" | "levelup" | "regress" | "gain" | "loss" | "equip" | "step"

const SOUND: Record<FeedbackKind, Cue | null> = {
  open: "open",
  close: "close",
  select: "select",
  confirm: "step",
  success: "success",
  error: "error",
  coin: "coin",
  stamp: "stamp",
  levelup: "levelup",
  regress: "down",
  gain: "coin",
  loss: "down",
  equip: "select",
  step: "step",
}

const listeners = new Set<(k: FeedbackKind) => void>()
let count = 0

export function feedback(kind: FeedbackKind) {
  const s = SOUND[kind]
  if (s) cue(s)
  count++
  if (typeof document !== "undefined") document.documentElement.dataset.rpgFeedback = `${kind}:${count}`
  listeners.forEach((f) => f(kind))
}

/** Assina os retornos (o VFX da B8 escuta aqui). */
export function onFeedback(f: (k: FeedbackKind) => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}

/** Duração de animação valendo agora (0 com movimento reduzido). */
export function motionMs(ms: number = DUR.base) {
  return reducedMotion() ? 0 : ms
}

export const GameFeedbackEngine = { feedback, onFeedback, motionMs }
