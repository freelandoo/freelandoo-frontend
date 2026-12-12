// Peças comuns dos prédios do Simulador 3D (espaço local, metros, fachada para −Z).

import { Geo, mul, type RGB } from "../scene/geo"

export const C = {
  conc: [0.86, 0.855, 0.83] as RGB,
  concDk: [0.68, 0.67, 0.65] as RGB,
  white: [0.95, 0.95, 0.94] as RGB,
  roof: [0.6, 0.6, 0.58] as RGB,
  glass: [0.42, 0.58, 0.68] as RGB,
  glassDk: [0.24, 0.34, 0.43] as RGB,
  pave: [0.8, 0.78, 0.74] as RGB,
  paveDk: [0.66, 0.64, 0.6] as RGB,
  asphalt: [0.26, 0.27, 0.29] as RGB,
  stripe: [0.92, 0.92, 0.9] as RGB,
  grass: [0.42, 0.6, 0.3] as RGB,
  grassDk: [0.3, 0.48, 0.22] as RGB,
  trunk: [0.42, 0.32, 0.24] as RGB,
  leaf: [0.27, 0.5, 0.22] as RGB,
  tile: [0.72, 0.38, 0.24] as RGB,
  water: [0.36, 0.62, 0.8] as RGB,
  solar: [0.12, 0.18, 0.32] as RGB,
  red: [0.82, 0.14, 0.12] as RGB,
  yellow: [0.95, 0.73, 0.18] as RGB,
  blue: [0.2, 0.46, 0.78] as RGB,
  green: [0.1, 0.55, 0.28] as RGB,
}

export type Parts = { body: Geo; glass: Geo }
export const parts = (): Parts => ({ body: new Geo(), glass: new Geo() })

/** Só as quatro paredes de uma caixa (sem teto nem fundo). */
export function walls(g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: RGB) {
  g.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, [0, 0, -1])
  g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1])
  g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [-1, 0, 0])
  g.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], col, [1, 0, 0])
}

/**
 * Bloco em faixas: laje branca saliente a cada andar e vidro recuado entre elas
 * (a fachada institucional das referências: hospital, escola, Legislativo).
 */
export function banded(
  P: Parts,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  floors: number,
  o: { fh?: number; slab?: number; out?: number; slabCol?: RGB; glass?: RGB; y0?: number; roof?: RGB } = {},
) {
  const fh = o.fh ?? 3.8, slab = o.slab ?? 0.7, out = o.out ?? 0.35, y0 = o.y0 ?? 0
  const sc = o.slabCol ?? C.white
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * fh
    P.body.box(x0 - out, y, z0 - out, x1 + out, y + slab, z1 + out, sc)
    walls(P.glass, x0, y + slab, z0, x1, y + fh, z1, o.glass ?? C.glass)
  }
  const top = y0 + floors * fh
  P.body.box(x0 - out, top, z0 - out, x1 + out, top + slab * 1.4, z1 + out, sc, o.roof ?? C.roof)
  return top + slab * 1.4
}

/** Árvore copada simples (dois cones) — a arte final de vegetação é a fatia B2. */
export function tree(g: Geo, x: number, z: number, h = 7, r = 2.6) {
  g.prism(x, z, 0, h * 0.45, 0.22, 5, C.trunk, { r1: 0.16 })
  g.prism(x, z, h * 0.3, h * 0.75, r, 7, C.leaf, { r1: r * 0.75 })
  g.prism(x, z, h * 0.75, h, r * 0.75, 7, mul(C.leaf, 1.08), { r1: 0.2, top: C.leaf })
}

/** Poste de luz. */
export function lamp(g: Geo, x: number, z: number, h = 6) {
  g.prism(x, z, 0, h, 0.09, 4, C.concDk)
  g.box(x - 0.3, h - 0.15, z - 0.15, x + 0.3, h, z + 0.15, C.white)
}

/** Estacionamento: asfalto com vagas pintadas, fileiras ao longo de X. */
export function parking(g: Geo, x0: number, z0: number, x1: number, z1: number, y = 0.06) {
  g.rect(x0, z0, x1, z1, y, C.asphalt)
  const rows = [z0 + 0.4, z1 - 5.4]
  for (const rz of rows) {
    for (let x = x0 + 1; x <= x1 - 1; x += 2.6) g.rect(x - 0.06, rz, x + 0.06, rz + 5, y + 0.01, C.stripe)
  }
}
