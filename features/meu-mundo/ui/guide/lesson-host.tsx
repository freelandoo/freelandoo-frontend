"use client"

// features/meu-mundo/ui/guide/lesson-host.tsx — mostra as LIÇÕES da fila (lessons.ts), uma por
// vez, no card marrom com o próprio personagem explicando página por página (02/12, Alex).
// No fim, "Vamos lá!" liga a seta até o lugar (camada "tour" do guia), que apaga ao chegar.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { heroVoiceId } from "../../engine/audio/voice"
import { currentSoul } from "../../soul"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { BodyId } from "../../types"
import { setGuide } from "../../engine/guide-target"
import { guideMemory } from "../../guide"
import { emotionArt } from "../portraits"
import { GuideCard, type GuideAction } from "./guide-card"
import { claimSpeech, useGuideLayer, useGuideStatus, useSpeaking } from "./guide-hooks"
import { LESSONS, finishLesson, lessonQueue, onLessons } from "./lessons"
import { gtx } from "./tour"

type T = (k: string, f: string) => string

export function LessonHost({ body, ready, held }: {
  body: BodyId
  /** o mundo está livre (sem painel, luta, sono) */
  ready: boolean
  /** luta ou sono: nem a lição "forçada" (forja aberta) aparece */
  held: boolean
}) {
  const t = useTranslations("MeuMundo") as T
  const queue = useSyncExternalStore(onLessons, lessonQueue, lessonQueue)
  const speaking = useSpeaking()
  const [page, setPage] = useState(0)
  const [showing, setShowing] = useState<string | null>(null)
  const cur = queue[0] ?? null
  const can = !!cur && !held && (ready || !!cur.force) && !!guideMemory().world
  const lesson = showing ? LESSONS[showing] : null
  const item = queue.find((q) => q.id === showing) ?? null

  // a vez de falar: espera o card da missão/tour soltar
  useEffect(() => {
    if (showing || !can || !cur) return
    if (speaking && speaking !== "lesson") return
    const id = window.setTimeout(() => {
      if (!claimSpeech("lesson")) return
      setPage(0)
      setShowing(cur.id)
    }, 700)
    return () => window.clearTimeout(id)
  }, [showing, can, cur, speaking])

  // o mundo fechou (luta, painel sem ser lição forçada): guarda para depois
  useEffect(() => {
    if (!showing) return
    if (held || (!ready && !item?.force)) {
      setShowing(null)
      claimSpeech(null, "lesson")
    }
  }, [showing, held, ready, item])

  const close = useCallback(
    (go: boolean) => {
      if (!showing) return
      const l = LESSONS[showing]
      finishLesson(showing)
      setShowing(null)
      claimSpeech(null, "lesson")
      if (go && l?.go) setGuide("tour", l.go)
    },
    [showing],
  )

  // a seta da lição apaga ao chegar (ou em 5 min)
  const { layer } = useGuideLayer()
  const gs = useGuideStatus()
  useEffect(() => {
    if (layer !== "tour") return
    if (gs.arrived && gs.via === "direct") {
      const id = window.setTimeout(() => setGuide("tour", null), 2500)
      return () => window.clearTimeout(id)
    }
  }, [layer, gs.arrived, gs.via])
  useEffect(() => {
    if (layer !== "tour") return
    const id = window.setTimeout(() => setGuide("tour", null), 5 * 60 * 1000)
    return () => window.clearTimeout(id)
  }, [layer])

  // os botões do jogo sobem acima do card (como no card da missão)
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = ref.current
    const root = document.documentElement
    if (!showing || !el) return
    const put = () => root.style.setProperty("--mm-guide-lift", `${Math.ceil(el.getBoundingClientRect().height) + 10}px`)
    put()
    const ro = new ResizeObserver(put)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty("--mm-guide-lift")
    }
  }, [showing])

  if (!showing || !lesson) return null
  const n = lesson.pages.length
  const last = page >= n - 1
  const actions: GuideAction[] = last
    ? lesson.go && !item?.here
      ? [
          { label: gtx(t, "gdLater"), run: () => close(false) },
          { label: gtx(t, "gdLetsGoThere"), primary: true, run: () => close(true) },
        ]
      : [{ label: gtx(t, "gdUnderstood"), primary: true, run: () => close(false) }]
    : [
        { label: gtx(t, "gdSkip"), run: () => close(false) },
        { label: gtx(t, "gdNext"), primary: true, run: () => setPage((p) => p + 1) },
      ]
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed inset-x-0 z-[225] flex justify-center px-2"
      style={{ bottom: "max(12px, env(safe-area-inset-bottom))" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <GuideCard
        key={`${showing}-${page}`}
        art={emotionArt(body, lesson.pages[page] ?? "happy")}
        eyebrow={gtx(t, lesson.game ? "gdNewGame" : "gdNewThing")}
        name={gtx(t, `gdL_${showing}_t`)}
        text={gtx(t, `gdL_${showing}_${page + 1}`)}
        voice={heroVoiceId(`gdL_${showing}_${page + 1}`, currentSoul()?.temper)}
        dots={n > 1 ? { n, at: page } : null}
        actions={actions}
        onClose={() => close(false)}
        closeLabel={t("close", "Fechar")}
      />
    </div>
  )
}
