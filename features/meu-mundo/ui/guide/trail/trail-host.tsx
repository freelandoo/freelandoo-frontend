"use client"

// features/meu-mundo/ui/guide/trail/trail-host.tsx — a LIÇÃO TRAVADA na tela (G3, 18/12, pedido do Alex).
//
// "A pessoa tem que aprender de verdade": card do item → anda SÓ no caminho que brilha → toca SÓ
// onde a setinha aponta → faz a ação (o servidor confirma) → card "Agora você sabe…". Um passo
// por vez, sem Pular. Começa só com a cena livre (sem luta, partida, painel ou outro card
// falando) e some enquanto uma luta/partida cobre a tela (volta de onde parou).
//
// Nunca prende de vez (failsafe): caminho que o A* não acha, ou 60 s sem chegar mais perto,
// soltam a trava do corredor (a seta continua); holofote sem o elemento em 8 s segue sozinho.
// Configurações (e o Sair de lá) continuam funcionando: o resto do menu e do HUD fica apagado.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { currentGuidePath, setCorridorLock } from "../../../engine/guide-corridor"
import { guideStatus, setGuide } from "../../../engine/guide-target"
import type { BodyId } from "../../../types"
import { emotionArt } from "../../portraits"
import { useSwitchView } from "../../loading/use-scene-switch"
import { GuideCard } from "../guide-card"
import { claimSpeech, useGuideStatus, useSpeaking } from "../guide-hooks"
import { TourRunner } from "../tour"
import { maybeQueueDemo } from "./demo"
import { TRAIL_LESSONS } from "./lessons"
import { installTrailLessons } from "./progress"
import { finishLesson, takeNextLesson, useTrailState } from "./store"
import type { T, TrailLesson, TrailStep } from "./types"
import s from "./trail.module.css"

/** 60 s sem chegar 1 m mais perto: solta a trava do corredor. */
export const TRAIL_STUCK_MS = 60_000
/** Holofote sem o elemento na tela: segue depois disto. */
const TAP_MISS_MS = 8_000

/**
 * O resto do HUD apagado durante a lição: missão, radar e
 * os portões do topo (Ajustes e tudo dentro dele seguem: Sair do jogo). A aba do menu fica. No passo `tap` o
 * holofote já segura o resto da tela (e o item apontado precisa responder): sem esta regra.
 */
const HUD_LOCK_CSS = `
[data-tour="mission"],[data-tour="radar"]{opacity:.28!important;filter:grayscale(1)!important;pointer-events:none!important;transition:opacity .25s}
#mm-drawer :is([data-tour="menu-status"],[data-tour="menu-bag"],[data-tour="menu-shop"],[data-tour="menu-gacha"],[data-tour="menu-ranking"],[data-tour="menu-share"],[data-tour="menu-tour"]){opacity:.32!important;filter:grayscale(1)!important;pointer-events:none!important}
`

interface Run {
  lesson: TrailLesson
  steps: TrailStep[]
  i: number
}

export function TrailHost({ body, ready: free, held }: { body: BodyId; ready: boolean; held: boolean }) {
  // a tela de carregamento entre cenas cobre tudo: a lição não começa nem fala por cima dela
  const loading = useSwitchView().phase === "loading"
  const ready = free && !loading
  const t = useTranslations("MeuMundo") as T
  const { queued } = useTrailState()
  const speaking = useSpeaking()
  const [run, setRun] = useState<Run | null>(null)

  // ?mmtrail=demo: a lição de demonstração (prova no harness)
  useEffect(() => {
    maybeQueueDemo()
    // G5: as lições da tabela (disparos e progresso no servidor)
    installTrailLessons(TRAIL_LESSONS)
  }, [])

  // começa a próxima da fila com a cena livre (espera assentar um instante)
  useEffect(() => {
    if (run || !ready || held || !queued || (speaking && speaking !== "trail")) return
    const id = window.setTimeout(() => {
      if (!claimSpeech("trail")) return
      const lesson = takeNextLesson()
      if (!lesson) {
        claimSpeech(null, "trail")
        return
      }
      const steps = lesson.build(t)
      if (!steps.length) {
        finishLesson(lesson.id)
        claimSpeech(null, "trail")
        return
      }
      setRun({ lesson, steps, i: 0 })
    }, 900)
    return () => window.clearTimeout(id)
  }, [run, ready, held, queued, speaking, t])

  const next = useCallback(() => {
    setRun((r) => {
      if (!r) return r
      if (r.i + 1 < r.steps.length) return { ...r, i: r.i + 1 }
      // fim da lição
      window.setTimeout(() => {
        try {
          r.lesson.onDone?.()
        } finally {
          finishLesson(r.lesson.id)
          claimSpeech(null, "trail")
        }
      }, 0)
      return null
    })
  }, [])

  const step = run ? run.steps[run.i] : null

  // a lição na tela marca o <html> (as fotos do harness e quem mais precisar saber)
  useEffect(() => {
    const root = document.documentElement
    if (!run || !step) {
      root.removeAttribute("data-mm-trail")
      return
    }
    root.setAttribute("data-mm-trail", `${run.lesson.id}:${step.id}:${step.kind}`)
    return () => root.removeAttribute("data-mm-trail")
  }, [run, step])

  if (!run || !step || held) return null
  const eyebrow = t("trEyebrow", "Lição")
  const lockCss = step.kind !== "tap" ? <style data-mm-trail-lock>{HUD_LOCK_CSS}</style> : null

  return (
    <>
      {lockCss}
      {step.kind === "card" || step.kind === "learned" ? loading ? null : (
        <BigCard key={step.id} body={body} step={step} eyebrow={eyebrow} onNext={next} t={t} />
      ) : step.kind === "walk" ? (
        <WalkStep key={step.id} body={body} step={step} eyebrow={eyebrow} onNext={next} show={ready} t={t} />
      ) : step.kind === "tap" ? (
        <TapStep key={step.id} body={body} step={step} eyebrow={eyebrow} onNext={next} />
      ) : (
        <DoStep key={step.id} body={body} step={step} eyebrow={eyebrow} onNext={next} show={ready} t={t} />
      )}
    </>
  )
}

type StepProps<K extends TrailStep["kind"]> = {
  body: BodyId
  step: Extract<TrailStep, { kind: K }>
  eyebrow: string
  onNext: () => void
}

// ── card / aprendeu: tela escurecida, só um botão ────────────────────────────
function BigCard({ body, step, eyebrow, onNext, t }: StepProps<"card" | "learned"> & { t: T }) {
  const learned = step.kind === "learned"
  return (
    <div className={s.dim} role="dialog" aria-modal="true" aria-label={eyebrow} data-trail-step={step.kind} onPointerDown={(e) => e.stopPropagation()}>
      <div className={s.center}>
        <GuideCard
          art={emotionArt(body, step.emotion ?? "happy")}
          eyebrow={learned ? t("trLearned", "Agora você sabe") : eyebrow}
          text={step.text}
          voice={null}
          sub={step.kind === "card" && step.sub ? { text: step.sub } : null}
          actions={[{ label: learned ? t("trGotIt", "Entendi") : t("trContinue", "Continuar"), primary: true, run: onNext }]}
        >
          {step.kind === "card" ? (
            <div className={s.item}>
              {step.img && (
                <div className={s.itemArt}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura do catálogo (cache do navegador) */}
                  <img src={step.img} alt="" draggable={false} decoding="async" />
                </div>
              )}
              <div className={s.itemName}>{step.title}</div>
            </div>
          ) : step.title ? (
            <div className={s.learned}>
              <span className={s.learnedMark} aria-hidden>
                ✓
              </span>
              <span>{step.title}</span>
            </div>
          ) : null}
        </GuideCard>
      </div>
    </div>
  )
}

// ── andar: seta + corredor; termina ao chegar ────────────────────────────────
function WalkStep({ body, step, eyebrow, onNext, show, t }: StepProps<"walk"> & { show: boolean; t: T }) {
  const gs = useGuideStatus()
  const [freed, setFreed] = useState<null | "path" | "stuck">(null)
  const done = useRef(false)
  const finish = useCallback(() => {
    if (done.current) return
    done.current = true
    onNext()
  }, [onNext])

  // liga a seta (camada da lição, na frente de tudo) e a trava; o failsafe solta só a trava
  useEffect(() => {
    setGuide("trail", step.to)
    setCorridorLock(true)
    let best = Infinity
    let lastD = Infinity
    let lastGain = performance.now()
    let badSince = 0
    const id = window.setInterval(() => {
      const now = performance.now()
      const st = guideStatus()
      // na porta ainda não chegou: o destino é lá dentro (a seta continua depois de entrar)
      if ((st.arrived && st.via === "direct" && !st.door) || step.until?.()) return finish()
      // caminho impossível (o A* devolveu só a reta): solta depois de 1 s assim
      const p = currentGuidePath()
      if (p && !p.ok) {
        if (!badSince) badSince = now
        else if (now - badSince > 1000) {
          setCorridorLock(false)
          setFreed((f) => f ?? "path")
        }
      } else badSince = 0
      // trocou de cena (a distância pula para o próximo trecho): a conta recomeça
      if (st.d != null) {
        if (st.d > lastD + 5) {
          best = st.d
          lastGain = now
        }
        lastD = st.d
      }
      // preso: 60 s sem chegar 1 m mais perto
      if (st.d != null && st.d < best - 1) {
        best = st.d
        lastGain = now
      } else if (st.d == null) lastGain = now // a cena não acha o destino (trocando de cena): não conta
      if (now - lastGain > TRAIL_STUCK_MS) {
        setCorridorLock(false)
        setFreed((f) => f ?? "stuck")
      }
    }, 250)
    return () => {
      window.clearInterval(id)
      setCorridorLock(false)
      setGuide("trail", null)
    }
  }, [step, finish])

  if (!show) return null
  const sub =
    gs.door && gs.arrived
      ? { text: t("trWalkEnter", "Chegou na porta: entre.") }
      : gs.d != null && !gs.arrived
      ? { text: (gs.via === "exit" ? t("trWalkExit", "Pela saída · {d} m") : t("trWalkDist", "{d} m pelo caminho")).replace("{d}", String(gs.d)) }
      : freed
        ? { text: t("trFreed", "Pode andar livre — siga a seta.") }
        : null
  return (
    <div className={s.top} data-trail-step="walk" onPointerDown={(e) => e.stopPropagation()}>
      <GuideCard slim art={emotionArt(body, step.emotion ?? "happy")} eyebrow={eyebrow} text={step.text} voice={null} sub={sub} />
    </div>
  )
}

// ── tocar: holofote travado (sem Pular/Esc) ──────────────────────────────────
function TapStep({ body, step, eyebrow, onNext }: StepProps<"tap">) {
  const tapped = useRef(false)
  // padrão: o toque dentro do elemento apontado (fase de captura: chega antes de quem abre)
  useEffect(() => {
    if (step.done) return
    const on = (e: Event) => {
      const el = e.target as Element | null
      if (el?.closest?.(step.target)) tapped.current = true
    }
    document.addEventListener("click", on, true)
    return () => document.removeEventListener("click", on, true)
  }, [step])
  const done = useCallback(() => (step.done ? step.done() : tapped.current), [step])
  const steps = useMemo(() => [{ id: step.id, text: step.text, target: step.target, done, optional: true, missMs: TAP_MISS_MS, emotion: step.emotion }], [step, done])
  return <TourRunner steps={steps} body={body} eyebrow={eyebrow} onEnd={onNext} locked count={false} />
}

// ── fazer: espera a confirmação de verdade ───────────────────────────────────
function DoStep({ body, step, eyebrow, onNext, show, t }: StepProps<"do"> & { show: boolean; t: T }) {
  useEffect(() => {
    const ctrl = new AbortController()
    let alive = true
    step
      .waitFor(ctrl.signal)
      .then(() => alive && onNext())
      .catch(() => {})
    return () => {
      alive = false
      ctrl.abort()
    }
  }, [step, onNext])
  if (!show) return null
  return (
    <div className={s.top} data-trail-step="do" onPointerDown={(e) => e.stopPropagation()}>
      <GuideCard slim art={emotionArt(body, step.emotion ?? "happy")} eyebrow={eyebrow} text={step.text} voice={null} sub={{ text: t("trDoWait", "Faça agora — eu espero."), tone: "near" }} />
    </div>
  )
}
