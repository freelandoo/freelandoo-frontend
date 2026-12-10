"use client"

// features/meu-mundo/ui/clan/clan-cards.tsx — os DOIS CARDS GRANDES da escolha Raposa × Vampiro
// (pedido do Alex, 09/12: os botões pequenos deixavam a tela vazia). Cada card tem camadas que
// andam em profundidades diferentes conforme o dedo/mouse (paralaxe): o retrato pintado ao fundo,
// o brilho que segue o dedo e o nome na frente. Tocar = explosão de partículas na cor da classe saindo do card
// e, logo depois, o palco 3D de sempre (clan-choice.tsx) com o personagem.
// Movimento reduzido: sem inclinação e sem partículas (escolhe na hora).

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import { MM } from "../hud/tokens"
import { PORTRAIT } from "../portraits"
import { CLANS, YOUNG_BODY, type Clan, type Sex } from "../../classes"
const SPARK: Record<Clan, string[]> = {
  raposa: ["#FFB347", "#FF7A1F", "#FFE08A", "#F2B705", "#FFFFFF"],
  vampiro: ["#E0213B", "#FF4D6D", "#9B5CFF", "#C21A3A", "#FFFFFF"],
}
/** Quanto o card espera a explosão antes de abrir o palco (ms). */
const PICK_DELAY = 520

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

type P = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  kind: 0 | 1
}

/**
 * Partículas da escolha: uma tela por cima de tudo, criada na hora e removida quando a última
 * partícula some (sobrevive ao card sair da tela). Raposa = brasas que sobem; Vampiro = faíscas
 * de sangue que caem. Mais um anel de choque no ponto do toque.
 */
function burst(x: number, y: number, clan: Clan) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const cv = document.createElement("canvas")
  cv.setAttribute("aria-hidden", "true")
  Object.assign(cv.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "80",
  })
  cv.width = Math.round(window.innerWidth * dpr)
  cv.height = Math.round(window.innerHeight * dpr)
  document.body.appendChild(cv)
  const g = cv.getContext("2d")
  if (!g) return cv.remove()
  g.scale(dpr, dpr)
  const pal = SPARK[clan]
  const up = clan === "raposa" ? -1 : 1
  const ps: P[] = []
  const n = window.innerWidth < 640 ? 90 : 150
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = 3 + Math.random() * 12
    const max = 40 + Math.random() * 50
    ps.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: max,
      max,
      size: 1.5 + Math.random() * 3.5,
      color: pal[i % pal.length],
      kind: Math.random() < 0.3 ? 1 : 0,
    })
  }
  let ring = 0
  let raf = 0
  const tick = () => {
    g.clearRect(0, 0, window.innerWidth, window.innerHeight)
    g.globalCompositeOperation = "lighter"
    // anel de choque
    if (ring < 1) {
      ring += 0.05
      g.strokeStyle = pal[0]
      g.globalAlpha = (1 - ring) * 0.8
      g.lineWidth = 6 * (1 - ring) + 1
      g.beginPath()
      g.arc(x, y, 20 + ring * Math.max(window.innerWidth, window.innerHeight) * 0.35, 0, Math.PI * 2)
      g.stroke()
    }
    let alive = 0
    for (const p of ps) {
      if (p.life <= 0) continue
      alive++
      p.life--
      p.vx *= 0.94
      p.vy = p.vy * 0.94 + up * 0.12
      p.x += p.vx + Math.sin((p.max - p.life) * 0.2 + p.size) * 0.4
      p.y += p.vy
      const k = p.life / p.max
      g.globalAlpha = Math.min(1, k * 1.6)
      g.fillStyle = p.color
      if (p.kind === 1) {
        // risco (faísca alongada na direção do movimento)
        g.strokeStyle = p.color
        g.lineWidth = p.size * 0.6
        g.beginPath()
        g.moveTo(p.x, p.y)
        g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3)
        g.stroke()
      } else {
        g.beginPath()
        g.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2)
        g.fill()
      }
    }
    if (alive > 0 || ring < 1) raf = requestAnimationFrame(tick)
    else cv.remove()
  }
  raf = requestAnimationFrame(tick)
  // rede de segurança: aba em segundo plano congela o rAF
  window.setTimeout(() => {
    cancelAnimationFrame(raf)
    cv.remove()
  }, 4000)
}

function ClanCard({
  clan,
  sex,
  name,
  line,
  accent,
  picked,
  onPick,
}: {
  clan: Clan
  sex: Sex
  name: string
  line: string
  accent: string
  picked: Clan | null
  onPick: (c: Clan, x: number, y: number) => void
}) {
  const ref = useRef<HTMLButtonElement | null>(null)
  const [hot, setHot] = useState(false)
  const on = picked === clan
  const off = picked !== null && !on

  // a inclinação vai direto nas variáveis CSS (sem re-render a cada movimento)
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (!el || reducedMotion()) return
    const r = el.getBoundingClientRect()
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1
    el.style.setProperty("--mx", nx.toFixed(3))
    el.style.setProperty("--my", ny.toFixed(3))
  }
  const leave = () => {
    setHot(false)
    ref.current?.style.setProperty("--mx", "0")
    ref.current?.style.setProperty("--my", "0")
  }

  return (
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={`${name}. ${line}`}
      disabled={picked !== null}
      onPointerEnter={() => setHot(true)}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        // teclado (clientX 0): explode do centro do card
        const x = e.clientX || r.left + r.width / 2
        const y = e.clientY || r.top + r.height / 2
        onPick(clan, x, y)
      }}
      className="group relative h-full min-w-0 flex-1 overflow-hidden text-left outline-none focus-visible:ring-2"
      style={
        {
          "--mx": 0,
          "--my": 0,
          borderRadius: MM.radius.card,
          border: `2px solid ${hot || on ? accent : MM.border}`,
          boxShadow: hot || on ? `6px 6px 0 #000, 0 0 40px ${accent}55` : MM.shadow,
          transform: `perspective(900px) rotateY(calc(var(--mx) * 9deg)) rotateX(calc(var(--my) * -7deg)) scale(${on ? 1.04 : off ? 0.94 : hot ? 1.02 : 1})`,
          opacity: off ? 0.25 : 1,
          filter: off ? "grayscale(0.8)" : undefined,
          transition: "transform 180ms ease-out, opacity 300ms ease, filter 300ms ease, border-color 150ms ease, box-shadow 200ms ease",
          transformStyle: "preserve-3d",
          willChange: "transform",
          background: "#05070A",
        } as React.CSSProperties
      }
    >
      {/* fundo: o retrato pintado cobrindo o card (anda ao contrário do dedo, com folga nas bordas) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo */}
      <img
        src={PORTRAIT[YOUNG_BODY[clan][sex]]}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-[-7%] h-[114%] w-[114%] max-w-none object-cover"
        style={{
          objectPosition: "50% 22%",
          transform: `translate3d(calc(var(--mx) * -16px), calc(var(--my) * -12px), 0) scale(${hot || on ? 1.06 : 1})`,
          transition: "transform 260ms ease-out",
        }}
      />
      {/* véu: escurece as bordas e tinge de leve com a cor da classe */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 85% 70% at 50% 35%, transparent 40%, rgba(5,7,10,0.55) 100%), linear-gradient(180deg, transparent 55%, ${accent}26 100%)`,
        }}
      />
      {/* brilho que segue o dedo */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at calc(50% + var(--mx) * 50%) calc(50% + var(--my) * 50%), rgba(255,255,255,0.14), transparent 45%)`,
          opacity: hot ? 1 : 0,
          transition: "opacity 200ms ease",
        }}
      />
      {/* frente: nome e o que faz (anda mais que tudo) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-5"
        style={{
          background: "linear-gradient(180deg, transparent, rgba(5,7,10,0.92) 55%)",
          transform: "translate3d(calc(var(--mx) * 26px), calc(var(--my) * 14px), 0)",
          transition: "transform 180ms ease-out",
        }}
      >
        <span className="block h-1 w-10 sm:w-14" style={{ background: accent }} />
        <p
          className="mt-2 text-[22px] font-black uppercase leading-none tracking-[0.08em] sm:text-[40px]"
          style={{
            color: MM.text,
            textShadow: `3px 3px 0 #000, 0 0 24px ${accent}88`,
          }}
        >
          {name}
        </p>
        <p className="mt-1.5 text-[11px] leading-snug sm:text-[14px]" style={{ color: MM.muted }}>
          {line}
        </p>
      </div>
    </button>
  )
}

/** Os dois cards lado a lado; `onPick` chega depois da explosão (ou na hora, com movimento reduzido). */
export default function ClanCards({
  sex,
  title,
  what,
  accent,
  ariaLabel,
  onPick,
}: {
  sex: Sex
  title: Record<Clan, string>
  what: Record<Clan, string>
  accent: Record<Clan, string>
  ariaLabel: string
  onPick: (c: Clan) => void
}) {
  const [picked, setPicked] = useState<Clan | null>(null)
  const pick = (c: Clan, x: number, y: number) => {
    if (picked) return
    if (reducedMotion()) return onPick(c)
    setPicked(c)
    burst(x, y, c)
    window.setTimeout(() => onPick(c), PICK_DELAY)
  }
  return (
    <div
      className="pointer-events-auto mt-4 flex w-full max-w-[860px] flex-1 gap-3 sm:gap-5"
      style={{ maxHeight: 620, minHeight: 300, marginBottom: "4vh" }}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {CLANS.map((c) => (
        <ClanCard key={c} clan={c} sex={sex} name={title[c]} line={what[c]} accent={accent[c]} picked={picked} onPick={pick} />
      ))}
    </div>
  )
}
