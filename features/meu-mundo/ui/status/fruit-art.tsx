// features/meu-mundo/ui/status/fruit-art.tsx — os 7 FRUTOS ANCESTRAIS em SVG próprio (status premium S5, 10/12/2026).
// Um desenho por Domínio (silhueta + cor do Domínio), em 3 estados: apagado (contorno cinza a 30%),
// disponível (contorno dourado pulsando devagar — tem na mochila e ainda não comeu) e consumido (cheio,
// brilho fixo). Sem emoji e sem imagem: só caminhos. A regra (bônus, uma vez por personagem) é do servidor.

import type { FruitDomain } from "../../types"

export type FruitState = "locked" | "ready" | "eaten"

/** Ordem do `need` (a mesma do servidor e do gráfico). */
export const FRUIT_DOMAINS: FruitDomain[] = ["floresta", "canion", "gelo", "fabrica", "vulcao", "orbital", "vermelha"]

/** Cor de cada Domínio (corpo do fruto consumido). */
export const FRUIT_COLOR: Record<FruitDomain, string> = {
  floresta: "#7C6CFF",
  canion: "#3FC7B6",
  gelo: "#7FD8FF",
  fabrica: "#D08A3C",
  vulcao: "#FF5A2A",
  orbital: "#B39DFF",
  vermelha: "#E0284A",
}

/** Nome do fruto (fallback pt; a chave é a do item no catálogo, `gear_fruto_<domínio>`). */
export const FRUIT_NAME: Record<FruitDomain, string> = {
  floresta: "Fruto do Luar Sombrio",
  canion: "Figo dos Ventos",
  gelo: "Baga da Geada Eterna",
  fabrica: "Pera de Engrenagem",
  vulcao: "Romã de Brasa",
  orbital: "Fruto Estelar",
  vermelha: "Maçã do Leão Rubro",
}

const GOLD = "#E8B65B"
const MUTED = "#9AA4B2"

/** Estrela de 5 pontas arredondada (a carambola do Fruto Estelar). */
function starPath(cx: number, cy: number, ro: number, ri: number) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? ri : ro
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return `M${pts.join(" L")}Z`
}

/** Corpo (preenchido) e detalhes (traço) de cada fruto, em 64×64. */
const SHAPES: Record<FruitDomain, { body: string[]; detail: string[]; leaf?: string[] }> = {
  // ameixa redonda com a lua crescente
  floresta: {
    body: ["M32 20a18 18 0 1 0 0.01 0Z"],
    detail: ["M39 29a9 9 0 1 0 0 15a7 7 0 1 1 0-15Z"],
    leaf: ["M32 20C32 15 34 12 37 10", "M33 17C38 11 46 12 48 15C43 19 37 20 33 17Z"],
  },
  // figo em gota com o vento riscado
  canion: {
    body: ["M32 12C35 12 36 18 39 22C47 28 50 36 47 44C44 53 38 56 32 56C26 56 20 53 17 44C14 36 17 28 25 22C28 18 29 12 32 12Z"],
    detail: ["M20 39C26 35 32 42 41 36", "M24 47C30 44 34 49 43 45"],
    leaf: ["M32 12L32 7"],
  },
  // três bagas com o floco de geada
  gelo: {
    body: ["M23 33a10 10 0 1 0 0.01 0Z", "M41 33a10 10 0 1 0 0.01 0Z", "M32 18a10 10 0 1 0 0.01 0Z"],
    detail: ["M32 22v12M27 25l10 6M37 25l-10 6"],
    leaf: ["M32 18C31 13 33 9 37 8"],
  },
  // pera com a folha de engrenagem
  fabrica: {
    body: ["M32 12C36 12 37 17 37 22C37 27 47 32 47 43C47 52 40 57 32 57C24 57 17 52 17 43C17 32 27 27 27 22C27 17 28 12 32 12Z"],
    detail: ["M32 38a6 6 0 1 0 0.01 0Z", "M32 36v-2M32 52v-2M26 44h-2M40 44h-2"],
    leaf: ["M32 12L33 7", "M41 7.5a4.5 4.5 0 1 0 0.01 0ZM41 5v2M41 15v2M36 12h2M44 12h2"],
  },
  // romã com a coroa e as brasas
  vulcao: {
    body: ["M32 19a19 19 0 1 0 0.01 0Z"],
    detail: ["M23 34l4 4M39 31l3-3M35 45l5 3M26 47l2-4M41 39l2 1"],
    leaf: ["M25 21L27 13L30 18L32 10L34 18L37 13L39 21Z"],
  },
  // carambola estrela com o anel da órbita
  orbital: {
    body: [starPath(32, 35, 22, 11)],
    detail: ["M9 41C9 36 55 26 55 31C55 36 9 46 9 41Z"],
    leaf: ["M32 13L33 8"],
  },
  // maçã com a juba de folhas
  vermelha: {
    body: ["M32 23C27 18 14 18 13 32C12 46 21 57 28 56C30 56 31 55 32 55C33 55 34 56 36 56C43 57 52 46 51 32C50 18 37 18 32 23Z"],
    detail: ["M22 33C23 28 26 26 29 26"],
    leaf: ["M32 22L33 12", "M32 21C30 14 25 11 20 12C22 17 27 20 32 21Z", "M32 21C34 14 39 11 44 12C42 17 37 20 32 21Z", "M32 20C30 16 30 12 32 9C34 12 34 16 32 20Z"],
  },
}

const KEYFRAMES = `@keyframes mmFruitPulse{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion: reduce){.mm-fruit-pulse{animation:none!important;opacity:.9!important}}`

/** Um fruto ancestral. `size` em px (o desenho é 64×64). */
export function FruitArt({ domain, state, size = 56 }: { domain: FruitDomain; state: FruitState; size?: number }) {
  const sh = SHAPES[domain]
  const c = FRUIT_COLOR[domain]
  const id = `mmf-${domain}-${state}`
  const eaten = state === "eaten"
  const ready = state === "ready"
  const stroke = eaten ? "rgba(0,0,0,.35)" : ready ? GOLD : MUTED
  const opacity = state === "locked" ? 0.3 : 1
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden
      style={{ opacity, overflow: "visible", filter: eaten ? `drop-shadow(0 0 6px ${c}aa)` : undefined }}
    >
      <style>{KEYFRAMES}</style>
      <defs>
        <radialGradient id={id} cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.55} />
          <stop offset="30%" stopColor={c} />
          <stop offset="100%" stopColor={c} stopOpacity={0.55} />
        </radialGradient>
      </defs>
      {ready && (
        <g className="mm-fruit-pulse" style={{ animation: "mmFruitPulse 2.6s ease-in-out infinite" }}>
          {sh.body.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={GOLD} strokeWidth={6} strokeOpacity={0.28} strokeLinejoin="round" />
          ))}
        </g>
      )}
      {sh.body.map((d, i) => (
        <path key={i} d={d} fill={eaten ? `url(#${id})` : ready ? "#151a21" : "none"} stroke={stroke} strokeWidth={eaten ? 1.2 : 2} strokeLinejoin="round" />
      ))}
      {sh.detail.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={eaten ? "rgba(255,255,255,.7)" : stroke}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={eaten ? 0.85 : 0.75}
        />
      ))}
      {(sh.leaf || []).map((d, i) => (
        <path
          key={i}
          d={d}
          fill={eaten && d.trim().endsWith("Z") ? (domain === "fabrica" ? "#8a5a24" : "#3f8f4e") : "none"}
          stroke={eaten ? (domain === "fabrica" ? "#5e3d17" : "#2c6b39") : stroke}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
