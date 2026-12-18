"use client"

// O PEDESTAL e a RA da vitrine "Meus personagens à venda" (11/12/2026, Alex: "igual a vitrine RA da Casa
// Views"). Tocar num card abre o personagem no Coliseu (palco do jogo, gira arrastando, respira no idle).
// "Ver na RA" abre a câmera com o personagem por cima como holograma; o botão alterna holograma ↔ textura
// (a linha sobe e o holograma vira o personagem; desce e ele volta a ser holograma). Sem câmera (computador,
// permissão negada): o mesmo holograma sobre um fundo escuro.

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Box, Camera, Sparkles, X } from "lucide-react"
import { CharacterStage, type StageFrame } from "../../engine/character-stage"
import type { BodyId } from "../../types"

type Tr = (key: string, fallback?: string) => string

const STAGE_IMG = "/meu-mundo/palcos/v1/coliseu.webp"
const STAGE_SMALL = "/meu-mundo/palcos/v1/coliseu-1024.webp"
/** Holograma da RA: ciano, o "holograma de filme". */
const HOLO = { color: "#3FE0FF", accent: "#E8FCFF" }
/** Na RA o personagem fica de pé na parte de baixo da tela. */
const AR_FRAME: StageFrame = { feetX: 0.5, feetY: 0.8, figure: 0.56 }

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

function useEsc(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", key)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", key)
      document.body.style.overflow = prev
    }
  }, [onClose])
}

export function CharPedestal({
  body,
  title,
  sub,
  accent,
  t,
  onClose,
  onAr,
  children,
}: {
  body: BodyId
  title: ReactNode
  sub: ReactNode
  accent: string
  t: Tr
  onClose: () => void
  onAr: () => void
  children?: ReactNode
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failed, setFailed] = useState(false)
  useEsc(onClose)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let stage: CharacterStage | null = null
    try {
      stage = new CharacterStage(canvas, reducedMotion())
      void stage.show({ body, holo: false, color: HOLO.color, accent: HOLO.accent, look: "" }).catch(() => setFailed(true))
    } catch {
      setFailed(true)
    }
    return () => stage?.dispose()
  }, [body])

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] overflow-hidden bg-black text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- fundo do palco (mesmo do Hall da Fama) */}
      <img src={STAGE_IMG} srcSet={`${STAGE_SMALL} 1024w, ${STAGE_IMG} 1672w`} sizes="100vw" alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" style={{ cursor: "grab" }} aria-label={t("cshelfDrag", "Arraste para girar")} />

      <button
        type="button"
        onClick={onClose}
        className="fl-sharp absolute left-4 top-[calc(env(safe-area-inset-top,0px)+16px)] flex items-center gap-2 border border-white/20 bg-black/60 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em]"
      >
        <X className="h-4 w-4" /> {t("cshelfBack", "Voltar à vitrine")}
      </button>
      {failed ? (
        <p className="absolute inset-x-0 top-1/3 text-center text-sm text-white/70">{t("cshelfNo3d", "Não deu para abrir o 3D neste aparelho.")}</p>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom,0px)+20px)]">
        <div className="fl-sharp w-full max-w-md border border-white/15 bg-[rgba(10,8,20,0.86)] p-4 backdrop-blur" style={{ boxShadow: "4px 4px 0 rgba(0,0,0,0.7)" }}>
          <div className="flex flex-wrap items-center gap-2 text-lg font-bold">{title}</div>
          <div className="mt-0.5 text-xs text-white/55">{sub}</div>
          {children ? <div className="mt-3">{children}</div> : null}
          <button
            type="button"
            onClick={onAr}
            className="fl-sharp mt-4 flex w-full items-center justify-center gap-2 border px-4 py-2.5 text-sm font-bold uppercase tracking-[0.12em] text-white"
            style={{ background: accent, borderColor: "#0B0B0D", boxShadow: "3px 3px 0 #0B0B0D" }}
          >
            <Camera className="h-4 w-4" /> {t("cshelfAr", "Ver na RA")}
          </button>
        </div>
      </div>
    </div>
  )
}

export function CharAr({ body, name, t, onClose }: { body: BodyId; name: string; t: Tr; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const stageRef = useRef<CharacterStage | null>(null)
  const [camera, setCamera] = useState<"opening" | "on" | "off">("opening")
  const [holo, setHolo] = useState(true)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  useEsc(onClose)

  // câmera de trás
  useEffect(() => {
    let stream: MediaStream | null = null
    let dead = false
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera")
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (dead) {
          s.getTracks().forEach((tr) => tr.stop())
          return
        }
        stream = s
        const v = videoRef.current
        if (v) {
          v.srcObject = s
          await v.play().catch(() => {})
        }
        setCamera("on")
      } catch {
        if (!dead) setCamera("off")
      }
    })()
    return () => {
      dead = true
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [])

  // o personagem: começa holograma
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let stage: CharacterStage | null = null
    try {
      stage = new CharacterStage(canvas, reducedMotion(), AR_FRAME)
      stageRef.current = stage
      void stage.show({ body, holo: true, color: HOLO.color, accent: HOLO.accent, look: "" }).then(() => setReady(true)).catch(() => {})
    } catch {
      /* sem WebGL: fica só a câmera */
    }
    return () => {
      stageRef.current = null
      stage?.dispose()
    }
  }, [body])

  const toggle = async () => {
    const stage = stageRef.current
    if (!stage || busy || !ready) return
    setBusy(true)
    const next = !holo
    setHolo(next)
    try {
      await (next ? stage.freeze() : stage.materialize())
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[110] overflow-hidden bg-black text-white">
      <video ref={videoRef} muted playsInline autoPlay className="absolute inset-0 h-full w-full object-cover" style={{ opacity: camera === "on" ? 1 : 0 }} />
      {camera !== "on" ? <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_75%,rgba(63,224,255,0.18),rgba(8,6,18,1)_70%)]" /> : null}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" style={{ cursor: "grab" }} aria-label={t("cshelfDrag", "Arraste para girar")} />

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)]">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#3FE0FF]">{t("cshelfArTag", "Realidade aumentada")}</p>
          <p className="truncate text-xl font-bold leading-tight">{name}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("cshelfClose", "Fechar")} className="fl-sharp grid h-10 w-10 shrink-0 place-items-center border border-white/25 bg-black/55">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+24px)]">
        <p className="bg-black/45 px-2 py-1 text-center text-[11px] uppercase tracking-[0.14em] text-white/80" role="status">
          {camera === "off"
            ? t("cshelfNoCamera", "Câmera indisponível: veja o holograma aqui.")
            : camera === "opening"
              ? t("cshelfOpening", "Abrindo a câmera…")
              : t("cshelfDrag", "Arraste para girar")}
        </p>
        <button
          type="button"
          onClick={() => void toggle()}
          disabled={busy || !ready}
          aria-pressed={!holo}
          className="fl-sharp flex items-center gap-2 border px-5 py-3 text-sm font-bold uppercase tracking-[0.14em] text-black disabled:opacity-60"
          style={{ background: holo ? "#3FE0FF" : "#F2B705", borderColor: "#0B0B0D", boxShadow: "3px 3px 0 #0B0B0D" }}
        >
          {holo ? <Box className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          {holo ? t("cshelfShowTexture", "Ver com textura") : t("cshelfShowHolo", "Ver como holograma")}
        </button>
      </div>
    </div>
  )
}
