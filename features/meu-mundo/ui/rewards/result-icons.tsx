// features/meu-mundo/ui/rewards/result-icons.tsx — os ícones de traço da tela de resultado (10/12/2026).
// SVG de linha fina em `currentColor` (a cor vem de quem usa): recompensas, atributos, indicadores e ornamentos.

import type { ReactElement } from "react"

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const

const paths: Record<string, ReactElement> = {
  // recompensas
  xp: (
    <>
      <circle cx="12" cy="12" r="8.6" {...P} strokeWidth={1.2} />
      <path d="M12 2.5 13.6 10.4 21.5 12 13.6 13.6 12 21.5 10.4 13.6 2.5 12 10.4 10.4Z" {...P} fill="currentColor" fillOpacity={0.25} />
      <path d="m7 7 3.6 3.6M17 7l-3.6 3.6M7 17l3.6-3.6M17 17l-3.6-3.6" {...P} strokeWidth={1} />
    </>
  ),
  trainer: <path d="M12 3.2 14.5 9l6.2.5-4.7 4 1.5 6.1L12 16.3 6.5 19.6 8 13.5l-4.7-4L9.5 9Z" {...P} fill="currentColor" fillOpacity={0.2} />,
  coins: (
    <>
      <path d="M8 3.5h8l4 5.5-8 11.5L4 9Z" {...P} fill="currentColor" fillOpacity={0.22} />
      <path d="M4 9h16M8 3.5 12 9l4-5.5M12 9v11.5" {...P} strokeWidth={1.1} />
    </>
  ),
  nectar: <path d="M12 3.5c3.5 4.6 6 7.8 6 10.7a6 6 0 0 1-12 0c0-2.9 2.5-6.1 6-10.7Z" {...P} fill="currentColor" fillOpacity={0.22} />,
  powder: (
    <>
      <path d="M3.5 18.5c1.6-4.4 4.5-9 8.5-11.5 4 2.5 6.9 7.1 8.5 11.5Z" {...P} fill="currentColor" fillOpacity={0.25} />
      <path d="M3 18.5h18M12 4.5v-1M17 6.5l.7-.7M7 6.5l-.7-.7" {...P} strokeWidth={1.1} />
    </>
  ),
  fragment: (
    <>
      <path d="M12 2.8 18 8.5 15.5 20.5h-7L6 8.5Z" {...P} fill="currentColor" fillOpacity={0.22} />
      <path d="M6 8.5h12M12 2.8 10 8.5l2 12 2-12Z" {...P} strokeWidth={1} />
    </>
  ),
  item: (
    <>
      <path d="M4 9.5h16v9.5H4Z" {...P} fill="currentColor" fillOpacity={0.18} />
      <path d="M4 9.5 6 5h12l2 4.5M10.5 12h3v2.5h-3Z" {...P} />
    </>
  ),
  rune: (
    <>
      <path d="M12 2.8 19.5 7v10L12 21.2 4.5 17V7Z" {...P} fill="currentColor" fillOpacity={0.18} />
      <path d="M12 7v10M9 9.5l3 2.5 3-2.5M9 14.5l3-2.5" {...P} strokeWidth={1.2} />
    </>
  ),
  marks: (
    <>
      <path d="M12 3.5v16M7.5 20h9M5 6.5h14M12 3.5l-1 1.5h2Z" {...P} />
      <path d="M5 6.5 2.8 12h4.4ZM19 6.5 16.8 12h4.4Z" {...P} strokeWidth={1.2} />
      <path d="M2.8 12a2.2 2.2 0 0 0 4.4 0M16.8 12a2.2 2.2 0 0 0 4.4 0" {...P} fill="currentColor" fillOpacity={0.25} />
    </>
  ),
  wear: <path d="m14 6 4 4-9.5 9.5-4-4ZM14 6l2.5-2.5 4 4L18 10M6.5 17.5l-2 2" {...P} />,
  // atributos e vitais
  speed: (
    <>
      <path d="M4 18 18 6M13 6h5v5" {...P} />
      <path d="M5 11.5c2-.3 4 .2 5.5 1.5M8 6.5c1.4 1 2.2 2.4 2.5 4" {...P} strokeWidth={1.2} />
    </>
  ),
  strength: (
    <>
      <circle cx="12" cy="12" r="7" {...P} />
      <circle cx="12" cy="12" r="2.4" {...P} fill="currentColor" fillOpacity={0.3} />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" {...P} />
    </>
  ),
  dexterity: (
    <>
      <path d="M12 3 21 12 12 21 3 12Z" {...P} />
      <path d="M12 7.5 16.5 12 12 16.5 7.5 12Z" {...P} fill="currentColor" fillOpacity={0.3} />
    </>
  ),
  intelligence: (
    <>
      <path d="M12 2.5 13.4 10.6 21.5 12 13.4 13.4 12 21.5 10.6 13.4 2.5 12 10.6 10.6Z" {...P} fill="currentColor" fillOpacity={0.3} />
      <path d="m6.5 6.5 2 2M17.5 6.5l-2 2M6.5 17.5l2-2M17.5 17.5l-2-2" {...P} strokeWidth={1.1} />
    </>
  ),
  accuracy: (
    <>
      <circle cx="12" cy="12" r="8" {...P} />
      <circle cx="12" cy="12" r="4.2" {...P} />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  vigor: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" {...P} fill="currentColor" fillOpacity={0.22} />,
  energy: <path d="M13.5 2.8 5.5 13.5h6l-1 7.7 8-10.7h-6Z" {...P} fill="currentColor" fillOpacity={0.3} />,
  stress: (
    <>
      <circle cx="12" cy="12" r="8" {...P} />
      <path d="M8 9.5l2 1M16 9.5l-2 1M8.5 16c1-1.2 2.2-1.8 3.5-1.8s2.5.6 3.5 1.8" {...P} />
    </>
  ),
  satiety: <path d="M5 11h14a7 7 0 0 1-14 0ZM8 7.5c0-1.5 1.5-1.5 1.5-3M12 7.5c0-1.5 1.5-1.5 1.5-3M16 7.5c0-1.5 1.5-1.5 1.5-3" {...P} />,
  mood: (
    <>
      <circle cx="12" cy="12" r="8" {...P} />
      <path d="M8.5 14c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2M9 9.5h.01M15 9.5h.01" {...P} strokeWidth={2} />
    </>
  ),
  health: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z" {...P} fill="currentColor" fillOpacity={0.22} />,
  // indicadores, abas e ornamentos
  time: (
    <>
      <circle cx="12" cy="13.5" r="7.5" {...P} />
      <path d="M12 13.5V9.5M10 3h4M12 3v2.5M18 6.5l1.3-1.3" {...P} />
    </>
  ),
  combo: (
    <>
      <path d="M4 4l9.5 9.5M20 4l-9.5 9.5M4 4h3M4 4v3M20 4h-3M20 4v3" {...P} />
      <path d="M11 16l-3.5 3.5M13 16l3.5 3.5M9.5 14.5l-3 3M14.5 14.5l3 3M5 18.5l1 1M19 18.5l-1 1" {...P} />
    </>
  ),
  hp: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" {...P} />,
  tabStatus: <path d="M5 20V13M10 20V6M15 20V10M20 20V15" {...P} strokeWidth={2.4} strokeLinecap="butt" />,
  tabItems: (
    <>
      <path d="M3.5 10h17v10h-17Z" {...P} />
      <path d="M3.5 10 5.5 5h13l2 5M3.5 13.5h17M10.5 12h3v3h-3Z" {...P} />
    </>
  ),
  chevron: <path d="m9 5 7 7-7 7" {...P} strokeWidth={2.2} />,
  chevronLeft: <path d="m15 5-7 7 7 7" {...P} strokeWidth={2.2} />,
  drops: (
    <>
      <path d="M3.5 9 7.5 4h9l4 5L12 20.5Z" {...P} />
      <path d="M3.5 9h17M9 9l3 11.5L15 9M7.5 4 9 9M16.5 4 15 9" {...P} strokeWidth={1.1} />
    </>
  ),
  gains: <path d="M5 13 12 6l7 7M5 19l7-7 7 7" {...P} strokeWidth={2} />,
}

export type ResultIconName = keyof typeof paths

export function ResultIcon({ name, className }: { name: string; className?: string }) {
  const p = paths[name] ?? paths.item
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      {p}
    </svg>
  )
}

/** A estrela de quatro pontas com o halo (ornamento do letreiro). */
export function TitleStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden focusable="false">
      <defs>
        <radialGradient id="mmTitleStarGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE6A8" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#E9B865" stopOpacity="0.25" />
          <stop offset="1" stopColor="#E9B865" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="34" fill="url(#mmTitleStarGlow)" />
      <circle cx="60" cy="60" r="26" fill="none" stroke="#C9974B" strokeWidth="0.9" strokeOpacity="0.7" />
      <path d="M60 4 64.5 55.5 116 60 64.5 64.5 60 116 55.5 64.5 4 60 55.5 55.5Z" fill="#FFE2A2" />
      <path d="M60 30 62 58 90 60 62 62 60 90 58 62 30 60 58 58Z" fill="#FFF6DD" />
    </svg>
  )
}

/** Losango pequeno dos fios dourados. */
export function Diamond({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={className} aria-hidden focusable="false">
      <path d="M6 .8 11.2 6 6 11.2.8 6Z" fill="#0B0912" stroke="currentColor" strokeWidth="1.2" />
      <path d="M6 4 8 6 6 8 4 6Z" fill="currentColor" />
    </svg>
  )
}
