"use client"

// Selo da CLASSE DE RARIDADE (E · D · C · B · A · S · SS · SSR · Lendária · Divina), decisão do Alex
// em 2026-11-17. Peça única do card do item, da loja, dos equipamentos e da mochila.
import { RANK, type Rank } from "./aether-tokens"
import { teko } from "../status/evo-skin"

type Tr = (key: string, fallback: string) => string

/** Selo da classe de raridade (E…SSR, Lendária, Divina), peça única de card, loja e equipamentos. */
export function RankSeal({ rank, t, size = "md" }: { rank: Rank; t: Tr; size?: "sm" | "md" }) {
  const r = RANK[rank]
  const label = t(r.labelKey, r.label)
  const word = rank === "legendary" || rank === "divine"
  return (
    <span
      className={teko.className + " shrink-0 font-semibold uppercase leading-none " + (size === "sm" ? "px-1 py-0.5 text-[13px]" : "px-1.5 py-1 " + (word ? "text-[15px]" : "text-[20px]"))}
      style={{ color: r.color, boxShadow: "inset 0 0 0 1px " + r.color, textShadow: rank === "E" ? undefined : "0 0 6px " + r.glow + "88", minWidth: size === "sm" ? 18 : 28, textAlign: "center" }}
      title={t("rankClassOf", "Classe {r}").replace("{r}", label)}
      aria-label={t("rankClassOf", "Classe {r}").replace("{r}", label)}
    >
      {label}
    </span>
  )
}


// ═══ CLASSE DO PERSONAGEM (10/12/2026) ═══
// A mesma escala no indivíduo (characters/rules.ts CHAR_RANKS). A última, no personagem, chama "Mítica"
// (chave `divine`, a mesma cor). Zero arte nova: a etiqueta é o RankSeal e o lacre de cera é SVG.

/** Nome da classe do PERSONAGEM (a última é "Mítica"). */
export function charRankLabel(rank: Rank, t: Tr): string {
  return rank === "divine" ? t("charRankDivine", "Mítica") : t(RANK[rank].labelKey, RANK[rank].label)
}

/** Etiqueta da classe do personagem (cabeçalho, cápsula, mercado, lista). */
export function CharRankTag({ rank, t, size = "md" }: { rank: Rank; t: Tr; size?: "sm" | "md" }) {
  const r = RANK[rank]
  const label = charRankLabel(rank, t)
  const word = rank === "legendary" || rank === "divine"
  const title = t("charRankOf", "Classe {r}").replace("{r}", label)
  return (
    <span
      className={teko.className + " inline-block shrink-0 font-semibold uppercase leading-none " + (size === "sm" ? "px-1 py-0.5 text-[13px]" : "px-1.5 py-1 " + (word ? "text-[15px]" : "text-[20px]"))}
      style={{ color: r.color, background: "rgba(8,10,14,0.72)", boxShadow: "inset 0 0 0 1px " + r.color, textShadow: rank === "E" ? undefined : "0 0 6px " + r.glow + "88", minWidth: size === "sm" ? 18 : 28, textAlign: "center" }}
      title={title}
      aria-label={title}
    >
      {label}
    </span>
  )
}

/** Mistura a cor com preto (0 = igual, 1 = preto): a cera é a cor da classe escurecida. */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.round(v * (1 - k)).toString(16).padStart(2, "0")
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`
}

/** Borda irregular da cera (onda fixa, sem sorteio: o mesmo desenho sempre). */
const WAX_EDGE = (() => {
  const pts: string[] = []
  const N = 28
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2
    const r = 46 + 2.6 * Math.sin(i * 2.7) + 1.6 * Math.cos(i * 5.3)
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`)
  }
  return "M" + pts.join("L") + "Z"
})()

/**
 * Lacre de cera da classe (certidão, revelação no Laboratório): disco de cera com borda irregular, anel
 * carimbado e a letra da classe. Lendária e Mítica levam a coroa e um brilho fixo (sem neon, sem animação).
 */
export function WaxSeal({ rank, t, size = 88, className }: { rank: Rank; t: Tr; size?: number; className?: string }) {
  const r = RANK[rank]
  const label = charRankLabel(rank, t)
  const crown = rank === "legendary" || rank === "divine"
  const base = rank === "divine" ? "#7FA9C9" : rank === "E" ? "#8A847A" : r.color
  const id = `wax-${rank}`
  const letter = crown ? "" : RANK[rank].label
  const fs = letter.length >= 3 ? 26 : letter.length === 2 ? 32 : 42
  const title = t("charRankOf", "Classe {r}").replace("{r}", label)
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={title}>
      <title>{title}</title>
      <defs>
        <radialGradient id={`${id}-g`} cx="38%" cy="34%" r="70%">
          <stop offset="0%" stopColor={shade(base, 0.05)} />
          <stop offset="55%" stopColor={shade(base, 0.32)} />
          <stop offset="100%" stopColor={shade(base, 0.58)} />
        </radialGradient>
      </defs>
      {/* sombra dura no papel */}
      <path d={WAX_EDGE} transform="translate(2.5 3)" fill="rgba(0,0,0,0.35)" />
      <path d={WAX_EDGE} fill={`url(#${id}-g)`} />
      {/* anel carimbado */}
      <circle cx="50" cy="50" r="33" fill="none" stroke={shade(base, 0.62)} strokeWidth="3" />
      <circle cx="50" cy="50" r="30.5" fill="none" stroke={shade(base, -0.0)} strokeOpacity="0.35" strokeWidth="1" />
      {crown ? (
        <g>
          <path d="M31 60 L33 40 L42 50 L50 34 L58 50 L67 40 L69 60 Z" fill={shade(base, 0.6)} stroke={shade(base, 0.72)} strokeWidth="1.5" strokeLinejoin="miter" />
          <rect x="31" y="61" width="38" height="5" fill={shade(base, 0.6)} />
          {rank === "divine" && <path d="M50 18 L52.4 23.6 L58 26 L52.4 28.4 L50 34 L47.6 28.4 L42 26 L47.6 23.6 Z" fill={shade(base, 0.6)} />}
        </g>
      ) : (
        <text x="50" y="50" dy="0.36em" textAnchor="middle" className={teko.className} style={{ fontFamily: teko.style.fontFamily, fontWeight: 600, fontSize: fs }} fill={shade(base, 0.66)}>
          {letter}
        </text>
      )}
      {/* brilho fixo da cera (Lendária e Mítica mais forte) */}
      <path d="M24 34 Q34 18 52 16" fill="none" stroke="#FFFFFF" strokeOpacity={crown ? 0.55 : 0.28} strokeWidth={crown ? 4 : 3} strokeLinecap="round" />
    </svg>
  )
}

/** A etiqueta a partir do que o servidor mandou (string desconhecida ou servidor antigo = nada). */
export function CharRankTagOf({ rank, t, size = "md" }: { rank: unknown; t: Tr; size?: "sm" | "md" }) {
  return typeof rank === "string" && rank in RANK ? <CharRankTag rank={rank as Rank} t={t} size={size} /> : null
}
