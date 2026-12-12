// Preferências do Simulador 3D (B13): movimento reduzido e som, guardadas no
// aparelho. Movimento: "auto" segue o sistema (prefers-reduced-motion); o
// jogador pode forçar "reduce" ou "full". Som: curto, gerado na hora pelo
// WebAudio (nenhum arquivo baixado), só depois de um gesto do jogador; mudo
// fica guardado.

import { useSyncExternalStore } from "react"

type Motion = "auto" | "reduce" | "full"
const K_MOTION = "sim3d_motion"
const K_MUTE = "sim3d_mute"

const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => {
  subs.add(f)
  const mq = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : null
  mq?.addEventListener?.("change", f)
  return () => {
    subs.delete(f)
    mq?.removeEventListener?.("change", f)
  }
}

const read = (k: string) => {
  try {
    return window.localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v)
  } catch {}
}

export function motionSetting(): Motion {
  if (typeof window === "undefined") return "auto"
  const v = read(K_MOTION)
  return v === "reduce" || v === "full" ? v : "auto"
}

/** Movimento reduzido valendo agora (escolha do jogador ou, em "auto", o sistema). */
export function reducedMotion(): boolean {
  if (typeof window === "undefined") return false
  const m = motionSetting()
  if (m !== "auto") return m === "reduce"
  return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

export function setReducedMotion(on: boolean) {
  write(K_MOTION, on ? "reduce" : "full")
  emit()
}

export function muted(): boolean {
  if (typeof window === "undefined") return true
  return read(K_MUTE) === "1"
}

export function setMuted(on: boolean) {
  write(K_MUTE, on ? "1" : "0")
  emit()
}

export function useSim3dPrefs() {
  const reduce = useSyncExternalStore(subscribe, reducedMotion, () => false)
  const mute = useSyncExternalStore(subscribe, muted, () => true)
  return { reduce, mute }
}

export function onPrefsChange(f: () => void) {
  return subscribe(f)
}

// ── som ──────────────────────────────────────────────────────────────────────

export type Cue = "select" | "stamp" | "vote" | "day" | "step" | "open" | "close" | "coin" | "success" | "error" | "levelup" | "down"

let ctx: AudioContext | null = null
let played = 0

/** Toca um sinal curto (sem arquivo). Mudo, sem WebAudio ou sem gesto = nada. */
export function cue(kind: Cue) {
  if (typeof window === "undefined" || muted()) return
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = ctx ?? new AC()
    if (ctx.state === "suspended") void ctx.resume()
    const t = ctx.currentTime
    const out = ctx.createGain()
    out.gain.value = 0.08
    out.connect(ctx.destination)
    const tone = (f: number, at: number, dur: number, type: OscillatorType = "sine", f2?: number) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = type
      o.frequency.setValueAtTime(f, t + at)
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + dur)
      g.gain.setValueAtTime(0.0001, t + at)
      g.gain.exponentialRampToValueAtTime(1, t + at + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur)
      o.connect(g).connect(out)
      o.start(t + at)
      o.stop(t + at + dur + 0.02)
    }
    if (kind === "select") tone(660, 0, 0.08, "triangle")
    else if (kind === "step") tone(520, 0, 0.06, "triangle")
    else if (kind === "stamp") {
      tone(140, 0, 0.12, "square", 60)
      tone(90, 0.02, 0.1, "sine", 50)
    } else if (kind === "vote") {
      tone(523, 0, 0.12)
      tone(659, 0.1, 0.12)
      tone(784, 0.2, 0.18)
    } else if (kind === "day") {
      tone(440, 0, 0.15)
      tone(554, 0.12, 0.2)
    } else if (kind === "open") tone(392, 0, 0.1, "triangle", 587)
    else if (kind === "close") tone(587, 0, 0.08, "triangle", 392)
    else if (kind === "coin") {
      tone(988, 0, 0.06, "square")
      tone(1319, 0.05, 0.12, "square")
    } else if (kind === "success") {
      tone(659, 0, 0.1)
      tone(988, 0.08, 0.16)
    } else if (kind === "error") tone(220, 0, 0.18, "sawtooth", 160)
    else if (kind === "levelup") {
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2, "triangle"))
    } else if (kind === "down") {
      tone(392, 0, 0.14, "sine", 330)
      tone(330, 0.12, 0.2, "sine", 247)
    }
    played++
    document.documentElement.dataset.sim3dCues = String(played)
  } catch {}
}

/** Quantos sinais tocaram (para a prova). */
export const cuesPlayed = () => played
