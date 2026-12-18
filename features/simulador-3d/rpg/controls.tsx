"use client"
// Controles do jogo (B1): GameButton (6 estados), XPBar, AttributeBar,
// LevelEmblem, AnimatedResourceCounter.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react"
import { reducedMotion } from "../ui/prefs"
import { GameIcon, type IconName } from "./GameIcon"
import { feedback, type FeedbackKind } from "./feedback"
import { DUR, RPG } from "./tokens"
import s from "./rpg.module.css"

// ── botão ────────────────────────────────────────────────────────────────────

export type ButtonState = "idle" | "loading" | "success" | "disabled"

export function GameButton({
  variant = "primary",
  size = "md",
  icon,
  state = "idle",
  sound = "confirm",
  children,
  className = "",
  onClick,
  ...rest
}: {
  variant?: "primary" | "secondary" | "danger" | "ghost"
  size?: "sm" | "md" | "lg"
  icon?: IconName
  /** repouso/hover/clique vêm do CSS; aqui os estados de dado */
  state?: ButtonState
  sound?: FeedbackKind | null
  children?: ReactNode
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  const disabled = state === "disabled" || rest.disabled
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      aria-busy={state === "loading" || undefined}
      className={`${s.btn} ${className}`}
      data-variant={variant}
      data-size={size}
      data-state={state}
      onClick={(e) => {
        if (state === "loading") return
        if (sound) feedback(sound)
        onClick?.(e)
      }}
    >
      {state === "loading" ? (
        <span className={s.spin} aria-hidden />
      ) : state === "success" ? (
        <span className={s.pop}>
          <GameIcon name="check" size={size === "lg" ? 26 : 20} tone={variant === "primary" ? "current" : "gold"} />
        </span>
      ) : icon ? (
        <GameIcon name={icon} size={size === "lg" ? 28 : size === "sm" ? 18 : 22} tone={variant === "primary" || variant === "danger" ? "current" : "gold"} />
      ) : null}
      <span className="relative">{children}</span>
    </button>
  )
}

// ── barras ───────────────────────────────────────────────────────────────────

const clamp01 = (x: number) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0)
const fmtInt = (n: number) => Math.round(n).toLocaleString("pt-BR")

export function XPBar({
  value,
  max,
  height = 26,
  showText = true,
  text,
  className = "",
}: {
  value: number
  max: number
  height?: number
  showText?: boolean
  text?: string
  className?: string
}) {
  const p = clamp01(max > 0 ? value / max : 0)
  return (
    <div
      className={`${s.track} ${className}`}
      style={{ height }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      data-rpg-xp={`${Math.round(value)}/${Math.round(max)}`}
    >
      <div
        className={s.fill}
        style={{
          width: `${p * 100}%`,
          background: "linear-gradient(90deg,#0E7FC4 0%,#22B9F5 60%,#7FE0FF 100%)",
          boxShadow: "0 0 10px rgba(34,185,245,.7)",
        }}
      >
        <div className={s.sheen} />
      </div>
      {showText && (
        <div className={s.barText} style={{ fontSize: Math.max(11, Math.round(height * 0.55)) }}>
          {text ?? `${fmtInt(value)} / ${fmtInt(max)} XP`}
        </div>
      )}
    </div>
  )
}

const BAR_FILL: Record<string, string> = {
  gold: "linear-gradient(90deg,#B07C25 0%,#E9BC5C 55%,#FFE29A 100%)",
  green: "linear-gradient(90deg,#3D9A26 0%,#70D94B 70%,#B6F59A 100%)",
  blue: "linear-gradient(90deg,#0E7FC4 0%,#22B9F5 70%,#8BE3FF 100%)",
  red: "linear-gradient(90deg,#9E2F24 0%,#E75C4C 70%,#FF9C8F 100%)",
}

export function AttributeBar({
  label,
  value,
  max = 100,
  icon,
  color = "gold",
  height = 14,
  compact = false,
  delta,
  labelWidth = 130,
  labelSize = 18,
}: {
  label?: ReactNode
  value: number | null
  max?: number
  icon?: IconName
  color?: "gold" | "green" | "blue" | "red"
  height?: number
  compact?: boolean
  /** variação recente, mostrada como +n/−n que sobe e some */
  delta?: number | null
  labelWidth?: number
  labelSize?: number
}) {
  const p = value == null ? 0 : clamp01(value / max)
  const bar = (
    <div className={s.track} data-rim={compact ? "none" : undefined} style={{ height, flex: 1 }} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value ?? undefined} aria-label={typeof label === "string" ? label : undefined}>
      <div className={s.fill} style={{ width: `${p * 100}%`, background: BAR_FILL[color], boxShadow: color === "gold" ? "0 0 8px rgba(255,200,90,.45)" : undefined }} />
    </div>
  )
  if (compact) return bar
  return (
    <div className="flex items-center gap-3" data-rpg-attr={typeof label === "string" ? label : undefined}>
      {icon && <GameIcon name={icon} size={28} />}
      {label && <span className="shrink-0 truncate font-semibold text-[#F5EFDF]" style={{ width: labelWidth, fontSize: labelSize }}>{label}</span>}
      {bar}
      {delta ? (
        <span key={`${delta}-${value}`} className={`${s.delta} w-10 text-right text-[14px]`} style={{ color: delta > 0 ? RPG.green : RPG.red }}>
          {delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}
        </span>
      ) : delta === 0 ? (
        <span className="w-10" aria-hidden />
      ) : null}
    </div>
  )
}

// ── emblema de nível ─────────────────────────────────────────────────────────

function Laurel({ flip = false, h = 34 }: { flip?: boolean; h?: number }) {
  return (
    <svg viewBox="0 0 16 34" height={h} width={(h * 16) / 34} aria-hidden style={{ transform: flip ? "scaleX(-1)" : undefined }}>
      <g fill="url(#rpg-gold)">
        <path d="M13 33C6 29 2.5 22 3 12" stroke="url(#rpg-gold)" strokeWidth="1.4" fill="none" />
        <ellipse cx="5.5" cy="6" rx="2" ry="4" transform="rotate(-20 5.5 6)" />
        <ellipse cx="3.8" cy="12" rx="2" ry="4" transform="rotate(-45 3.8 12)" />
        <ellipse cx="3.6" cy="18.5" rx="2" ry="4" transform="rotate(-65 3.6 18.5)" />
        <ellipse cx="5.2" cy="24.5" rx="2" ry="4" transform="rotate(-85 5.2 24.5)" />
        <ellipse cx="8.6" cy="29.5" rx="2" ry="3.6" transform="rotate(-105 8.6 29.5)" />
      </g>
    </svg>
  )
}

/**
 * Emblema de nível. `plaque` = "Nível 3" entre louros (ref. 02);
 * `crest` = brasão com coroa e prédios (ref. 03); `badge` = só o número.
 */
export function LevelEmblem({
  level,
  label = "Nível",
  variant = "plaque",
  size = 1,
}: {
  level: number
  label?: string
  variant?: "plaque" | "crest" | "badge"
  size?: number
}) {
  if (variant === "crest") {
    const w = 120 * size
    return (
      <svg viewBox="0 0 120 120" width={w} height={w} aria-label={`${label} ${level}`} role="img" data-rpg-level={level}>
        <g fill="url(#rpg-gold)">
          <path d="M44 14l6 8 10-12 10 12 6-8 4 16H40z" />
          <path d="M28 30h64v38c0 18-14 30-32 38-18-8-32-20-32-38V30zm6 6v32c0 14 11 24 26 31 15-7 26-17 26-31V36H34z" />
          <path d="M44 80V58h8v22zm12 0V46h8v34zm12 0V54h8v26zM40 82h40v4H40z" />
          <path d="M22 40c-8 14-6 34 8 50l3-3c-12-14-14-32-7-45zM98 40c8 14 6 34-8 50l-3-3c12-14 14-32 7-45z" opacity=".85" />
        </g>
      </svg>
    )
  }
  if (variant === "badge") {
    const d = 46 * size
    return (
      <div className="relative grid place-items-center" style={{ width: d, height: d }} data-rpg-level={level} aria-label={`${label} ${level}`}>
        <svg viewBox="0 0 46 46" width={d} height={d} className="absolute inset-0" aria-hidden>
          <path d="M23 2l18 10v22L23 44 5 34V12z" fill="#0B1828" stroke="url(#rpg-gold)" strokeWidth="2.5" />
        </svg>
        <span className={`${s.serif} relative font-bold`} style={{ color: RPG.goldLight, fontSize: 20 * size }}>
          {level}
        </span>
      </div>
    )
  }
  return (
    <div className="inline-flex items-center" data-rpg-level={level} style={{ transform: size !== 1 ? `scale(${size})` : undefined }}>
      <Laurel />
      <div
        className="-mx-1 rounded-[10px] px-5 py-0.5"
        style={{
          border: "2px solid transparent",
          background: "linear-gradient(180deg,#14283d,#0a1626) padding-box, linear-gradient(135deg,#7a5518,#ffe39a,#b07c25) border-box",
        }}
      >
        <span className={`${s.serif} text-[24px] font-semibold`} style={{ color: RPG.goldLight }}>
          {label} <span className="text-[30px] font-bold">{level}</span>
        </span>
      </div>
      <Laurel flip />
    </div>
  )
}

// ── contador animado ─────────────────────────────────────────────────────────

/**
 * Número que corre até o novo valor e pisca verde/vermelho na mudança.
 * Movimento reduzido = troca direta (sem piscar).
 */
export function AnimatedResourceCounter({
  value,
  format = fmtInt,
  className = "",
  duration = DUR.count,
}: {
  value: number | null
  format?: (n: number) => string
  className?: string
  duration?: number
}) {
  const [shown, setShown] = useState(value ?? 0)
  const [flash, setFlash] = useState<"" | "up" | "down">("")
  const from = useRef(value ?? 0)
  const raf = useRef(0)
  useEffect(() => {
    if (value == null) return
    const start = from.current
    if (start === value) return
    from.current = value
    if (reducedMotion() || duration <= 0) {
      setShown(value)
      return
    }
    setFlash(value > start ? "up" : "down")
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / duration)
      const e = 1 - Math.pow(1 - k, 3)
      setShown(start + (value - start) * e)
      if (k < 1) raf.current = requestAnimationFrame(step)
    }
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(step)
    const off = window.setTimeout(() => setFlash(""), 750)
    return () => {
      cancelAnimationFrame(raf.current)
      window.clearTimeout(off)
    }
  }, [value, duration])
  if (value == null) return <span className={className}>—</span>
  return (
    <span className={`${s.num} ${flash === "up" ? s.flashUp : flash === "down" ? s.flashDown : ""} ${className}`} data-rpg-counter={value}>
      {format(shown)}
    </span>
  )
}
