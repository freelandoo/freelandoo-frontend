// features/meu-mundo/engine/scene-switch.ts — o gerenciador ÚNICO da troca de cena (05/12/2026).
//
// O Alex: "entrou na luta, carrega antes de entrar a luta, descarrega o que estava anterior. Saiu da
// luta, carrega o que vai aparecer agora, descarrega o anterior" — com uma tela de carregamento
// bonita no meio. Ordem de toda troca (rua/centro ↔ luta, Domínio, minijogo, prédio, casa, laboratório):
//
//   1. `beginSceneSwitch(destino)` — a tela de carregamento (`ui/loading/scene-loading.tsx`) sobe
//      por cima de tudo, ANTES de a cena velha sumir (sem piscar preto);
//   2. a cena velha sai inteira: o React desmonta a tela dela, a limpeza do jogo chama
//      `releaseEngine` (`gpu-life.ts`: malhas, materiais, texturas, shaders E o contexto WebGL na hora);
//      a rua guarda só a conexão com a sala (`ui/offstage.ts`); o áudio solta pelo teto dele (`audio/bank.ts`);
//   3. a cena nova monta por trás da tela, baixa e sobe para a GPU o que usa (o `onReady` de cada jogo
//      vem depois das malhas e texturas carregadas) e compila os shaders nos primeiros quadros;
//   4. `ticket.ready()` — a tela espera um mínimo (sem piscar), mais 2 quadros desenhados, e se desfaz.
//
// Os views ligam isto por `useSceneSwitch(destino, pronto, falhou)` (`ui/loading/use-scene-switch.ts`);
// quem troca de cena fora de um view (a tela de início, `app/meu-mundo/admin/page.tsx`) chama
// `beginSceneSwitch` direto e o view do destino assume o bilhete (`adopt`).
//
// Prova: cada troca grava a ficha da cena 2,5 s depois de pronta em `window.__mmSwitches()`
// (textura, malha, desenho, motores vivos, heap) — ida e volta várias vezes não pode crescer.

import type { BodyId } from "../types"
import { liveEngineCount } from "./gpu-life"

export type SceneKind = "inicio" | "bairro" | "centro" | "predio" | "casa" | "dominio" | "luta" | "minijogo" | "laboratorio"

export interface SwitchView {
  /** "loading": tela de pé; "done": desfazendo (a tela some em ~400 ms); "idle": nada. */
  phase: "idle" | "loading" | "done"
  to: SceneKind | null
  /** Texto do destino (o view manda já traduzido). */
  label: string | null
  /** De quem é o banner (o personagem de quem joga, se o view não disser outro). */
  body: BodyId | null
  /** Progresso conhecido (arquivos baixados); null = fio correndo. */
  progress: { done: number; total: number } | null
  /** Número da troca (o componente sorteia a dica por ele). */
  seq: number
}

export interface SwitchTicket {
  readonly seq: number
  progress(done: number, total: number): void
  label(text: string): void
  /** A cena nova está carregada: a tela sai depois do mínimo e de 2 quadros. */
  ready(): void
  /** Desistiu (erro, saiu antes de abrir): a tela sai já, para o erro do view aparecer. */
  cancel(): void
}

/** Mínimo de tela de pé (ms): menos que isso é um piscar, não um carregamento. */
const MIN_MS = 700
/** Duração da saída (o componente usa a mesma). */
export const SWITCH_FADE_MS = 400

let view: SwitchView = { phase: "idle", to: null, label: null, body: null, progress: null, seq: 0 }
let startedAt = 0
let finishTimer: ReturnType<typeof setTimeout> | null = null
const subs = new Set<() => void>()

function set(patch: Partial<SwitchView>) {
  view = { ...view, ...patch }
  subs.forEach((f) => f())
}

export function subscribeSwitch(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}
export const getSwitchView = () => view
const IDLE: SwitchView = { phase: "idle", to: null, label: null, body: null, progress: null, seq: 0 }
export const getServerSwitchView = () => IDLE

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now())

/** Ficha gravada depois de cada troca (prova de que nada cresce). */
export interface SwitchSample {
  seq: number
  to: SceneKind
  loadMs: number
  engines: number
  textureMB: number
  geometryMB: number
  drawCalls: number
  triangles: number
  heapMB: number | null
}
const samples: SwitchSample[] = []

function sampleLater(seq: number, to: SceneKind, loadMs: number) {
  if (typeof window === "undefined") return
  setTimeout(() => {
    const w = window as unknown as { __mmScene?: () => { textureMB: number; geometryMB: number; drawCalls: number; triangles: number; heapMB: number | null } | null }
    const s = w.__mmScene?.()
    samples.push({ seq, to, loadMs: Math.round(loadMs), engines: liveEngineCount(), textureMB: s?.textureMB ?? 0, geometryMB: s?.geometryMB ?? 0, drawCalls: s?.drawCalls ?? 0, triangles: s?.triangles ?? 0, heapMB: s?.heapMB ?? null })
    if (samples.length > 60) samples.shift()
  }, 2500)
}

let installed = false
function install() {
  if (installed || typeof window === "undefined") return
  installed = true
  ;(window as unknown as { __mmSwitches?: () => SwitchSample[] }).__mmSwitches = () => samples.slice()
}

let current: (SwitchTicket & { to: SceneKind; open: boolean }) | null = null

/**
 * Sobe a tela de carregamento para `to`. Uma troca nova enquanto outra está de pé assume a tela
 * (o bilhete velho vira inerte). `adopt`: se já há uma troca de pé para o mesmo destino (a tela de
 * início chamou antes de o view montar), devolve aquele bilhete em vez de recomeçar a contagem.
 */
export function beginSceneSwitch(to: SceneKind, o: { label?: string | null; body?: BodyId | null; adopt?: boolean } = {}): SwitchTicket {
  install()
  if (o.adopt && current && current.open && current.to === to) {
    if (o.label) current.label(o.label)
    if (o.body !== undefined) set({ body: o.body })
    return current
  }
  if (finishTimer) clearTimeout(finishTimer)
  finishTimer = null
  const seq = view.seq + 1
  startedAt = now()
  set({ phase: "loading", to, label: o.label ?? null, body: o.body ?? null, progress: null, seq })
  const mine = () => current === ticket && ticket.open
  const ticket: SwitchTicket & { to: SceneKind; open: boolean } = {
    seq,
    to,
    open: true,
    progress(done, total) {
      if (mine()) set({ progress: total > 0 ? { done: Math.min(done, total), total } : null })
    },
    label(text) {
      if (mine()) set({ label: text })
    },
    ready() {
      if (!mine()) return
      ticket.open = false
      const loadMs = now() - startedAt
      const wait = Math.max(0, MIN_MS - loadMs)
      // 2 quadros depois: os shaders da cena nova compilam com a tela ainda de pé
      const afterFrames = (cb: () => void) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => requestAnimationFrame(cb)) : setTimeout(cb, 32))
      finishTimer = setTimeout(
        () =>
          afterFrames(() => {
            if (view.seq !== seq) return
            set({ phase: "done" })
            finishTimer = setTimeout(() => view.seq === seq && set({ phase: "idle" }), SWITCH_FADE_MS)
          }),
        wait,
      )
      sampleLater(seq, to, loadMs)
    },
    cancel() {
      if (!mine()) return
      ticket.open = false
      current = null
      if (finishTimer) clearTimeout(finishTimer)
      set({ phase: "idle" })
    },
  }
  current = ticket
  return ticket
}

/** Há uma troca de pé agora (a tela de carregamento está cobrindo tudo). */
export function switchInProgress() {
  return view.phase === "loading"
}
