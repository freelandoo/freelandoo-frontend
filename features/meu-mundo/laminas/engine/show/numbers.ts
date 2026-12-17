// features/meu-mundo/laminas/engine/show/numbers.ts — número de dano na COR do golpe (Show na luta, S1, 16/12).
//
// Pedido do Alex: o número tem a mesma cor do golpe (ajuda a entender quem bateu com o quê) e
// "nasce grande no impacto, vai ficando pequeno, chega no adversário e some". Crítico maior.
// A cor vem da rampa de quem bate (`Pal` da assinatura: escuro, corpo, quente, borda, topo).
// Texto em DOM por cima do canvas (a camada `layer` do laminas-game), animado pelo WAAPI:
// nada de Babylon, nada criado na cena.

import type { Pal } from "../strike-layers"

export type NumberKind = "basic" | "crit" | "skill" | "ult" | "taken"

export interface ShowNumber {
  /** Ponto do impacto na tela (px, dentro da camada). */
  x: number
  y: number
  text: string
  /** Rampa de quem bateu. */
  pal: Pal
  kind: NumberKind
  /** Tamanho de base da escada da luta (16·24·40). */
  size: number
  /** Largura da tela (px): no celular o número nasce menor. */
  width: number
  font?: string
}

const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const A = p(a)
  const B = p(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`
}

/** Cor do número e do brilho dele, pela rampa de quem bateu. */
export function numberColors(pal: Pal, kind: NumberKind): { fill: string; glow: string; stroke: string } {
  // básico: a borda clareada (lê em areia clara e no Domínio escuro); crítico/habilidade: a borda cheia;
  // Poder: o topo (quase branco tingido) com brilho quente
  const fill = kind === "basic" ? mix(pal[3], "#ffffff", 0.3) : kind === "ult" ? mix(pal[4], pal[3], 0.35) : kind === "taken" ? mix(pal[2], pal[3], 0.4) : pal[3]
  return { fill, glow: pal[2], stroke: mix(pal[0], "#000000", 0.55) }
}

/** Escala de nascimento (o "grande no impacto") por tipo. */
const BORN: Record<NumberKind, number> = { basic: 2.1, crit: 2.9, skill: 2.5, ult: 3.2, taken: 2 }
const LIFE: Record<NumberKind, number> = { basic: 900, crit: 1200, skill: 1050, ult: 1350, taken: 950 }

export function showNumber(layer: HTMLElement, n: ShowNumber): void {
  const { fill, glow, stroke } = numberColors(n.pal, n.kind)
  // no celular (390 px) o número cheio não cabe: encolhe a escala inteira, mantém a proporção
  const vk = Math.max(0.7, Math.min(1, n.width / 1000))
  const size = Math.round(n.size * vk)
  const born = BORN[n.kind]
  const strong = n.kind === "crit" || n.kind === "ult" || n.kind === "skill"
  const el = document.createElement("span")
  el.textContent = n.text
  const glowCss = strong ? `,0 0 ${Math.round(size * 0.35)}px ${glow},0 0 ${Math.round(size * 0.8)}px ${glow}` : `,0 0 ${Math.round(size * 0.3)}px ${glow}`
  el.style.cssText = `position:absolute;left:${n.x}px;top:${n.y}px;font:italic 900 ${size}px/1 ${n.font ? `${n.font},` : ""}"Arial Black",system-ui,sans-serif;letter-spacing:-0.02em;color:${fill};-webkit-text-stroke:${Math.max(2, Math.round(size * 0.1))}px ${stroke};paint-order:stroke fill;text-shadow:0 2px 0 rgba(0,0,0,.45)${glowCss};transform:translate(-50%,-50%);will-change:transform,opacity;white-space:nowrap`
  layer.appendChild(el)
  // nasce deslocado para fora do alvo (lado sorteado, acima), grande; encolhe voltando para o alvo e some nele
  const side = Math.random() < 0.5 ? -1 : 1
  const dx = side * (24 + Math.random() * 36) * vk * (strong ? 1.3 : 1)
  const dy = -(30 + Math.random() * 24) * vk * (strong ? 1.3 : 1)
  const at = (x: number, y: number, s: number) => `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) scale(${s.toFixed(2)})`
  const anim = el.animate(
    [
      { transform: at(dx * 0.4, dy * 0.4, born * 0.55), opacity: 0 },
      { transform: at(dx, dy, born), opacity: 1, offset: 0.07 },
      { transform: at(dx * 0.9, dy * 0.9, born * 0.9), opacity: 1, offset: 0.28 },
      { transform: at(dx * 0.45, dy * 0.6, 1), opacity: 1, offset: 0.62 },
      { transform: at(0, -6 * vk, 0.32), opacity: 0 },
    ],
    { duration: LIFE[n.kind], easing: "cubic-bezier(.2,.7,.3,1)" },
  )
  anim.onfinish = () => el.remove()
  anim.oncancel = () => el.remove()
}
