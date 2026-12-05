// features/meu-mundo/laminas/abilities/family-marks.ts — o desenho do elemento de cada personagem
// nos três golpes comuns (fatia F, 05/12).
//
// Corte, Investida e Escudo já mudam pelo estilo da arma (families.ts). Aqui entra o que é da
// PESSOA (a assinatura): o grão que solta (folha, cristal, brasa, gota, engrenagem…) e o desenho
// da cúpula (folhagem, floco de neve, escamas de fogo, raios, engrenagens, brasões…).
// Só desenho em canvas, branco sobre transparente: a cor vem da paleta de quem joga.

import type { FxFamily } from "./signatures"

type G = CanvasRenderingContext2D

const star = (g: G, cx: number, cy: number, r1: number, r2: number, n: number, rot = 0) => {
  g.beginPath()
  for (let i = 0; i <= n * 2; i++) {
    const a = rot + (i / (n * 2)) * Math.PI * 2
    const r = i % 2 ? r2 : r1
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  g.closePath()
}

/**
 * Grão do elemento (sprite de partícula, `s`×`s`). Devolve false quando a família não tem um
 * grão próprio (fica o do estilo da arma).
 */
export function drawFamilyMark(g: G, s: number, family: FxFamily): boolean {
  const c = s / 2
  g.fillStyle = "rgba(255,255,255,1)"
  g.strokeStyle = "rgba(255,255,255,1)"
  g.lineCap = "round"
  g.lineJoin = "round"
  switch (family) {
    case "verdant": {
      // folha com nervura
      g.beginPath()
      g.moveTo(c, s * 0.06)
      g.quadraticCurveTo(s * 0.92, c, c, s * 0.94)
      g.quadraticCurveTo(s * 0.08, c, c, s * 0.06)
      g.fill()
      g.globalCompositeOperation = "destination-out"
      g.lineWidth = s * 0.05
      g.beginPath()
      g.moveTo(c, s * 0.16)
      g.lineTo(c, s * 0.86)
      g.stroke()
      g.globalCompositeOperation = "source-over"
      return true
    }
    case "frost":
      // cristal: losango comprido com brilho
      g.beginPath()
      g.moveTo(c, s * 0.02)
      g.lineTo(s * 0.68, c)
      g.lineTo(c, s * 0.98)
      g.lineTo(s * 0.32, c)
      g.closePath()
      g.fill()
      return true
    case "ember":
      // gota de chama (ponta para cima)
      g.beginPath()
      g.moveTo(c, s * 0.04)
      g.bezierCurveTo(s * 0.86, s * 0.5, s * 0.8, s * 0.94, c, s * 0.94)
      g.bezierCurveTo(s * 0.2, s * 0.94, s * 0.14, s * 0.5, c, s * 0.04)
      g.fill()
      return true
    case "blood":
      // gota redonda
      g.beginPath()
      g.moveTo(c, s * 0.08)
      g.quadraticCurveTo(s * 0.86, s * 0.6, c, s * 0.9)
      g.quadraticCurveTo(s * 0.14, s * 0.6, c, s * 0.08)
      g.fill()
      return true
    case "gear":
      star(g, c, c, s * 0.46, s * 0.34, 8)
      g.fill()
      g.globalCompositeOperation = "destination-out"
      g.beginPath()
      g.arc(c, c, s * 0.14, 0, Math.PI * 2)
      g.fill()
      g.globalCompositeOperation = "source-over"
      return true
    case "war":
      // divisa (chevron) de estandarte
      g.lineWidth = s * 0.16
      g.beginPath()
      g.moveTo(s * 0.14, s * 0.3)
      g.lineTo(c, s * 0.7)
      g.lineTo(s * 0.86, s * 0.3)
      g.stroke()
      return true
    case "prism":
      // estilhaço de vitral (triângulo)
      g.beginPath()
      g.moveTo(s * 0.18, s * 0.12)
      g.lineTo(s * 0.9, s * 0.42)
      g.lineTo(s * 0.34, s * 0.9)
      g.closePath()
      g.fill()
      return true
    case "solar":
      star(g, c, c, s * 0.48, s * 0.12, 4, Math.PI / 4)
      g.fill()
      return true
    case "shadow":
      // lua crescente
      g.beginPath()
      g.arc(c, c, s * 0.42, 0, Math.PI * 2)
      g.fill()
      g.globalCompositeOperation = "destination-out"
      g.beginPath()
      g.arc(c + s * 0.2, c - s * 0.1, s * 0.36, 0, Math.PI * 2)
      g.fill()
      g.globalCompositeOperation = "source-over"
      return true
    case "tide":
      // bolha: aro com brilho
      g.lineWidth = s * 0.08
      g.beginPath()
      g.arc(c, c, s * 0.38, 0, Math.PI * 2)
      g.stroke()
      g.beginPath()
      g.arc(c - s * 0.13, c - s * 0.13, s * 0.08, 0, Math.PI * 2)
      g.fill()
      return true
    case "storm":
      // raio de três dobras
      g.beginPath()
      g.moveTo(s * 0.6, s * 0.02)
      g.lineTo(s * 0.28, s * 0.54)
      g.lineTo(s * 0.5, s * 0.54)
      g.lineTo(s * 0.36, s * 0.98)
      g.lineTo(s * 0.76, s * 0.4)
      g.lineTo(s * 0.54, s * 0.4)
      g.closePath()
      g.fill()
      return true
    default:
      return false
  }
}

/**
 * Desenho da cúpula do Escudo pela família (256×256, traço branco já configurado).
 * Devolve false quando a família não tem desenho próprio (fica o do estilo da arma).
 */
export function familyShieldPattern(g: G, family: FxFamily): boolean {
  const S = 256
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.strokeStyle = "rgba(255,255,255,0.85)"
  g.lineCap = "round"
  g.lineJoin = "round"
  const line = (pts: [number, number][]) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  switch (family) {
    case "verdant":
      // ramos que sobem com folhas dos dois lados
      g.lineWidth = 3
      for (let x = 16; x < S; x += 48) {
        line([[x, S], [x + 10, S * 0.66], [x - 6, S * 0.33], [x + 4, 0]])
        for (let y = 20; y < S; y += 30) {
          const side = (y / 30) % 2 ? 1 : -1
          g.beginPath()
          g.ellipse(x + side * 12, y, 11, 5, side * 0.6, 0, Math.PI * 2)
          g.stroke()
        }
      }
      return true
    case "frost":
      // flocos de neve de seis braços
      g.lineWidth = 2.5
      for (let y = 32; y < S; y += 64)
        for (let x = (y / 64) % 2 ? 0 : 32; x < S + 32; x += 64)
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2
            const ex = x + Math.cos(a) * 26
            const ey = y + Math.sin(a) * 26
            line([[x, y], [ex, ey]])
            const mx = x + Math.cos(a) * 16
            const my = y + Math.sin(a) * 16
            line([[mx + Math.cos(a + 0.9) * 8, my + Math.sin(a + 0.9) * 8], [mx, my], [mx + Math.cos(a - 0.9) * 8, my + Math.sin(a - 0.9) * 8]])
          }
      return true
    case "ember":
      // escamas de fogo (arcos sobrepostos, como lava esfriando)
      g.lineWidth = 3
      for (let y = 0; y < S + 32; y += 28)
        for (let x = (y / 28) % 2 ? -16 : 0; x < S + 32; x += 32) {
          g.beginPath()
          g.arc(x, y, 16, Math.PI * 0.05, Math.PI * 0.95)
          g.stroke()
        }
      return true
    case "blood":
      // veias que se ramificam
      g.lineWidth = 2.5
      for (let n = 0; n < 7; n++) {
        let x = rnd() * S
        let y = 0
        const pts: [number, number][] = [[x, y]]
        while (y < S) {
          y += 18 + rnd() * 18
          x += (rnd() - 0.5) * 40
          pts.push([x, y])
          if (rnd() < 0.35) line([[x, y], [x + (rnd() - 0.5) * 50, y + 30]])
        }
        line(pts)
      }
      return true
    case "gear":
      // engrenagens encaixadas
      g.lineWidth = 3
      for (let y = 40; y < S + 40; y += 80)
        for (let x = (y / 80) % 2 ? 0 : 40; x < S + 40; x += 80) {
          star(g, x, y, 30, 23, 10)
          g.stroke()
          g.beginPath()
          g.arc(x, y, 9, 0, Math.PI * 2)
          g.stroke()
        }
      return true
    case "war":
      // brasões: escudo heráldico com divisa
      g.lineWidth = 3
      for (let y = 8; y < S; y += 64)
        for (let x = (y / 64) % 2 ? 0 : 32; x < S + 32; x += 64) {
          line([[x - 20, y], [x + 20, y], [x + 20, y + 26], [x, y + 46], [x - 20, y + 26], [x - 20, y]])
          line([[x - 12, y + 14], [x, y + 26], [x + 12, y + 14]])
        }
      return true
    case "prism":
      // vitral: losangos grandes
      g.lineWidth = 2.5
      for (let i = -S; i <= S * 2; i += 42) {
        line([[i, 0], [i + S, S]])
        line([[i, S], [i + S, 0]])
      }
      return true
    case "solar":
      // raios saindo de sóis pequenos
      g.lineWidth = 2.5
      for (let y = 32; y < S; y += 64)
        for (let x = (y / 64) % 2 ? 0 : 32; x < S + 32; x += 64) {
          g.beginPath()
          g.arc(x, y, 9, 0, Math.PI * 2)
          g.stroke()
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2
            const r2 = k % 2 ? 20 : 28
            line([[x + Math.cos(a) * 13, y + Math.sin(a) * 13], [x + Math.cos(a) * r2, y + Math.sin(a) * r2]])
          }
        }
      return true
    case "shadow":
      // luas crescentes em fila
      g.lineWidth = 3
      for (let y = 24; y < S; y += 48)
        for (let x = (y / 48) % 2 ? 0 : 24; x < S + 24; x += 48) {
          g.beginPath()
          g.arc(x, y, 15, Math.PI * 0.6, Math.PI * 1.9)
          g.stroke()
        }
      return true
    case "tide":
      // ondas em camadas
      g.lineWidth = 3
      for (let y = 16; y < S; y += 32) {
        g.beginPath()
        for (let x = 0; x <= S; x += 4) g.lineTo(x, y + Math.sin((x / S) * Math.PI * 6 + y) * 7)
        g.stroke()
      }
      return true
    case "storm":
      // raios em zigue-zague descendo
      g.lineWidth = 2.5
      for (let n = 0; n < 8; n++) {
        let x = rnd() * S
        let y = 0
        const pts: [number, number][] = [[x, y]]
        while (y < S) {
          y += 20 + rnd() * 16
          x += (rnd() < 0.5 ? -1 : 1) * (10 + rnd() * 14)
          pts.push([x, y])
        }
        line(pts)
      }
      return true
    default:
      return false
  }
}
