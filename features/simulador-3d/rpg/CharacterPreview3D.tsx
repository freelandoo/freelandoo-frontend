"use client"
// RPG B6: personagem 3D do modal do prefeito. Só existe com o modal aberto:
// cria o Engine ao montar e descarta ao desmontar. Arrastar (ou ← →) gira;
// solto, volta a girar sozinho devagar. Movimento reduzido = parado.
import { useEffect, useRef, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { useSim3dPrefs } from "../ui/prefs"
import type { AvatarSpec, CharacterHandle, CharacterLook, CharacterStats } from "./character3d"
import { GameIcon } from "./GameIcon"
import s from "./rpg.module.css"

export function CharacterPreview3D({
  avatar,
  backdrop,
  look,
  className = "",
  onStats,
}: {
  /** Visual por slot (B7): a troca aparece na hora, sem recriar a cena. */
  look?: CharacterLook
  /** Personagem modular (esqueleto + peça por slot). null = manequim provisório; undefined = ainda lendo o guarda-roupa (não cria a cena). */
  avatar?: AvatarSpec | null
  /** Foto do fundo (prédio institucional). */
  backdrop?: string | null
  className?: string
  onStats?: (s: CharacterStats) => void
}) {
  const t = useTranslations("Politica")
  const { reduce } = useSim3dPrefs()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handle = useRef<CharacterHandle | null>(null)
  const [ready, setReady] = useState(false)
  const reduceRef = useRef(reduce)
  reduceRef.current = reduce
  const lookRef = useRef(look)
  lookRef.current = look
  const avatarRef = useRef(avatar)
  avatarRef.current = avatar
  // a cena só nasce de novo se o esqueleto mudar; peça trocada vai por setAvatar
  const skeleton = avatar === undefined ? "?" : avatar?.skeleton ?? ""

  useEffect(() => {
    let alive = true
    let h: CharacterHandle | null = null
    const canvas = canvasRef.current
    if (!canvas || skeleton === "?") return
    import("./character3d")
      .then(({ createCharacter }) => createCharacter(canvas, { avatar: avatarRef.current, reduced: reduceRef.current, look: lookRef.current }))
      .then((c) => {
        if (!alive) return c.dispose()
        h = c
        handle.current = c
        setReady(true)
      })
      .catch(() => {})
    return () => {
      alive = false
      h?.dispose()
      handle.current = null
    }
  }, [skeleton])

  useEffect(() => {
    handle.current?.setReduced(reduce)
  }, [reduce, ready])

  // troca de visual: aplica na hora e vira de frente para a pessoa ver a peça
  const firstLook = useRef(true)
  useEffect(() => {
    if (!look || !handle.current) return
    handle.current.setLook(look)
    if (avatar && handle.current.stats().mode === "glb") return
    if (firstLook.current) firstLook.current = false
    else handle.current.faceFront()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, ready])

  // modo GLB: troca as peças que mudaram e vira de frente para a pessoa ver
  const avatarKey = avatar ? JSON.stringify(avatar) : ""
  const firstAvatar = useRef(true)
  useEffect(() => {
    const h = handle.current
    const a = avatarRef.current
    if (!a || !h || !ready) return
    // sem diferença do que já está na cena, setAvatar não carrega nada
    h.setAvatar(a)
    if (firstAvatar.current) firstAvatar.current = false
    else h.faceFront()
  }, [avatarKey, ready])

  useEffect(() => {
    if (!ready || !onStats) return
    const id = window.setInterval(() => handle.current && onStats(handle.current.stats()), 1000)
    return () => window.clearInterval(id)
  }, [ready, onStats])

  // arrastar para girar
  const drag = useRef<{ x: number; id: number } | null>(null)
  const resume = useRef(0)
  const pause = () => {
    window.clearTimeout(resume.current)
    handle.current?.setAutoRotate(false)
  }
  const later = () => {
    window.clearTimeout(resume.current)
    resume.current = window.setTimeout(() => handle.current?.setAutoRotate(true), 2500)
  }
  useEffect(() => () => window.clearTimeout(resume.current), [])

  return (
    <div className={`${s.stage} ${className}`} data-rpg-stage data-ready={ready ? "1" : "0"}>
      {/* foto em data URL tirada da própria cena: next/image não ajuda aqui */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {backdrop && <img src={backdrop} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" style={{ filter: "saturate(1.05) brightness(.8) blur(1.5px)", transform: "scale(1.03)" }} data-rpg-backdrop />}
      {/* vinheta: fundo some nas bordas e escurece embaixo, a plataforma brilha */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 42%, rgba(8,19,31,0) 0%, rgba(8,19,31,.35) 60%, rgba(6,15,25,.9) 100%), linear-gradient(180deg, rgba(6,15,25,.25) 0%, rgba(6,15,25,0) 30%, rgba(6,15,25,.15) 70%, rgba(6,15,25,.85) 100%)",
        }}
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full outline-none"
        tabIndex={0}
        aria-label={t("sim3dMayor_preview", "Personagem: arraste ou use as setas para girar")}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, id: e.pointerId }
          e.currentTarget.setPointerCapture(e.pointerId)
          pause()
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          handle.current?.rotate(-(e.clientX - d.x) * 0.012)
          d.x = e.clientX
        }}
        onPointerUp={() => {
          drag.current = null
          later()
        }}
        onPointerCancel={() => {
          drag.current = null
          later()
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
          e.preventDefault()
          pause()
          handle.current?.rotate(e.key === "ArrowLeft" ? 0.25 : -0.25)
          later()
        }}
      />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#D9AA48]/30 border-t-[#FFD77A]" />
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#060F19]/70 px-3 py-1 text-[12px] text-[#E9E2D0]/85">
        <GameIcon name="girar" size={14} />
        {t("sim3dMayor_dragHint", "Arraste para girar")}
      </div>
    </div>
  )
}
