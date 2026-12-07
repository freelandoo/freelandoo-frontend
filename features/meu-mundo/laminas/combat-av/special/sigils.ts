// features/meu-mundo/laminas/combat-av/special/sigils.ts — os SELOS no chão do Máximo, um por personagem (08/12/2026).
//
// Desenho em canvas, branco no preto (o shader usa o canal r como máscara; modo radial: abre do centro).
// Todo selo tem os dois anéis de borda; o miolo é o desenho de quem lança. "Frente" = −y do canvas.

export type SigilId =
  | "pentagram"
  | "hexagram"
  | "octagram"
  | "hexgrid"
  | "cracks"
  | "spiral"
  | "sun"
  | "cross"
  | "eye"
  | "horns"
  | "claws"
  | "moon"
  | "drops"
  | "tails"
  | "flame"
  | "wave"
  | "snow"
  | "gear"
  | "feathers"
  | "piston"
  | "swords"
  | "wheel"
  | "roots"
  | "owl"
  | "burrow"
  | "antlers"
  | "bark"
  | "quake"
  | "watch"
  | "dunes"
  | "wingspan"
  | "rams"
  | "canyon"
  | "flake"
  | "bubbles"
  | "fins"
  | "tusks"
  | "maelstrom"
  | "rivets"
  | "circuit"
  | "plate"
  | "quills"
  | "valves"
  | "tailspin"
  | "smoke"
  | "hooks"
  | "scales"
  | "bands"
  | "orbits"
  | "rose"
  | "dotspiral"
  | "mane"
  | "compass"
  | "heater"
  | "jaws"
  | "crescents"
  | "triangles"
  | "squares"

type G = CanvasRenderingContext2D
const TAU = Math.PI * 2
/** Pseudo-aleatório fixo (o selo é sempre igual). */
const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453
  return x - Math.floor(x)
}

function star(g: G, c: number, R: number, n: number, step: number, w: number) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n
    return [c + Math.cos(a) * R, c + Math.sin(a) * R] as const
  })
  g.lineWidth = w
  // n e step com divisor comum (hexagrama) = mais de um polígono
  const seen = new Set<number>()
  for (let s = 0; s < n; s++) {
    if (seen.has(s)) continue
    g.beginPath()
    let i = s
    let first = true
    do {
      seen.add(i)
      const [x, y] = pts[i]
      if (first) g.moveTo(x, y)
      else g.lineTo(x, y)
      first = false
      i = (i + step) % n
    } while (i !== s)
    g.closePath()
    g.stroke()
  }
  return pts
}

function dot(g: G, x: number, y: number, r: number) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
}

function ring(g: G, c: number, r: number, w: number) {
  g.lineWidth = w
  g.beginPath()
  g.arc(c, c, r, 0, TAU)
  g.stroke()
}

/** Raios radiais de r0 a r1. */
function spokes(g: G, c: number, n: number, r0: number, r1: number, w: number, off = 0) {
  g.lineWidth = w
  for (let i = 0; i < n; i++) {
    const a = off + (i * TAU) / n
    g.beginPath()
    g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0)
    g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1)
    g.stroke()
  }
}

/** Losango apontando para fora (lâmina, pena, chama). */
function petal(g: G, c: number, a: number, r0: number, r1: number, half: number, round = false) {
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const P = (r: number, s: number) => [c + ca * r - sa * s, c + sa * r + ca * s] as const
  g.beginPath()
  const [x0, y0] = P(r0, 0)
  g.moveTo(x0, y0)
  const m = r0 + (r1 - r0) * (round ? 0.45 : 0.3)
  const [xa, ya] = P(m, half)
  const [xb, yb] = P(m, -half)
  const [x1, y1] = P(r1, 0)
  if (round) {
    g.quadraticCurveTo(xa, ya, x1, y1)
    g.quadraticCurveTo(xb, yb, x0, y0)
  } else {
    g.lineTo(xa, ya)
    g.lineTo(x1, y1)
    g.lineTo(xb, yb)
    g.closePath()
  }
  g.fill()
}

/** Linha quebrada de r0 a r1 (rachadura, raiz) com ramos. */
function crack(g: G, c: number, a: number, r0: number, r1: number, w: number, seed: number, branch: boolean) {
  let x = c + Math.cos(a) * r0
  let y = c + Math.sin(a) * r0
  const steps = 6
  g.lineWidth = w
  g.beginPath()
  g.moveTo(x, y)
  for (let i = 1; i <= steps; i++) {
    const r = r0 + ((r1 - r0) * i) / steps
    const aa = a + (rnd(seed * 31 + i) - 0.5) * 0.35
    const nx = c + Math.cos(aa) * r
    const ny = c + Math.sin(aa) * r
    g.lineTo(nx, ny)
    if (branch && i === 3) {
      const ba = aa + (rnd(seed + 7) < 0.5 ? -0.5 : 0.5)
      g.moveTo(nx, ny)
      g.lineTo(nx + Math.cos(ba) * (r1 - r0) * 0.3, ny + Math.sin(ba) * (r1 - r0) * 0.3)
      g.moveTo(nx, ny)
    }
    x = nx
    y = ny
  }
  g.stroke()
}

export function drawSigil(g: G, px: number, id: SigilId) {
  const c = px / 2
  const R = c * 0.86
  const w = px * 0.02
  ring(g, c, R, px * 0.03)
  ring(g, c, R * 0.92, px * 0.012)
  switch (id) {
    case "pentagram": {
      const pts = star(g, c, R * 0.93, 5, 2, px * 0.024)
      ring(g, c, R * 0.36, px * 0.014)
      for (const [x, y] of pts) dot(g, x, y, px * 0.026)
      break
    }
    case "hexagram": {
      const pts = star(g, c, R * 0.9, 6, 2, w)
      ring(g, c, R * 0.45, px * 0.012)
      star(g, c, R * 0.45, 6, 1, px * 0.01)
      for (const [x, y] of pts) dot(g, x, y, px * 0.02)
      break
    }
    case "octagram": {
      star(g, c, R * 0.9, 8, 3, w)
      ring(g, c, R * 0.3, px * 0.016)
      spokes(g, c, 8, R * 0.3, R * 0.5, px * 0.012, Math.PI / 8)
      break
    }
    case "hexgrid": {
      // colunas de basalto vistas de cima
      const s = R * 0.16
      g.lineWidth = px * 0.011
      for (let q = -5; q <= 5; q++)
        for (let r = -5; r <= 5; r++) {
          const x = c + s * 1.5 * q
          const y = c + s * Math.sqrt(3) * (r + q / 2)
          if (Math.hypot(x - c, y - c) > R * 0.82) continue
          g.beginPath()
          for (let i = 0; i <= 6; i++) {
            const a = (i * TAU) / 6
            const hx = x + Math.cos(a) * s * 0.92
            const hy = y + Math.sin(a) * s * 0.92
            if (i) g.lineTo(hx, hy)
            else g.moveTo(hx, hy)
          }
          g.stroke()
        }
      break
    }
    case "cracks":
      for (let i = 0; i < 9; i++) crack(g, c, (i * TAU) / 9 + rnd(i) * 0.3, R * 0.12, R * 0.9, px * (0.016 - i * 0.0006), i, true)
      ring(g, c, R * 0.12, px * 0.02)
      break
    case "spiral": {
      g.lineWidth = w
      for (let arm = 0; arm < 3; arm++) {
        g.beginPath()
        for (let i = 0; i <= 60; i++) {
          const u = i / 60
          const a = arm * (TAU / 3) + u * Math.PI * 2.2
          const r = R * (0.08 + u * 0.82)
          const x = c + Math.cos(a) * r
          const y = c + Math.sin(a) * r
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      // raio em zigue-zague para a frente
      g.lineWidth = px * 0.018
      g.beginPath()
      g.moveTo(c, c)
      g.lineTo(c + R * 0.12, c - R * 0.3)
      g.lineTo(c - R * 0.08, c - R * 0.45)
      g.lineTo(c + R * 0.05, c - R * 0.82)
      g.stroke()
      break
    }
    case "sun":
      ring(g, c, R * 0.3, px * 0.022)
      dot(g, c, c, R * 0.14)
      for (let i = 0; i < 16; i++) petal(g, c, (i * TAU) / 16, R * 0.36, i % 2 ? R * 0.7 : R * 0.88, R * 0.05)
      break
    case "cross": {
      g.lineWidth = px * 0.04
      g.beginPath()
      g.moveTo(c - R * 0.62, c - R * 0.62)
      g.lineTo(c + R * 0.62, c + R * 0.62)
      g.moveTo(c + R * 0.62, c - R * 0.62)
      g.lineTo(c - R * 0.62, c + R * 0.62)
      g.stroke()
      ring(g, c, R * 0.55, px * 0.012)
      // escudo de 4 pontas no meio
      for (let i = 0; i < 4; i++) petal(g, c, (i * TAU) / 4 - Math.PI / 2, 0, R * 0.32, R * 0.12)
      break
    }
    case "eye": {
      g.lineWidth = px * 0.022
      g.beginPath()
      g.moveTo(c - R * 0.75, c)
      g.quadraticCurveTo(c, c - R * 0.7, c + R * 0.75, c)
      g.quadraticCurveTo(c, c + R * 0.7, c - R * 0.75, c)
      g.stroke()
      ring(g, c, R * 0.24, px * 0.02)
      g.beginPath()
      g.ellipse(c, c, R * 0.06, R * 0.2, 0, 0, TAU)
      g.fill()
      spokes(g, c, 12, R * 0.62, R * 0.8, px * 0.01)
      break
    }
    case "horns": {
      g.lineWidth = px * 0.03
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(c + s * R * 0.15, c + R * 0.2)
        g.bezierCurveTo(c + s * R * 0.75, c + R * 0.1, c + s * R * 0.8, c - R * 0.45, c + s * R * 0.35, c - R * 0.78)
        g.stroke()
      }
      ring(g, c, R * 0.2, px * 0.02)
      spokes(g, c, 24, R * 0.82, R * 0.9, px * 0.008)
      break
    }
    case "claws":
      for (let i = -1; i <= 1; i++) {
        const a = -Math.PI / 2 + 0.55 + i * 0.32
        g.lineWidth = px * 0.03
        g.beginPath()
        g.arc(c - R * 0.5, c + R * 0.5, R * (0.85 + i * 0.12), a - 0.75, a + 0.2)
        g.stroke()
      }
      for (let i = 0; i < 3; i++) petal(g, c, Math.PI / 2 + (i - 1) * 0.5, R * 0.5, R * 0.85, R * 0.05)
      break
    case "moon":
      g.beginPath()
      g.arc(c, c, R * 0.42, 0, TAU)
      g.fill()
      g.globalCompositeOperation = "destination-out"
      g.beginPath()
      g.arc(c + R * 0.17, c - R * 0.08, R * 0.36, 0, TAU)
      g.fill()
      g.globalCompositeOperation = "source-over"
      for (let i = 0; i < 9; i++) {
        const a = rnd(i + 3) * TAU
        const r = R * (0.55 + rnd(i + 11) * 0.3)
        dot(g, c + Math.cos(a) * r, c + Math.sin(a) * r, px * (0.008 + rnd(i) * 0.01))
      }
      break
    case "drops":
      for (let i = 0; i < 8; i++) petal(g, c, (i * TAU) / 8 + Math.PI / 8, R * 0.25, R * 0.62, R * 0.1, true)
      ring(g, c, R * 0.72, px * 0.012)
      for (let i = 0; i < 8; i++) dot(g, c + Math.cos((i * TAU) / 8) * R * 0.8, c + Math.sin((i * TAU) / 8) * R * 0.8, px * 0.016)
      break
    case "tails": {
      g.lineWidth = px * 0.022
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9
        g.beginPath()
        g.moveTo(c + Math.cos(a) * R * 0.12, c + Math.sin(a) * R * 0.12)
        g.quadraticCurveTo(c + Math.cos(a + 0.7) * R * 0.55, c + Math.sin(a + 0.7) * R * 0.55, c + Math.cos(a + 0.25) * R * 0.86, c + Math.sin(a + 0.25) * R * 0.86)
        g.stroke()
      }
      dot(g, c, c, R * 0.1)
      break
    }
    case "flame":
      for (let i = 0; i < 7; i++) petal(g, c, (i * TAU) / 7 - Math.PI / 2, R * 0.15, R * 0.86, R * 0.16, true)
      g.globalCompositeOperation = "destination-out"
      for (let i = 0; i < 7; i++) petal(g, c, (i * TAU) / 7 - Math.PI / 2, R * 0.3, R * 0.68, R * 0.07, true)
      g.globalCompositeOperation = "source-over"
      break
    case "wave":
      g.lineWidth = px * 0.016
      for (let k = 1; k <= 4; k++) {
        g.beginPath()
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * TAU
          const r = R * (0.18 * k) * (1 + 0.07 * Math.sin(a * (5 + k)))
          const x = c + Math.cos(a) * r
          const y = c + Math.sin(a) * r
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      break
    case "snow":
      spokes(g, c, 6, 0, R * 0.85, px * 0.022)
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6
        for (const d of [0.4, 0.62]) {
          const x = c + Math.cos(a) * R * d
          const y = c + Math.sin(a) * R * d
          g.lineWidth = px * 0.014
          g.beginPath()
          for (const s of [-1, 1]) {
            g.moveTo(x, y)
            g.lineTo(x + Math.cos(a + s * 0.8) * R * 0.17, y + Math.sin(a + s * 0.8) * R * 0.17)
          }
          g.stroke()
        }
      }
      star(g, c, R * 0.22, 6, 1, px * 0.012)
      break
    case "gear": {
      ring(g, c, R * 0.6, px * 0.03)
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14
        g.save()
        g.translate(c + Math.cos(a) * R * 0.68, c + Math.sin(a) * R * 0.68)
        g.rotate(a)
        g.fillRect(-R * 0.08, -R * 0.06, R * 0.16, R * 0.12)
        g.restore()
      }
      star(g, c, R * 0.3, 6, 1, px * 0.016)
      spokes(g, c, 6, R * 0.3, R * 0.6, px * 0.014)
      break
    }
    case "feathers":
      for (let i = 0; i < 12; i++) {
        petal(g, c, (i * TAU) / 12, R * 0.2, R * 0.86, R * 0.07)
      }
      g.globalCompositeOperation = "destination-out"
      spokes(g, c, 12, R * 0.22, R * 0.84, px * 0.006)
      g.globalCompositeOperation = "source-over"
      ring(g, c, R * 0.18, px * 0.02)
      break
    case "piston":
      ring(g, c, R * 0.45, px * 0.02)
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        g.save()
        g.translate(c + Math.cos(a) * R * 0.66, c + Math.sin(a) * R * 0.66)
        g.rotate(a)
        g.fillRect(-R * 0.14, -R * 0.05, R * 0.28, R * 0.1)
        g.restore()
      }
      star(g, c, R * 0.25, 4, 1, px * 0.016)
      dot(g, c, c, R * 0.07)
      break
    case "swords":
      for (let i = 0; i < 10; i++) petal(g, c, (i * TAU) / 10 - Math.PI / 2, R * 0.18, R * 0.88, R * 0.035)
      spokes(g, c, 10, R * 0.28, R * 0.28 + 1, px * 0.05, -Math.PI / 2 + Math.PI / 2)
      ring(g, c, R * 0.3, px * 0.014)
      break
    case "wheel":
      ring(g, c, R * 0.7, px * 0.03)
      ring(g, c, R * 0.18, px * 0.03)
      spokes(g, c, 8, R * 0.18, R * 0.7, px * 0.02)
      for (let i = 0; i < 24; i++) petal(g, c, (i * TAU) / 24, R * 0.72, R * 0.82, R * 0.035)
      break
    case "roots":
      for (let i = 0; i < 7; i++) crack(g, c, (i * TAU) / 7 + 0.2, R * 0.08, R * 0.88, px * 0.022, i + 50, true)
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + 0.6
        petal(g, c, a, R * 0.5, R * 0.68, R * 0.06, true)
      }
      dot(g, c, c, R * 0.1)
      break
    // ── 08/12: os 35 monstros ──
    case "owl":
      for (const s of [-1, 1]) {
        ring(g, c + s * R * 0.27, R * 0.26, px * 0.024)
        dot(g, c + s * R * 0.27, c - R * 0.05, R * 0.08)
      }
      for (let i = 0; i < 14; i++) petal(g, c, Math.PI * 0.15 + (i * Math.PI * 0.7) / 13, R * 0.55, R * 0.86, R * 0.06)
      petal(g, c, Math.PI / 2, R * 0.05, R * 0.32, R * 0.07)
      break
    case "burrow":
      for (let i = 0; i < 16; i++) petal(g, c, (i * TAU) / 16, R * 0.86, R * 0.42, R * 0.05)
      ring(g, c, R * 0.3, px * 0.03)
      ring(g, c, R * 0.18, px * 0.014)
      break
    case "antlers": {
      g.lineWidth = px * 0.022
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(c + s * R * 0.08, c + R * 0.3)
        g.quadraticCurveTo(c + s * R * 0.7, c + R * 0.1, c + s * R * 0.55, c - R * 0.8)
        for (let k = 0; k < 3; k++) {
          const y = c + R * (0.05 - k * 0.27)
          const x = c + s * R * (0.58 - k * 0.02)
          g.moveTo(x, y)
          g.lineTo(x - s * R * 0.25, y - R * 0.18)
        }
        g.stroke()
      }
      dot(g, c, c + R * 0.35, R * 0.08)
      break
    }
    case "bark":
      g.lineWidth = px * 0.012
      for (let k = 1; k <= 6; k++) {
        g.beginPath()
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * TAU
          const r = R * 0.13 * k * (1 + 0.06 * Math.sin(a * 3 + k) + 0.04 * Math.cos(a * 7))
          if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
          else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
        }
        g.stroke()
      }
      crack(g, c, -0.6, R * 0.1, R * 0.86, px * 0.018, 77, false)
      break
    case "quake":
      for (let i = 0; i < 12; i++) crack(g, c, (i * TAU) / 12, R * 0.32, R * (0.6 + rnd(i + 40) * 0.25), px * 0.016, i + 40, false)
      dot(g, c, c, R * 0.24)
      for (let i = 0; i < 12; i++) dot(g, c + Math.cos((i + 0.5) * TAU / 12) * R * 0.8, c + Math.sin((i + 0.5) * TAU / 12) * R * 0.8, px * 0.014)
      break
    case "watch":
      ring(g, c, R * 0.2, px * 0.022)
      dot(g, c, c, R * 0.08)
      spokes(g, c, 4, R * 0.28, R * 0.88, px * 0.026, -Math.PI / 2)
      spokes(g, c, 4, R * 0.5, R * 0.66, px * 0.014, -Math.PI / 4)
      break
    case "dunes":
      g.save()
      g.beginPath()
      g.arc(c, c, R * 0.84, 0, TAU)
      g.clip()
      g.lineWidth = px * 0.018
      for (let k = -3; k <= 3; k++) {
        g.beginPath()
        for (let i = 0; i <= 40; i++) {
          const x = c - R + (i / 40) * R * 2
          const y = c + k * R * 0.22 + Math.sin((i / 40) * TAU * 1.5 + k) * R * 0.06
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      g.restore()
      break
    case "wingspan":
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) petal(g, c, (s < 0 ? Math.PI : 0) + s * (-0.6 + i * 0.22), R * 0.15, R * (0.88 - Math.abs(i - 2) * 0.06), R * 0.06)
      dot(g, c, c, R * 0.1)
      break
    case "rams":
      g.lineWidth = px * 0.024
      for (const s of [-1, 1]) {
        g.beginPath()
        for (let i = 0; i <= 50; i++) {
          const u = i / 50
          const a = u * TAU * 1.6
          const r = R * (0.42 - u * 0.36)
          const x = c + s * R * 0.38 + s * Math.cos(a) * r
          const y = c + Math.sin(a) * r
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      break
    case "canyon":
      g.lineWidth = px * 0.02
      for (let k = -2; k <= 2; k++) {
        g.beginPath()
        for (let i = 0; i <= 8; i++) {
          const x = c - R * 0.7 + (i / 8) * R * 1.4
          const y = c + k * R * 0.28 + (i % 2 ? -1 : 1) * R * 0.08
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      break
    case "flake":
      spokes(g, c, 8, R * 0.1, R * 0.86, px * 0.018)
      star(g, c, R * 0.55, 8, 3, px * 0.01)
      for (let i = 0; i < 8; i++) dot(g, c + Math.cos((i * TAU) / 8) * R * 0.86, c + Math.sin((i * TAU) / 8) * R * 0.86, px * 0.02)
      break
    case "bubbles":
      for (let i = 0; i < 16; i++) {
        const a = rnd(i + 90) * TAU
        const r = R * (0.15 + rnd(i + 60) * 0.65)
        g.lineWidth = px * 0.012
        g.beginPath()
        g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, R * (0.05 + rnd(i + 30) * 0.1), 0, TAU)
        g.stroke()
      }
      break
    case "fins":
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4
        petal(g, c, a, R * 0.3, R * 0.8, R * 0.18)
        g.globalCompositeOperation = "destination-out"
        petal(g, c, a + 0.12, R * 0.4, R * 0.78, R * 0.1)
        g.globalCompositeOperation = "source-over"
      }
      ring(g, c, R * 0.22, px * 0.02)
      break
    case "tusks":
      g.lineWidth = px * 0.034
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(c + s * R * 0.2, c - R * 0.35)
        g.quadraticCurveTo(c + s * R * 0.35, c + R * 0.3, c + s * R * 0.1, c + R * 0.8)
        g.stroke()
      }
      ring(g, c, R * 0.42, px * 0.012)
      break
    case "maelstrom":
      g.lineWidth = px * 0.012
      for (let arm = 0; arm < 6; arm++) {
        g.beginPath()
        for (let i = 0; i <= 40; i++) {
          const u = i / 40
          const a = arm * (TAU / 6) + u * Math.PI * 1.4
          const r = R * (0.12 + u * 0.75)
          if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
          else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
        }
        g.stroke()
      }
      break
    case "rivets":
      ring(g, c, R * 0.6, px * 0.02)
      ring(g, c, R * 0.35, px * 0.02)
      for (let i = 0; i < 20; i++) dot(g, c + Math.cos((i * TAU) / 20) * R * 0.72, c + Math.sin((i * TAU) / 20) * R * 0.72, px * 0.014)
      for (let i = 0; i < 10; i++) dot(g, c + Math.cos((i * TAU) / 10) * R * 0.47, c + Math.sin((i * TAU) / 10) * R * 0.47, px * 0.012)
      break
    case "circuit":
      g.lineWidth = px * 0.014
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10
        const r1 = R * 0.35
        const r2 = R * (0.55 + rnd(i + 5) * 0.2)
        g.beginPath()
        g.moveTo(c + Math.cos(a) * R * 0.18, c + Math.sin(a) * R * 0.18)
        g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1)
        g.lineTo(c + Math.cos(a + 0.3) * r2, c + Math.sin(a + 0.3) * r2)
        g.stroke()
        dot(g, c + Math.cos(a + 0.3) * r2, c + Math.sin(a + 0.3) * r2, px * 0.014)
      }
      g.strokeRect(c - R * 0.15, c - R * 0.15, R * 0.3, R * 0.3)
      break
    case "plate":
      star(g, c, R * 0.75, 6, 1, px * 0.03)
      star(g, c, R * 0.55, 6, 1, px * 0.012)
      for (let i = 0; i < 6; i++) dot(g, c + Math.cos(-Math.PI / 2 + (i * TAU) / 6) * R * 0.65, c + Math.sin(-Math.PI / 2 + (i * TAU) / 6) * R * 0.65, px * 0.018)
      break
    case "quills":
      spokes(g, c, 40, R * 0.3, R * 0.62, px * 0.008)
      spokes(g, c, 20, R * 0.62, R * 0.85, px * 0.012, Math.PI / 40)
      ring(g, c, R * 0.28, px * 0.02)
      break
    case "valves":
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6
        const x = c + Math.cos(a) * R * 0.55
        const y = c + Math.sin(a) * R * 0.55
        g.lineWidth = px * 0.016
        g.beginPath()
        g.arc(x, y, R * 0.16, 0, TAU)
        g.moveTo(x - R * 0.11, y)
        g.lineTo(x + R * 0.11, y)
        g.moveTo(x, y - R * 0.11)
        g.lineTo(x, y + R * 0.11)
        g.stroke()
      }
      ring(g, c, R * 0.2, px * 0.024)
      break
    case "tailspin":
      g.lineWidth = px * 0.03
      g.beginPath()
      for (let i = 0; i <= 70; i++) {
        const u = i / 70
        const a = u * TAU * 2
        const r = R * (0.82 - u * 0.72)
        if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
        else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
      }
      g.stroke()
      for (let i = 0; i < 8; i++) petal(g, c, (i * TAU) / 8, R * 0.84, R * 0.9, R * 0.03)
      break
    case "smoke":
      g.lineWidth = px * 0.016
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6
        g.beginPath()
        g.arc(c + Math.cos(a) * R * 0.45, c + Math.sin(a) * R * 0.45, R * 0.26, a + 0.5, a + 0.5 + Math.PI * 1.4)
        g.stroke()
      }
      dot(g, c, c, R * 0.1)
      break
    case "hooks":
      g.lineWidth = px * 0.026
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        g.beginPath()
        g.moveTo(c + Math.cos(a) * R * 0.3, c + Math.sin(a) * R * 0.3)
        g.quadraticCurveTo(c + Math.cos(a) * R * 0.8, c + Math.sin(a) * R * 0.8, c + Math.cos(a + 0.4) * R * 0.75, c + Math.sin(a + 0.4) * R * 0.75)
        g.stroke()
      }
      ring(g, c, R * 0.28, px * 0.016)
      break
    case "scales":
      g.lineWidth = px * 0.012
      for (let row = 0; row < 4; row++) {
        const r = R * (0.25 + row * 0.18)
        const n = 6 + row * 4
        for (let i = 0; i < n; i++) {
          const a = ((i + (row % 2) * 0.5) * TAU) / n
          g.beginPath()
          g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, R * 0.09, a - Math.PI / 2, a + Math.PI / 2)
          g.stroke()
        }
      }
      break
    case "bands":
      g.lineWidth = px * 0.024
      for (let k = -3; k <= 3; k++) {
        g.beginPath()
        g.arc(c, c + R * 1.6, R * (1.6 + k * 0.18), -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45)
        g.stroke()
      }
      break
    case "orbits":
      g.lineWidth = px * 0.014
      for (let i = 0; i < 3; i++) {
        g.beginPath()
        g.ellipse(c, c, R * 0.8, R * 0.28, (i * Math.PI) / 3, 0, TAU)
        g.stroke()
      }
      dot(g, c, c, R * 0.12)
      break
    case "rose":
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        g.lineWidth = px * 0.014
        g.beginPath()
        g.arc(c + Math.cos(a) * R * 0.38, c + Math.sin(a) * R * 0.38, R * 0.38, 0, TAU)
        g.stroke()
      }
      ring(g, c, R * 0.2, px * 0.02)
      break
    case "dotspiral":
      for (let i = 0; i < 60; i++) {
        const u = i / 60
        const a = u * TAU * 3
        const r = R * (0.08 + u * 0.78)
        dot(g, c + Math.cos(a) * r, c + Math.sin(a) * r, px * (0.006 + u * 0.016))
      }
      break
    case "mane":
      ring(g, c, R * 0.32, px * 0.026)
      g.lineWidth = px * 0.018
      g.beginPath()
      for (let i = 0; i <= 36; i++) {
        const a = (i * TAU) / 36
        const r = R * (i % 2 ? 0.55 : 0.85)
        if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
        else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
      }
      g.stroke()
      break
    case "compass":
      for (let i = 0; i < 4; i++) petal(g, c, (i * TAU) / 4 - Math.PI / 2, 0, R * 0.86, R * 0.12)
      for (let i = 0; i < 4; i++) petal(g, c, (i * TAU) / 4 - Math.PI / 4, 0, R * 0.5, R * 0.07)
      g.globalCompositeOperation = "destination-out"
      dot(g, c, c, R * 0.08)
      g.globalCompositeOperation = "source-over"
      break
    case "heater": {
      g.lineWidth = px * 0.028
      g.beginPath()
      g.moveTo(c - R * 0.5, c - R * 0.55)
      g.lineTo(c + R * 0.5, c - R * 0.55)
      g.lineTo(c + R * 0.5, c)
      g.quadraticCurveTo(c + R * 0.45, c + R * 0.5, c, c + R * 0.75)
      g.quadraticCurveTo(c - R * 0.45, c + R * 0.5, c - R * 0.5, c)
      g.closePath()
      g.stroke()
      for (let i = 0; i < 5; i++) petal(g, c, -Math.PI / 2 + (i - 2) * 0.35, R * 0.05, R * 0.45, R * 0.05)
      break
    }
    case "jaws":
      for (let i = 0; i < 14; i++) petal(g, c, (i * TAU) / 14, R * 0.78, R * 0.45, R * 0.07)
      for (let i = 0; i < 14; i++) petal(g, c, ((i + 0.5) * TAU) / 14, R * 0.2, R * 0.42, R * 0.05)
      ring(g, c, R * 0.78, px * 0.016)
      break
    case "crescents":
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 3
        const x = c + Math.cos(a) * R * 0.45
        const y = c + Math.sin(a) * R * 0.45
        g.beginPath()
        g.arc(x, y, R * 0.24, 0, TAU)
        g.fill()
        g.globalCompositeOperation = "destination-out"
        g.beginPath()
        g.arc(x + Math.cos(a) * R * 0.1, y + Math.sin(a) * R * 0.1, R * 0.2, 0, TAU)
        g.fill()
        g.globalCompositeOperation = "source-over"
      }
      dot(g, c, c, R * 0.06)
      break
    case "triangles":
      for (let k = 1; k <= 4; k++) star(g, c, R * 0.2 * k, 3, 1, px * (0.01 + k * 0.004))
      break
    case "squares":
      star(g, c, R * 0.8, 4, 1, px * 0.02)
      g.save()
      g.translate(c, c)
      g.rotate(Math.PI / 4)
      g.translate(-c, -c)
      star(g, c, R * 0.8, 4, 1, px * 0.02)
      g.restore()
      ring(g, c, R * 0.4, px * 0.016)
      for (let i = 0; i < 4; i++) dot(g, c + Math.cos((i * TAU) / 4) * R * 0.2, c + Math.sin((i * TAU) / 4) * R * 0.2, px * 0.02)
      break
  }
}
