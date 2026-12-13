"use client"
// Molduras do jogo (B1): RpgRoot (fontes, defs, movimento reduzido),
// GoldenFrame, GamePanel, GameModal (central, com placa ou brasão no topo) e
// GameDrawer (lateral, molde do painel de setor da B4).
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { useSim3dPrefs } from "../ui/prefs"
import { rpgFontVars } from "./fonts"
import { GameIcon, RpgDefs, type IconName } from "./GameIcon"
import { feedback, motionMs } from "./feedback"
import s from "./rpg.module.css"

export const rpgCss = s

// `off`: mesmo <div> sem a pele RPG. A flag chega depois do 1º desenho; trocar o tipo do
// elemento raiz recriaria o <canvas> e o motor 3D ficaria preso ao canvas antigo (tela preta).
export function RpgRoot({ children, className = "", style, off = false }: { children: ReactNode; className?: string; style?: CSSProperties; off?: boolean }) {
  const { reduce } = useSim3dPrefs()
  return (
    <div
      className={off ? className : `${s.root} ${rpgFontVars} ${className}`}
      data-reduce={off ? undefined : reduce ? "1" : "0"}
      data-rpg-root={off ? undefined : ""}
      style={style}
    >
      {!off && <RpgDefs />}
      {children}
    </div>
  )
}

function Corners() {
  const c = (st: CSSProperties, rot: number) => (
    <svg className={s.corner} style={st} viewBox="0 0 18 18" aria-hidden>
      <g transform={`rotate(${rot} 9 9)`} fill="url(#rpg-gold)">
        <path d="M1 1h9v2H3v7H1V1Z" />
        <path d="M5 5h3v3H5z" transform="rotate(45 6.5 6.5)" />
      </g>
    </svg>
  )
  return (
    <>
      {c({ left: 3, top: 3 }, 0)}
      {c({ right: 3, top: 3 }, 90)}
      {c({ right: 3, bottom: 3 }, 180)}
      {c({ left: 3, bottom: 3 }, 270)}
    </>
  )
}

export function GoldenFrame({
  children,
  tone = "dark",
  ornate = false,
  glow = false,
  className = "",
  style,
  ...rest
}: {
  children?: ReactNode
  tone?: "dark" | "plain" | "parchment"
  ornate?: boolean
  glow?: boolean
  className?: string
  style?: CSSProperties
} & Record<`data-${string}`, string | undefined>) {
  return (
    <div className={`${s.frame} ${className}`} data-tone={tone} data-glow={glow ? "1" : undefined} style={style} {...rest}>
      {ornate && <Corners />}
      {children}
    </div>
  )
}

export function GamePanel({
  title,
  icon,
  children,
  className = "",
  style,
  ornate = true,
}: {
  title?: ReactNode
  icon?: IconName
  children?: ReactNode
  className?: string
  style?: CSSProperties
  ornate?: boolean
}) {
  return (
    <GoldenFrame ornate={ornate} className={`p-4 ${className}`} style={style}>
      {title && (
        <div className="mb-3">
          <div className="flex items-center gap-2.5">
            {icon && <GameIcon name={icon} size={24} />}
            <h3 className={`${s.panelTitle} text-[22px] leading-tight`}>{title}</h3>
          </div>
          <div className={`${s.rule} mt-2`} />
        </div>
      )}
      {children}
    </GoldenFrame>
  )
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("Politica")
  return (
    <button type="button" className={s.close} onClick={onClick} aria-label={t("sim3dRpgClose", "Fechar")} data-rpg-close>
      <GameIcon name="fechar" size={20} />
    </button>
  )
}

/** Fecha com animação de saída (respeita movimento reduzido). */
function useClosing(onClose: () => void, ms = 170) {
  const [closing, setClosing] = useState(false)
  const done = useRef(false)
  const close = useCallback(() => {
    if (done.current) return
    done.current = true
    feedback("close")
    setClosing(true)
    window.setTimeout(onClose, motionMs(ms))
  }, [onClose, ms])
  return { closing, close }
}

export function GameModal({
  open = true,
  onClose,
  title,
  variant = "plaque",
  crest,
  width = 980,
  children,
  label,
  className = "",
}: {
  open?: boolean
  onClose: () => void
  title?: ReactNode
  /** placa no topo (ref. 03) ou título grande com brasão (ref. 04) */
  variant?: "plaque" | "crest" | "none"
  crest?: ReactNode
  width?: number
  children?: ReactNode
  label?: string
  className?: string
}) {
  const { closing, close } = useClosing(onClose)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    feedback("open")
    const prev = document.activeElement as HTMLElement | null
    box.current?.focus()
    // captura: o modal fecha antes (e no lugar) do painel/da tela que também escutam o Esc
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation()
        close()
      } else if (e.key === "Tab" && box.current) trapTab(e, box.current)
    }
    window.addEventListener("keydown", onKey, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      prev?.focus?.()
    }
  }, [open, close])
  if (!open) return null
  return (
    <div className={s.overlay} data-closing={closing ? "1" : undefined} onMouseDown={(e) => e.target === e.currentTarget && close()} data-rpg-modal>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === "string" ? title : undefined)}
        tabIndex={-1}
        className={`${s.modal} w-full outline-none ${className}`}
        style={{ maxWidth: width, marginTop: variant === "none" ? 0 : 24, maxHeight: `calc(100dvh - ${variant === "none" ? 32 : 56}px)` }}
      >
        <GoldenFrame ornate glow className="flex min-h-0 flex-1 flex-col">
          {variant === "plaque" && title && (
            <div className={s.plaque}>
              <div className={s.plaqueInner} />
              <span className={`${s.plaqueText} flex items-center gap-2 text-[19px] sm:gap-3 sm:text-[26px]`}>
                {crest}
                {title}
              </span>
            </div>
          )}
          {variant === "crest" && (
            <div className="relative flex flex-col items-center pt-3">
              {crest && <div className="-mt-12 mb-1">{crest}</div>}
              {title && (
                <div className="flex items-center gap-3">
                  <Diamond />
                  <h2 className={`${s.serif} text-[34px] font-bold italic leading-none sm:text-[44px]`} style={{ color: "#FFD77A", textShadow: "0 2px 0 #5c3d0e, 0 0 18px rgba(255,215,122,.35)" }}>
                    {title}
                  </h2>
                  <Diamond flip />
                </div>
              )}
            </div>
          )}
          <div className="absolute right-3 top-3 z-10">
            <CloseButton onClick={close} />
          </div>
          <div className={`min-h-0 flex-1 overflow-y-auto ${variant === "plaque" ? "pt-8" : ""}`}>{children}</div>
        </GoldenFrame>
      </div>
    </div>
  )
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** Tab e Shift+Tab ficam dentro da caixa (modal). */
function trapTab(e: KeyboardEvent, root: HTMLElement) {
  const els = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
  if (!els.length) {
    e.preventDefault()
    root.focus()
    return
  }
  const first = els[0]
  const last = els[els.length - 1]
  const cur = document.activeElement as HTMLElement | null
  const inside = !!cur && root.contains(cur)
  if (e.shiftKey && (!inside || cur === first || cur === root)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && (!inside || cur === last)) {
    e.preventDefault()
    first.focus()
  }
}

function Diamond({ flip = false }: { flip?: boolean }) {
  return (
    <svg width="64" height="10" viewBox="0 0 64 10" aria-hidden style={{ transform: flip ? "scaleX(-1)" : undefined }}>
      <path d="M0 5h50" stroke="url(#rpg-gold)" strokeWidth="1.5" />
      <path d="M50 5l5-4 5 4-5 4z" fill="url(#rpg-gold)" />
    </svg>
  )
}

/** Divisor com losango no meio (ref. 04). */
export function OrnateRule({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`} aria-hidden>
      <div className="h-px flex-1" style={{ background: "linear-gradient(90deg,transparent,#B8862E)" }} />
      <svg width="22" height="10" viewBox="0 0 22 10">
        <path d="M11 1l4 4-4 4-4-4z" fill="#B8862E" />
        <path d="M3 5l2-2 2 2-2 2zM15 5l2-2 2 2-2 2z" fill="#B8862E" />
      </svg>
      <div className="h-px flex-1" style={{ background: "linear-gradient(270deg,transparent,#B8862E)" }} />
    </div>
  )
}

export function GameDrawer({
  onClose,
  children,
  width = "min(max(30vw, 420px), 520px)",
  label,
}: {
  onClose: () => void
  children?: ReactNode
  width?: string
  label?: string
}) {
  const { closing, close } = useClosing(onClose)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    feedback("open")
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [close])
  // teclado: o foco entra no painel ao abrir e volta para quem abriu ao fechar
  useEffect(() => {
    const el = root.current
    const prev = document.activeElement as HTMLElement | null
    el?.focus({ preventScroll: true })
    return () => {
      if (prev?.isConnected && (!document.activeElement || document.activeElement === document.body || el?.contains(document.activeElement))) prev.focus({ preventScroll: true })
    }
  }, [])
  return (
    <aside
      ref={root}
      tabIndex={-1}
      className={`${s.drawer} pointer-events-auto absolute bottom-[76px] right-3 top-[84px] z-40 flex max-w-[calc(100vw-24px)] outline-none md:bottom-3`}
      style={{ width, minWidth: 320 }}
      data-closing={closing ? "1" : undefined}
      aria-label={label}
      data-rpg-drawer
    >
      <GoldenFrame ornate glow className="relative flex min-h-0 w-full flex-col overflow-hidden">
        <div className="absolute right-3 top-3 z-10">
          <CloseButton onClick={close} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </GoldenFrame>
    </aside>
  )
}
