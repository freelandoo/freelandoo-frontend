"use client"

// features/meu-mundo/ui/guide/guide-card.tsx — o CARD DO GUIA (01/12, pedido do Alex).
//
// O personagem de quem joga sai por cima de uma placa marrom com aro de latão e
// engrenagens e FALA (o texto aparece letra a letra; um toque completa). Serve à
// missão (o que a gente tem que fazer, com a lista do capítulo), ao tour (o que é
// cada coisa da tela) e ao "tem um monstro ali". `compact` = o card pequeno do canto.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { speak, stopVoice } from "../../engine/audio/voice"
import { X } from "lucide-react"
import { archivo } from "../status/evo-skin"
import { gearPath } from "../kit/steam/steam-frame"
import s from "./guide-card.module.css"

export interface GuideAction {
  label: string
  run: () => void
  primary?: boolean
  busy?: boolean
}

export interface GuideListItem {
  key: string
  label: string
  state: "done" | "now" | "later"
}

export interface GuideCardProps {
  art?: { src: string; cutout: boolean } | null
  eyebrow?: string
  name?: string
  /** A fala (letra a letra). */
  text: string
  /** 08/12: a fala falada (ids de engine/audio/voice.ts); o card some = cala */
  voice?: string | readonly string[] | null
  /** Linha miúda embaixo da fala (onde, distância, "pronto para entregar"). */
  sub?: { text: string; tone?: "ready" | "near" } | null
  list?: GuideListItem[]
  actions?: GuideAction[]
  /** Progresso do tour (bolinhas). */
  dots?: { n: number; at: number } | null
  onClose?: () => void
  closeLabel?: string
  compact?: boolean
  /** 07/12 (Alex): o card que fala, pequeno (um objetivo por vez, sem cobrir o jogo no celular). */
  slim?: boolean
  leaving?: boolean
  /** Sem letra a letra (card do canto, texto que só muda de valor). */
  instant?: boolean
  className?: string
  style?: CSSProperties
  children?: ReactNode
}

function Gear({ cls, teeth }: { cls: string; teeth: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  return (
    <svg className={cls} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={`gg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE3A3" />
          <stop offset="0.45" stopColor="#C8913F" />
          <stop offset="1" stopColor="#5E3B12" />
        </linearGradient>
      </defs>
      <path d={gearPath(20, 20, teeth, 19, 15)} fill={`url(#gg${id})`} stroke="#2A1A07" strokeWidth="0.8" />
      <circle cx="20" cy="20" r="9" fill="#3a220e" stroke="#E8B65B" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="3.2" fill="#FFB347" />
    </svg>
  )
}

const reduced = () => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-mm-fx") === "low")

/** O texto aparecendo letra a letra (para no toque). */
function useTyped(text: string, instant: boolean) {
  const [n, setN] = useState(instant ? text.length : 0)
  const [prev, setPrev] = useState(text)
  if (prev !== text) {
    setPrev(text)
    setN(instant || reduced() ? text.length : 0)
  }
  useEffect(() => {
    if (n >= text.length) return
    const id = window.setTimeout(() => setN((v) => Math.min(text.length, v + 2)), 22)
    return () => window.clearTimeout(id)
  }, [n, text])
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setN(text.length) }
}

export function GuideCard({ voice, art, eyebrow, name, text, sub, list, actions, dots, onClose, closeLabel, compact, slim, leaving, instant, className, style, children }: GuideCardProps) {
  const typed = useTyped(text, !!instant || !!compact)
  const voiceKey = voice ? (typeof voice === "string" ? voice : voice.join("|")) : ""
  useEffect(() => {
    if (!voiceKey) return
    const ids = voiceKey.split("|")
    void speak(ids)
    return () => stopVoice(ids)
  }, [voiceKey])
  const live = useRef<HTMLParagraphElement>(null)
  return (
    <div className={`${s.root} ${compact ? s.compact : ""} ${slim ? s.slim : ""} ${leaving ? s.leaving : ""} ${art ? "" : s.noArt} ${archivo.className} ${className ?? ""}`} style={style}>
      <div className={s.panel}>
        <div className={s.leather}>
          <i className={`${s.rivet} ${s.r1}`} aria-hidden />
          <i className={`${s.rivet} ${s.r2}`} aria-hidden />
          <i className={`${s.rivet} ${s.r3}`} aria-hidden />
          <i className={`${s.rivet} ${s.r4}`} aria-hidden />
          {(eyebrow || name) && (
            <div className={s.eyebrow}>
              {eyebrow && <span>{eyebrow}</span>}
              {name && <span className={s.name}>{eyebrow ? " · " : ""}{name}</span>}
            </div>
          )}
          {/* toque na fala completa o texto (sem esperar as letras) */}
          <p ref={live} className={s.say} onClick={typed.finish} aria-live="polite" aria-label={text}>
            <span aria-hidden>{typed.shown}</span>
            {!typed.done && (
              <span className={s.caret} aria-hidden>
                ▌
              </span>
            )}
          </p>
          {sub && (
            <p className={s.sub} data-tone={sub.tone}>
              {sub.text}
            </p>
          )}
          {list && list.length > 0 && (
            <ul className={s.list}>
              {list.map((it) => (
                <li key={it.key} className={s.item} data-state={it.state}>
                  <span className={s.box} aria-hidden>
                    {it.state === "done" ? "✓" : it.state === "now" ? "▶" : ""}
                  </span>
                  <span>{it.label}</span>
                </li>
              ))}
            </ul>
          )}
          {children}
          {((actions && actions.length > 0) || dots) && (
            <div className={s.actions}>
              {dots && (
                <span className={s.dots} aria-hidden>
                  {Array.from({ length: dots.n }, (_, i) => (
                    <i key={i} className={s.dot} data-on={i <= dots.at ? "" : undefined} />
                  ))}
                </span>
              )}
              {actions?.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  className={`${s.btn} ${a.primary ? s.primary : ""}`}
                  disabled={a.busy}
                  onClick={() => {
                    // primeiro toque com o texto ainda aparecendo: só completa
                    if (!typed.done && a.primary && !compact) return typed.finish()
                    a.run()
                  }}
                >
                  {a.busy ? "…" : a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {art && (
        <div className={`${s.portrait} ${art.cutout ? "" : s.boxed}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- retrato pequeno e estático (cache do navegador) */}
          <img src={art.src} alt="" draggable={false} decoding="async" />
        </div>
      )}
      <div className={s.gears} aria-hidden>
        <Gear cls={s.gearBig} teeth={12} />
        <Gear cls={s.gearSmall} teeth={9} />
      </div>
      {onClose && (
        <button type="button" className={s.close} onClick={onClose} aria-label={closeLabel ?? "Fechar"}>
          <X strokeWidth={3} />
        </button>
      )}
    </div>
  )
}
