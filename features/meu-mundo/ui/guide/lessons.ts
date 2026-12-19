// features/meu-mundo/ui/guide/lessons.ts — as LIÇÕES do guia (02/12, pedido do Alex): "sempre
// que liberar algo novo, no nível", um tutorial com o personagem explicando — cada minijogo
// quando abre, a forja (montar e refinar armas), os drops, o Arsenal, estudar, rezar e o que o
// nível de aventura destrava. Texto em guide-text.json (`gdL_<lição>_<n>`, `gdL_<lição>_t`).
//
// Gatilhos (cada lição sai UMA vez por conta, memória do guia):
//  • o nível do treinador subiu (quest-ui → noteTrainer): os prédios que abriram neste nível;
//  • chegou na porta de um prédio que já estava aberto e a lição ainda não saiu (center-view);
//  • abriu a forja/refino pela primeira vez (place-screen);
//  • caiu o primeiro drop e o que o nível de aventura destravou (reward-overlay).

import { BUILDING_LEVELS, FEATURE_LEVELS, type Feature } from "../../buildings"
import type { GuideSpec } from "../../engine/guide-target"
import { STUDY_PLACES, guideMemory, rememberGuide } from "../../guide"
import type { Emotion } from "../portraits"

export interface Lesson {
  /** emoção de cada página (o rosto que fala); o texto é `gdL_<id>_<n>` */
  pages: Emotion[]
  /** "Vamos lá!" leva a seta até lá (sem = a lição é de tela) */
  go?: GuideSpec
  /** minijogo novo (o card diz "Minijogo novo") */
  game?: boolean
}

const place = (id: string): GuideSpec => ({ to: "place", id })

export const LESSONS: Record<string, Lesson> = {
  game_gincana: { pages: ["happy", "happy", "angry"], go: place("gincana"), game: true },
  game_jetpack: { pages: ["happy", "happy", "angry"], go: place("jetpack"), game: true },
  game_corrida: { pages: ["happy", "happy", "happy"], go: place("corrida"), game: true },
  game_noturno: { pages: ["happy", "happy", "angry"], go: place("noturno"), game: true },
  game_boxe: { pages: ["angry", "angry", "happy"], go: place("boxe"), game: true },
  game_paint: { pages: ["happy", "happy", "loving"], go: place("paint"), game: true },
  game_laminas: { pages: ["angry", "angry", "happy"], go: place("laminas"), game: true },
  place_forja: { pages: ["happy", "happy", "angry", "happy"], go: place("forja") },
  place_arsenal: { pages: ["happy", "happy"], go: place("arsenal") },
  place_study: { pages: ["happy", "tired"], go: { to: "nearest", ids: STUDY_PLACES } },
  place_igreja: { pages: ["loving"], go: place("igreja") },
  feat_lab: { pages: ["loving"], go: place("criolab") },
  drops: { pages: ["happy", "happy", "loving"] },
  unlock_armeiro: { pages: ["happy"], go: place("arsenal") },
  unlock_acessorio: { pages: ["happy"] },
  unlock_receitas: { pages: ["loving"], go: place("forja") },
}

/** Prédio → lição (os três de estudo dividem uma). */
export const PLACE_LESSON: Record<string, string> = {
  gincana: "game_gincana",
  jetpack: "game_jetpack",
  corrida: "game_corrida",
  noturno: "game_noturno",
  boxe: "game_boxe",
  paint: "game_paint",
  laminas: "game_laminas",
  forja: "place_forja",
  arsenal: "place_arsenal",
  universidade: "place_study",
  escola: "place_study",
  biblioteca: "place_study",
  igreja: "place_igreja",
}

/**
 * O que o nível de AVENTURA destrava (`unlock_<x>` do LevelUp) → lição. G1 (18/12): o nível de
 * aventura não abre mais nada (o servidor manda `unlocks` vazio); fica para recibo antigo.
 */
export const UNLOCK_LESSON: Record<string, string> = {}

/** Parte do jogo que abre pelo nível do TREINADOR (FEATURE_LEVELS) → lição. */
export const FEATURE_LESSON: Partial<Record<Feature, string>> = {
  lab_full: "feat_lab",
  accessory_2: "unlock_acessorio",
  refine: "unlock_receitas",
}

// ── a fila (uma lição por vez; quem mostra é o LessonHost) ──────────────────
export interface QueuedLesson {
  id: string
  /** já está no lugar (chegou na porta, abriu a forja): sem "Vamos lá!" */
  here?: boolean
  /** mostra mesmo com painel aberto (a forja aberta) */
  force?: boolean
}
let queue: QueuedLesson[] = []
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

const seen = (id: string) => (guideMemory().lessons ?? []).includes(id)

/** A lição já saiu para este jogador? */
export const lessonSeen = seen

/** Põe a lição na fila (se ainda não saiu nem está na fila). */
export function queueLesson(id: string, opts: Omit<QueuedLesson, "id"> = {}) {
  if (!LESSONS[id] || seen(id) || queue.some((q) => q.id === id)) return
  queue = [...queue, { id, ...opts }]
  emit()
}

/** A lição saiu (até o fim ou pulada): não volta mais. */
export function finishLesson(id: string) {
  const mem = guideMemory()
  rememberGuide({ lessons: [...new Set([...(mem.lessons ?? []), id])] })
  queue = queue.filter((q) => q.id !== id)
  emit()
}

export const lessonQueue = () => queue
export function onLessons(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/**
 * O nível do treinador de agora (GET /quest). Na primeira vez só guarda (quem já jogava
 * ganha a lição na porta de cada prédio); depois, cada subida enfileira o que abriu.
 */
export function noteTrainer(level: number | null | undefined) {
  if (typeof level !== "number" || level < 1) return
  const before = guideMemory().trainer
  if (before === level) return
  rememberGuide({ trainer: level })
  if (typeof before !== "number" || level < before) return
  const ids: string[] = []
  for (const [bid, lv] of Object.entries(BUILDING_LEVELS)) if (lv > before && lv <= level && PLACE_LESSON[bid]) ids.push(PLACE_LESSON[bid])
  for (const [f, lv] of Object.entries(FEATURE_LEVELS) as [Feature, number][]) if (lv > before && lv <= level && FEATURE_LESSON[f]) ids.push(FEATURE_LESSON[f]!)
  for (const id of ids) queueLesson(id)
}
