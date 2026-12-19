// features/meu-mundo/ui/guide/trail/progress.ts — G5 (18/12): o que LIGA as lições travadas ao jogo.
//
// 1. Sinais "o servidor confirmou": toda resposta da API do jogo passa por aqui (setApiTap em data.ts);
//    comeu, dormiu, trocou, comprou, equipou, montou, refinou, despertou, convocou e o fim de cada luta
//    viram `emitTrailSignal(nome)` e ficam marcados com a hora (o passo `do` que remonta depois de uma
//    luta ou do sono não perde o que já aconteceu).
// 2. Disparos: a 1ª vez de cada família no recibo (`result.firstFamilies`), o presente do passo "fome"
//    do Cap. 1 (`gift` do GET /quest), a subida do nível do TREINADOR e a primeira noite de quem começa.
// 3. Progresso no SERVIDOR: GET/POST /lessons. Ao entrar na fila a lição vira "seen" (se a pessoa sair
//    no meio, volta na próxima vez); no fim, "done" (nunca mais). Quem já jogava não ganha as lições
//    de nível de uma vez: só a do nível em que está agora (e as que subir daqui em diante).

import { getLessons, markLesson, setApiTap, type ApiTapEvent, type LessonMark, type Receipt } from "../../../data"
import { isNightHour } from "../../../engine/audio/themes"
import { brasiliaHour } from "../../../engine/steampunk/atmosphere"
import { tapReceipts } from "../../rewards/reward-bus"
import { emitTrailSignal, queueLesson, registerLesson, waitTrailSignal } from "./store"
import type { TrailLesson } from "./types"

// ── sinais com memória ───────────────────────────────────────────────────────
const lastAt = new Map<string, number>()

/** O jogo avisa que aconteceu de verdade (fica marcado com a hora). */
export function hitSignal(name: string, data?: unknown) {
  lastAt.set(name, performance.now())
  emitTrailSignal(name, data)
}

/** Aconteceu depois de `t0` (performance.now())? */
export const signalSince = (name: string, t0: number) => (lastAt.get(name) ?? -Infinity) >= t0

/** Resolve quando qualquer um dos sinais acontece (ou já aconteceu depois de `t0`). */
export function waitAny(names: readonly string[], t0: number, signal: AbortSignal): Promise<unknown> {
  if (names.some((n) => signalSince(n, t0))) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const inner = new AbortController()
    const stop = () => {
      inner.abort()
      reject(new DOMException("aborted", "AbortError"))
    }
    if (signal.aborted) return stop()
    signal.addEventListener("abort", stop, { once: true })
    for (const n of names)
      waitTrailSignal(n, inner.signal)
        .then((d) => {
          signal.removeEventListener("abort", stop)
          inner.abort()
          resolve(d)
        })
        .catch(() => {})
  })
}

/** Resolve quando o elemento aparece na tela (o painel abriu). */
export function waitElement(selector: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const id = window.setInterval(() => {
      if (!document.querySelector(selector)) return
      window.clearInterval(id)
      resolve()
    }, 300)
    signal.addEventListener(
      "abort",
      () => {
        window.clearInterval(id)
        reject(new DOMException("aborted", "AbortError"))
      },
      { once: true },
    )
  })
}

/** Resolve quando a condição fica verdadeira (confere 2× por segundo). */
export function waitUntil(test: () => boolean, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const id = window.setInterval(() => {
      if (!test()) return
      window.clearInterval(id)
      resolve()
    }, 500)
    signal.addEventListener("abort", () => window.clearInterval(id), { once: true })
  })
}

/** Resolve quando o elemento some da tela (o painel fechou). */
export function waitGone(selector: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const id = window.setInterval(() => {
      if (document.querySelector(selector)) return
      window.clearInterval(id)
      resolve()
    }, 300)
    signal.addEventListener(
      "abort",
      () => {
        window.clearInterval(id)
        reject(new DOMException("aborted", "AbortError"))
      },
      { once: true },
    )
  })
}

/**
 * `done` de holofote que também termina sozinho (`skip()` true): o toque no elemento continua valendo
 * (o TapStep só escuta o toque quando não há `done`; aqui escutamos nós, na fase de captura).
 */
export function orTapped(skip: () => boolean, selector: string): () => boolean {
  let tapped = false
  let listening = false
  const on = (e: Event) => {
    if ((e.target as Element | null)?.closest?.(selector)) {
      tapped = true
      document.removeEventListener("click", on, true)
    }
  }
  return () => {
    if (!listening) {
      listening = true
      document.addEventListener("click", on, true)
    }
    if (tapped || skip()) {
      document.removeEventListener("click", on, true)
      return true
    }
    return false
  }
}

/**
 * Para o `done` de um holofote num botão de ação: true quando o servidor confirmou (`names`), ou
 * quando o botão está na tela mas desligado há 2 s (falta moeda, ficha ou fragmento): a lição segue
 * em vez de prender a pessoa num botão que ela não pode tocar.
 */
export function doneOrBlocked(names: readonly string[], t0: number, selector: string): () => boolean {
  let offSince = 0
  return () => {
    if (names.some((n) => signalSince(n, t0))) return true
    const els = [...document.querySelectorAll<HTMLElement>(selector)]
    const off = els.length > 0 && els.every((el) => (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true")
    if (!off) {
      offSince = 0
      return false
    }
    const now = performance.now()
    if (!offSince) offSince = now
    return now - offSince > 2000
  }
}

// ── a API vira sinal ─────────────────────────────────────────────────────────
/** Caminho do POST → nome do sinal (resposta ok = "<nome>", recusa = "fail:<nome>"). */
const POST_SIGNAL: Record<string, string> = {
  "/life/consume": "eat",
  "/gear/exchange": "exchange",
  "/gear/buy": "buy",
  "/gear/equip": "equip",
  "/gear/weapon/assemble": "assemble",
  "/gear/weapon/refine": "refine",
  "/gear/weapon/refine/decide": "refine_decide",
  "/characters/summon": "summon",
  "/gacha/pull": "gacha",
}
let fightOrigin: string | null = null

function onApi(e: ApiTapEvent) {
  token = e.token
  if (e.method === "POST") {
    const body = (e.body ?? {}) as Record<string, unknown>
    if (e.path === "/fight/start" && e.ok) fightOrigin = typeof body.origin === "string" ? body.origin : null
    else if (e.path === "/fight/finish" && e.ok) {
      hitSignal("fight")
      if (fightOrigin) hitSignal(`fight:${fightOrigin}`)
    } else if (e.path === "/life/activity" && e.ok && body.activity === "sleeping") hitSignal("sleep")
    else if (POST_SIGNAL[e.path]) hitSignal(e.ok ? POST_SIGNAL[e.path] : `fail:${POST_SIGNAL[e.path]}`)
  }
  if (!e.ok || !e.data || typeof e.data !== "object") return
  const d = e.data as { trainer?: unknown; gift?: unknown; receipt?: Receipt | null }
  if ((e.path === "/quest" || e.path === "/quest/advance") && typeof d.trainer === "number") noteLevel(d.trainer)
  // G2: o passo "fome" do Cap. 1 dá 1 comida fraca → a lição leva até a geladeira. O presente vem UMA vez,
  // na resposta que abre o passo: quase sempre a da entrega anterior (/quest/advance), não um GET /quest.
  if ((e.path === "/quest" || e.path === "/quest/advance") && d.gift) trigger("tr_food")
  if (d.receipt) onReceipt(d.receipt)
}

function onReceipt(r: Receipt) {
  const fams = (r.result as { firstFamilies?: unknown }).firstFamilies
  if (!Array.isArray(fams)) return
  for (const f of fams) {
    const id = typeof f === "string" ? FAMILY_LESSON[f] : undefined
    if (id) trigger(id)
  }
}

// ── os disparos ──────────────────────────────────────────────────────────────
/** Família de drop (1ª vez no recibo) → lição. amulet/god não têm lição própria. */
export const FAMILY_LESSON: Record<string, string> = {
  food: "tr_food",
  tokens: "tr_tokens",
  fragments: "tr_fragments",
  powders: "tr_powders",
  character: "tr_character",
  spark: "tr_spark",
}
/** Nível do treinador → lição (a sequência do Alex, 18/12). */
export const LEVEL_LESSON: readonly [number, string][] = [
  [4, "tr_weapon"],
  [6, "tr_armory"],
  [10, "tr_forge"],
  [14, "tr_refine"],
]
/** A lição de dormir só para quem está começando (até este nível). */
const SLEEP_MAX_LEVEL = 3

/** Ordem da tabela (várias no mesmo instante entram nesta ordem). */
export const LESSON_ORDER = ["tr_food", "tr_sleep", "tr_tokens", "tr_weapon", "tr_armory", "tr_fragments", "tr_forge", "tr_powders", "tr_refine", "tr_character", "tr_spark"]

let token: string | null = null
let state: Record<string, LessonMark> | null = null
let loading = false
let level: number | null = null
let pending: string[] = []
let flushTimer = 0

function trigger(id: string) {
  if (!pending.includes(id)) pending.push(id)
  if (!flushTimer) flushTimer = window.setTimeout(flush, 50)
}

function flush() {
  flushTimer = 0
  if (!state) return void load()
  const ids = pending.sort((a, b) => LESSON_ORDER.indexOf(a) - LESSON_ORDER.indexOf(b))
  pending = []
  for (const id of ids) {
    if (state[id] === "done") continue
    if (queueLesson(id) && state[id] !== "seen") mark(id, "seen")
  }
}

function mark(id: string, m: LessonMark) {
  if (state && state[id] !== "done") state[id] = m
  if (token) void markLesson(token, id, m)
}

/** Primeira leitura do servidor: volta o que ficou pela metade e solta os disparos guardados. */
function load() {
  if (state || loading || !token) return
  loading = true
  void getLessons(token).then((r) => {
    loading = false
    if (!r.ok) {
      // sem o progresso (servidor antigo, rede): tenta de novo no próximo disparo
      window.setTimeout(() => pending.length && load(), 15_000)
      return
    }
    state = { ...r.data.lessons }
    // o que ficou pela metade volta (dormir só volta de noite: checkNight)
    for (const [id, m] of Object.entries(state)) if (m === "seen" && id !== "tr_sleep") pending.push(id)
    if (level != null) levelTriggers(null, level)
    flush()
  })
}

function levelTriggers(from: number | null, to: number) {
  for (const [lv, id] of LEVEL_LESSON) {
    // primeira vez que se vê o nível: só a lição do nível exato (quem já jogava não ganha todas)
    const hit = from == null ? lv === to : lv > from && lv <= to
    if (hit && !(state && state[id])) trigger(id)
  }
  checkNight()
}

function noteLevel(lv: number) {
  if (!Number.isFinite(lv) || lv < 1) return
  const from = level
  level = lv
  if (!state) {
    if (token) load()
    return
  }
  if (from == null || lv > from) levelTriggers(from, lv)
}

/** Primeira noite de quem está começando: a lição de dormir. */
function checkNight() {
  if (!state || level == null || level > SLEEP_MAX_LEVEL || state.tr_sleep === "done") return
  if (isNightHour(brasiliaHour())) trigger("tr_sleep")
}

// ── instalar (uma vez, pelo TrailHost) ───────────────────────────────────────
let installed = false
export function installTrailLessons(lessons: readonly TrailLesson[]) {
  if (installed || typeof window === "undefined") return
  installed = true
  for (const l of lessons) {
    const id = l.id
    registerLesson({
      ...l,
      onDone: () => {
        l.onDone?.()
        mark(id, "done")
      },
    })
  }
  setApiTap(onApi)
  tapReceipts(onReceipt)
  window.setInterval(checkNight, 60_000)
}

/** Só testes/harness: o que o módulo sabe agora. */
export const _trailProgress = () => ({ state, level, pending: [...pending] })
