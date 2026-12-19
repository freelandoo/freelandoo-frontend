// features/meu-mundo/ui/guide/trail/store.ts — a FILA da lição travada (G3, 18/12, pedido do Alex).
//
// API para as lições (G5):
//   registerLesson({ id, build(t) → passos, onDone? })  — registra (uma vez; registrar de novo troca)
//   queueLesson(id)                                      — põe na fila (sem repetir); o TrailHost
//                                                          começa quando a cena está livre (sem luta,
//                                                          partida, painel ou outro card falando)
//   emitTrailSignal(nome, dado?)                         — o jogo avisa que algo aconteceu de verdade
//                                                          (o servidor confirmou: comeu, dormiu, montou)
//   waitTrailSignal(nome, signal)                        — o passo `do` espera esse aviso
//   trailRunning() / useTrailRunning()                   — tem lição na tela?
//
// Nada aqui vai à rede: o progresso no servidor é da G2 (a lição chama no onDone).

import { useSyncExternalStore } from "react"
import type { TrailLesson } from "./types"

const registry = new Map<string, TrailLesson>()
const queue: string[] = []
let running: string | null = null
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

export function registerLesson(lesson: TrailLesson) {
  registry.set(lesson.id, lesson)
  emit()
}

export const lessonOf = (id: string) => registry.get(id) ?? null

/** Põe a lição na fila (ignora se já está na fila ou na tela). Devolve se entrou. */
export function queueLesson(id: string): boolean {
  if (!registry.has(id) || running === id || queue.includes(id)) return false
  queue.push(id)
  emit()
  return true
}

/** Tira da fila (não para a que está na tela). */
export function dropLesson(id: string) {
  const i = queue.indexOf(id)
  if (i < 0) return
  queue.splice(i, 1)
  emit()
}

/** O TrailHost pega a próxima (null = fila vazia). */
export function takeNextLesson(): TrailLesson | null {
  while (queue.length) {
    const id = queue.shift()!
    const l = registry.get(id)
    if (l) {
      running = id
      emit()
      return l
    }
  }
  return null
}

/** O TrailHost terminou a lição na tela. */
export function finishLesson(id: string) {
  if (running !== id) return
  running = null
  emit()
}

export const trailRunning = () => running
export const trailQueued = () => queue.length

export function onTrail(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

const snap = () => `${running ?? ""}|${queue.length}`
/** "id|n": a lição na tela e quantas esperam. */
export function useTrailState() {
  const v = useSyncExternalStore(onTrail, snap, () => "|0")
  const [id, n] = v.split("|")
  return { running: id || null, queued: Number(n) || 0 }
}

// ── sinais: o jogo diz "aconteceu" (o servidor confirmou) ─────────────────────
const waiters = new Map<string, Set<(data: unknown) => void>>()

export function emitTrailSignal(name: string, data?: unknown) {
  const set = waiters.get(name)
  if (!set) return
  waiters.delete(name)
  for (const fn of set) fn(data)
}

/** Promessa que resolve no próximo `emitTrailSignal(name)` (rejeita no abort). */
export function waitTrailSignal(name: string, signal?: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("aborted", "AbortError"))
    let set = waiters.get(name)
    if (!set) waiters.set(name, (set = new Set()))
    const fn = (d: unknown) => {
      signal?.removeEventListener("abort", stop)
      resolve(d)
    }
    const stop = () => {
      waiters.get(name)?.delete(fn)
      reject(new DOMException("aborted", "AbortError"))
    }
    set.add(fn)
    signal?.addEventListener("abort", stop, { once: true })
  })
}
