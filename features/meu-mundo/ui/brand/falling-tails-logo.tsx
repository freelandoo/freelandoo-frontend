// features/meu-mundo/ui/brand/falling-tails-logo.tsx — o logo do jogo (18/12/2026).
//
// "FALLING TAILS" grande (Cinzel Decorative 900: miolo dourado do Aurion, contorno e brilho roxos
// do Morkhan, noite atrás) e "Blood & Sun" em cursiva (Great Vibes) cruzando a base, como selo.
// Nome próprio: não se traduz. Fontes do Google (licença OFL) pelo next/font, só carregam onde o
// logo aparece. Tamanho: `size` é o teto em px do nome; `vw` o teto pela largura da tela.

import { Cinzel_Decorative, Great_Vibes } from "next/font/google"
import s from "./falling-tails-logo.module.css"

const display = Cinzel_Decorative({ subsets: ["latin"], weight: ["900"], display: "swap" })
const script = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap" })

export const FT_NAME = "Falling Tails"
export const FT_SUB = "Blood & Sun"

type Props = {
  /** teto do nome em px (padrão 64) */
  size?: number
  /** teto do nome pela largura da tela, em vw (padrão 10, cabe em 92% da tela) */
  vw?: number
  align?: "center" | "left"
  /** brilho que corre pelo dourado (some com movimento reduzido) */
  shimmer?: boolean
  className?: string
  /** é o título da página (h1); senão vira imagem com rótulo */
  heading?: boolean
}

export function FallingTailsLogo({ size = 64, vw = 10, align = "center", shimmer = true, className, heading = false }: Props) {
  const Tag = heading ? "h1" : "div"
  return (
    <Tag
      className={`${s.logo} ${className ?? ""}`}
      data-align={align}
      data-shimmer={shimmer ? "" : undefined}
      style={{ ["--ft-size" as string]: `min(${size}px, ${vw}vw)` }}
      aria-label={`${FT_NAME}: ${FT_SUB}`}
      role={heading ? undefined : "img"}
    >
      <span className={`${display.className} ${s.name}`} style={{ fontFamily: display.style.fontFamily }} data-text="FALLING TAILS" aria-hidden>
        FALLING TAILS
      </span>
      <span className={s.subRow} aria-hidden>
        <span className={s.rule} />
        <span className={`${script.className} ${s.sub}`} style={{ fontFamily: script.style.fontFamily }} data-text={FT_SUB}>
          {FT_SUB}
        </span>
        <span className={s.rule} data-r="" />
      </span>
    </Tag>
  )
}
