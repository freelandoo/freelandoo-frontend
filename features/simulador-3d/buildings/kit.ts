// Peças comuns dos prédios do Simulador 3D (espaço local, metros, fachada para −Z).

import { Geo, rng, type RGB } from "../scene/geo"
import { CAR_COLORS, type Prop } from "./props"

export const C = {
  conc: [0.9, 0.895, 0.875] as RGB,
  concDk: [0.68, 0.67, 0.65] as RGB,
  white: [0.98, 0.98, 0.97] as RGB,
  roof: [0.7, 0.7, 0.68] as RGB,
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

export type Parts = { body: Geo; glass: Geo; props: Prop[] }
export const parts = (): Parts => ({ body: new Geo(), glass: new Geo(), props: [] })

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

/** Árvore copada (instância): `h` = altura em metros. */
export function tree(P: Parts, x: number, z: number, h = 7, _r?: number) {
  P.props.push({ k: "arvore", x, z, rot: (x * 7.1 + z * 3.3) % 6.28, s: h / 7 })
}

/** Palmeira (instância): `h` = altura em metros. */
export function palm(P: Parts, x: number, z: number, h = 9) {
  P.props.push({ k: "palmeira", x, z, rot: (x * 5.3 + z * 2.9) % 6.28, s: h / 9 })
}

/** Poste de luz. */
export function lamp(g: Geo, x: number, z: number, h = 6) {
  g.prism(x, z, 0, h, 0.09, 4, C.concDk)
  g.box(x - 0.3, h - 0.15, z - 0.15, x + 0.3, h, z + 0.15, C.white)
}

/**
 * Estacionamento: asfalto com vagas pintadas, duas fileiras ao longo de X, e carros
 * sorteados (semente fixa) em `fill` das vagas.
 */
export function parking(P: Parts, x0: number, z0: number, x1: number, z1: number, o: { y?: number; fill?: number; seed?: number } = {}) {
  const g = P.body
  const y = o.y ?? 0.06
  const r = rng(o.seed ?? Math.round(x0 * 13 + z0 * 7))
  g.rect(x0, z0, x1, z1, y, C.asphalt)
  const rows: [number, number][] = [[z0 + 0.4, 1], [z1 - 5.4, -1]]
  for (const [rz, face] of rows) {
    for (let x = x0 + 1; x <= x1 - 1; x += 2.6) {
      g.rect(x - 0.06, rz, x + 0.06, rz + 5, y + 0.01, C.stripe)
      if (x + 2.6 <= x1 - 1 + 0.01 && r() < (o.fill ?? 0.7)) {
        const col = CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]
        // carro de frente para o corredor, com um pouco de folga torta
        P.props.push({ k: "carro", x: x + 1.3 + (r() - 0.5) * 0.25, z: rz + 2.5, y, rot: face * (Math.PI / 2) + (r() - 0.5) * 0.08, col })
      }
    }
  }
}
