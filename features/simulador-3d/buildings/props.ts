// Peças repetidas do Simulador 3D (palmeira, árvore copada, carro, torres de fundo).
// Cada uma é uma malha só, desenhada com thin instances: centenas de cópias em
// uma chamada de desenho. A cor da instância multiplica a cor do vértice (carro
// e torre são pintados de branco e tingidos por instância).

import type { BuildingId } from "../types"
import { Geo, mix, mul, rng, type RGB, type V3 } from "../scene/geo"

export type PropKind = "palmeira" | "arvore" | "carro" | "torreA" | "torreB" | "tapume" | "andaime" | "entulho" | "flor" | "guindaste"

/** Uma cópia: posição no chão, giro em Y, escala (uniforme ou [x,y,z]) e cor. */
export type Prop = {
  k: PropKind
  x: number
  z: number
  y?: number
  rot?: number
  s?: number | V3
  col?: RGB
  /** B7: peça que depende do nível deste prédio (aparece com o nível em [min, max]). */
  b?: BuildingId
  lv?: [number, number]
}

const TRUNK: RGB = [0.55, 0.47, 0.38]
const TRUNK_DK: RGB = [0.42, 0.35, 0.28]
const FROND: RGB = [0.32, 0.52, 0.2]
const FROND_DK: RGB = [0.2, 0.36, 0.13]
const FROND_DRY: RGB = [0.55, 0.52, 0.28]

/** Palmeira imperial/coqueiro, 9 m: tronco anelado levemente curvo e coroa de folhas caídas. */
export function palmGeo(): Geo {
  const g = new Geo()
  const H = 9, seg = 7
  const bend = (y: number) => 0.012 * y * y // curva do tronco em X
  for (let k = 0; k < seg; k++) {
    const y0 = (H * k) / seg, y1 = (H * (k + 1)) / seg
    const r0 = 0.24 - 0.08 * (k / seg), r1 = 0.24 - 0.08 * ((k + 1) / seg)
    // anel: segmento com o pé um pouco mais largo
    const col = k % 2 ? TRUNK : TRUNK_DK
    ringSeg(g, [bend(y0), y0, 0], [bend(y1), y1, 0], r0 * 1.08, r1, 6, col)
  }
  const top: V3 = [bend(H), H, 0]
  // cocos
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    g.prism(top[0] + Math.cos(a) * 0.22, top[2] + Math.sin(a) * 0.22, H - 0.55, H - 0.2, 0.15, 5, [0.42, 0.38, 0.16], { r1: 0.1 })
  }
  const r = rng(3)
  const N = 11
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.3
    const len = 3.4 + r() * 0.9
    const lift = i % 3 === 0 ? 1.3 : 0.7 // folhas novas mais em pé
    const dry = i === 4
    frond(g, top, a, len, lift, dry ? FROND_DRY : FROND, dry ? mul(FROND_DRY, 0.8) : FROND_DK)
  }
  return g
}

/** Segmento de tronco entre dois centros (eixo quase vertical). */
function ringSeg(g: Geo, a: V3, b: V3, ra: number, rb: number, n: number, col: RGB) {
  for (let k = 0; k < n; k++) {
    const t0 = (k / n) * Math.PI * 2, t1 = ((k + 1) / n) * Math.PI * 2, tm = (t0 + t1) / 2
    g.quad(
      [a[0] + Math.cos(t0) * ra, a[1], a[2] + Math.sin(t0) * ra],
      [a[0] + Math.cos(t1) * ra, a[1], a[2] + Math.sin(t1) * ra],
      [b[0] + Math.cos(t1) * rb, b[1], b[2] + Math.sin(t1) * rb],
      [b[0] + Math.cos(t0) * rb, b[1], b[2] + Math.sin(t0) * rb],
      col,
      [Math.cos(tm), 0, Math.sin(tm)],
    )
  }
}

/** Folha de palmeira: nervura em arco caído, duas metades em V (aberta para cima). */
function frond(g: Geo, base: V3, ang: number, len: number, lift: number, col: RGB, dk: RGB) {
  const dx = Math.cos(ang), dz = Math.sin(ang)
  const sx = -dz, sz = dx // lado
  const S = 6
  const pt = (t: number): V3 => {
    const out = len * t
    return [base[0] + dx * out, base[1] + lift * t - 2.6 * t * t, base[2] + dz * out]
  }
  for (let i = 0; i < S; i++) {
    const t0 = i / S, t1 = (i + 1) / S
    const w0 = 0.62 * Math.sin(Math.PI * Math.min(1, t0 * 1.15)) + 0.04
    const w1 = 0.62 * Math.sin(Math.PI * Math.min(1, t1 * 1.15)) + 0.04
    const a = pt(t0), b = pt(t1)
    const c0 = mix(dk, col, t0 * 1.3 > 1 ? 1 : t0 * 1.3), c1 = mix(dk, col, t1 * 1.3 > 1 ? 1 : t1 * 1.3)
    const cc = mix(c0, c1, 0.5)
    for (const side of [-1, 1]) {
      const ea: V3 = [a[0] + sx * w0 * side, a[1] - 0.22 * w0, a[2] + sz * w0 * side]
      const eb: V3 = [b[0] + sx * w1 * side, b[1] - 0.22 * w1, b[2] + sz * w1 * side]
      g.quad(a, b, eb, ea, cc, [0, 1, 0])
    }
  }
}

/** Árvore copada (oiti/ipê de rua), 7 m: tronco e copa de quatro volumes. */
export function treeGeo(): Geo {
  const g = new Geo()
  g.prism(0, 0, 0, 3.2, 0.2, 6, TRUNK_DK, { r1: 0.14 })
  const r = rng(11)
  const blobs: [number, number, number, number][] = [
    [0, 4.6, 0, 2.5],
    [1.2, 4.0, 0.6, 1.8],
    [-1.1, 4.2, -0.5, 1.9],
    [0.2, 5.8, -0.3, 1.7],
  ]
  for (const [x, y, z, rad] of blobs) {
    const c = mix([0.24, 0.45, 0.17], [0.36, 0.56, 0.22], r())
    // dois troncos de cone opostos = volume arredondado barato
    g.prism(x, z, y - rad * 0.75, y, rad * 0.55, 8, mul(c, 0.82), { r1: rad, a0: r() })
    g.prism(x, z, y, y + rad * 0.8, rad, 8, c, { r1: rad * 0.3, top: mul(c, 1.1), a0: r() })
  }
  return g
}

/** Carro de passeio (sedã/hatch), 4,3 × 1,8 m, pintado de branco para ser tingido. */
export function carGeo(): Geo {
  const g = new Geo()
  const W: RGB = [0.95, 0.95, 0.95]
  const GL: RGB = [0.16, 0.19, 0.23]
  const TIRE: RGB = [0.08, 0.08, 0.09]
  const L = 2.15, Wd = 0.88
  // rodas
  for (const sx of [-1.35, 1.35]) for (const sz of [-1, 1]) g.box(sx - 0.33, 0, sz * (Wd - 0.02) - 0.13, sx + 0.33, 0.62, sz * (Wd - 0.02) + 0.13, TIRE)
  // carroceria
  g.box(-L, 0.3, -Wd, L, 0.92, Wd, W)
  // cabine trapezoidal (vidro nas laterais, para-brisa inclinado)
  const y0 = 0.92, y1 = 1.42, fb = 0.95, ft = 0.25, rb = -1.55, rt = -1.05, wt = Wd - 0.12
  g.quad([fb, y0, -Wd + 0.04], [fb, y0, Wd - 0.04], [ft, y1, wt], [ft, y1, -wt], GL, [1, 0.8, 0])
  g.quad([rb, y0, -Wd + 0.04], [rb, y0, Wd - 0.04], [rt, y1, wt], [rt, y1, -wt], GL, [-1, 0.8, 0])
  g.quad([rb, y0, -Wd + 0.04], [fb, y0, -Wd + 0.04], [ft, y1, -wt], [rt, y1, -wt], GL, [0, 0.3, -1])
  g.quad([rb, y0, Wd - 0.04], [fb, y0, Wd - 0.04], [ft, y1, wt], [rt, y1, wt], GL, [0, 0.3, 1])
  g.quad([rt, y1, -wt], [ft, y1, -wt], [ft, y1, wt], [rt, y1, wt], W, [0, 1, 0])
  // faróis e lanternas
  g.box(L - 0.02, 0.62, -Wd + 0.1, L + 0.02, 0.78, -Wd + 0.45, [1, 1, 0.9])
  g.box(L - 0.02, 0.62, Wd - 0.45, L + 0.02, 0.78, Wd - 0.1, [1, 1, 0.9])
  g.box(-L - 0.02, 0.62, -Wd + 0.1, -L + 0.02, 0.78, -Wd + 0.4, [0.7, 0.08, 0.06])
  g.box(-L - 0.02, 0.62, Wd - 0.4, -L + 0.02, 0.78, Wd - 0.1, [0.7, 0.08, 0.06])
  return g
}

/** Cores de carro mais comuns nas ruas brasileiras (branco, prata, cinza e preto dominam). */
export const CAR_COLORS: RGB[] = [
  [0.96, 0.96, 0.96],
  [0.96, 0.96, 0.96],
  [0.96, 0.96, 0.96],
  [0.72, 0.74, 0.76],
  [0.72, 0.74, 0.76],
  [0.45, 0.47, 0.5],
  [0.14, 0.14, 0.15],
  [0.14, 0.14, 0.15],
  [0.62, 0.1, 0.08],
  [0.16, 0.26, 0.5],
]

/**
 * Torre residencial/comercial de fundo, base 1 × 1 m e 1 m de altura (a instância
 * estica): A = faixas horizontais de laje e janela; B = pele de vidro com montantes.
 */
export function towerGeo(kind: "A" | "B"): Geo {
  const g = new Geo()
  const W: RGB = [0.97, 0.97, 0.97]
  const GL: RGB = kind === "A" ? [0.3, 0.36, 0.42] : [0.42, 0.55, 0.66]
  const floors = 14
  if (kind === "A") {
    for (let f = 0; f < floors; f++) {
      const y = f / floors, h = 1 / floors
      g.box(-0.5, y, -0.5, 0.5, y + h * 0.55, 0.5, W)
      g.box(-0.485, y + h * 0.55, -0.485, 0.485, y + h, 0.485, GL)
    }
    g.box(-0.51, 1, -0.51, 0.51, 1.015, 0.51, W, [0.7, 0.7, 0.68])
  } else {
    g.box(-0.5, 0, -0.5, 0.5, 1, 0.5, GL, [0.7, 0.7, 0.68])
    for (let k = 0; k <= 6; k++) {
      const t = -0.5 + k / 6
      g.box(t - 0.012, 0, -0.51, t + 0.012, 1, -0.49, W)
      g.box(t - 0.012, 0, 0.49, t + 0.012, 1, 0.51, W)
      g.box(-0.51, 0, t - 0.012, -0.49, 1, t + 0.012, W)
      g.box(0.49, 0, t - 0.012, 0.51, 1, t + 0.012, W)
    }
    g.box(-0.52, 0.985, -0.52, 0.52, 1.02, 0.52, W, [0.72, 0.72, 0.7])
  }
  return g
}
