// Os outros nove prédios do Simulador 3D (fatia B7), no mesmo kit da B1/B2:
// espaço local, centro do lote na origem, fachada principal voltada para −Z,
// lote útil de ~±38 m em X e ~±30 m em Z.

import type { RGB } from "../scene/geo"
import { C, banded, lamp, palm, parking, parts, tree, walls, type Parts } from "./kit"

const ORANGE: RGB = [0.93, 0.48, 0.16]
const STEEL: RGB = [0.62, 0.66, 0.7]
const BRICK: RGB = [0.66, 0.3, 0.22]
const CROP_A: RGB = [0.5, 0.66, 0.24]
const CROP_B: RGB = [0.78, 0.7, 0.3]
const CROP_C: RGB = [0.36, 0.52, 0.2]
const SOIL: RGB = [0.5, 0.38, 0.27]
const NAVY: RGB = [0.13, 0.22, 0.42]

/** Galpão com cobertura em dente de serra (claraboias para o sul). */
export function shed(P: Parts, x0: number, z0: number, x1: number, z1: number, h: number, col: RGB = C.conc) {
  const B = P.body
  B.box(x0, 0, z0, x1, h, z1, col, C.roof)
  for (let x = x0; x < x1 - 0.1; x += 6) {
    const xe = Math.min(x + 6, x1)
    B.quad([x, h, z0], [xe, h, z0], [xe, h + 2.4, z1], [x, h + 2.4, z1], C.roof, [0, 1, -0.4])
    P.glass.quad([x, h, z1], [xe, h, z1], [xe, h + 2.4, z1], [x, h + 2.4, z1], C.glassDk, [0, 0, 1])
  }
  // portões de carga na frente
  for (let x = x0 + 4; x < x1 - 4; x += 9) B.box(x, 0, z0 - 0.05, x + 4.5, 5, z0, C.concDk)
}

function polo_industrial(): Parts {
  const P = parts()
  const B = P.body
  B.rect(-40, -32, 40, 30, 0.08, C.paveDk)
  parking(P, -38, -31, -4, -19, { fill: 0.75, seed: 71 })
  shed(P, -36, -14, 4, 12, 9)
  shed(P, 8, -10, 36, 22, 11, [0.86, 0.87, 0.88])
  // silos e torre de processo
  for (const [x, z] of [[14, -20], [20, -20], [26, -20]] as const) {
    B.prism(x, z, 0, 15, 2.4, 14, STEEL, { top: STEEL })
    B.prism(x, z, 15, 16.6, 2.4, 14, STEEL, { r1: 0.4, top: STEEL })
  }
  B.box(30, 0, -25, 34, 22, -21, C.concDk, C.roof)
  // chaminé listrada
  for (let k = 0; k < 6; k++) B.prism(-30, 20, 9 + k * 4, 13 + k * 4, 1.4 - k * 0.08, 10, k % 2 ? C.white : C.red, { r1: 1.4 - (k + 1) * 0.08, top: C.concDk })
  // caminhões no pátio (caixas) e cerca baixa
  for (const x of [-30, -20, -10]) {
    B.box(x, 0.3, 14, x + 2.6, 3.6, 22, C.white)
    B.box(x, 0.3, 22.2, x + 2.6, 3, 25, ORANGE)
  }
  for (let x = -39; x < 39; x += 3) B.prism(x, 29, 0, 2, 0.05, 4, STEEL)
  B.box(-39, 1.8, 28.95, 39, 1.9, 29.05, STEEL)
  for (const x of [-38, 38]) for (const z of [-30, -20, -10, 0, 10, 20]) tree(P, x, z, 6.5)
  return P
}

function centro_comercial(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-40, -32, 40, 30, 0.08, C.pave)
  parking(P, -38, -31, 38, -16, { fill: 0.85, seed: 33 })
  // caixa do shopping
  B.box(-34, 0, -8, 34, 13, 26, C.white, C.roof)
  walls(G, -30, 0.4, -8.4, 30, 6, -8.1, C.glass)
  // faixa de letreiro e marquise
  B.box(-30, 7, -8.6, 30, 10.5, -8, NAVY)
  B.box(-12, 10.6, -8.7, 12, 11.4, -8.5, C.yellow)
  B.box(-32, 5.6, -12, 32, 6.1, -8, C.white)
  for (let x = -30; x <= 30; x += 10) B.prism(x, -11.6, 0, 5.6, 0.2, 6, C.white)
  // átrio de vidro (cilindro) e claraboia
  G.prism(0, 4, 13, 19, 7, 20, C.glass)
  B.prism(0, 4, 19, 19.6, 7.4, 20, C.white, { top: C.white })
  B.box(-28, 13, 6, -14, 15, 20, C.conc, C.roof)
  // totem
  B.box(32, 0, -15, 34, 14, -13, NAVY)
  B.box(32.1, 11, -15.05, 33.9, 13, -14.95, C.yellow)
  for (const x of [-36, -24, -12, 12, 24, 36]) palm(P, x, -14, 9)
  for (const z of [0, 12, 24]) for (const x of [-38, 38]) tree(P, x, z, 7)
  return P
}

function imprensa(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-30, -28, 30, 26, 0.08, C.pave)
  parking(P, 6, -26, 28, -14, { fill: 0.6, seed: 9 })
  const top = banded(P, -22, -8, 4, 14, 6, { fh: 3.6, slabCol: C.white })
  // empena vermelha com a faixa do jornal
  B.box(-24, 0, -8.6, -22, top, 14.6, C.red)
  B.box(-24.1, top - 6, -8.7, -21.9, top - 1, -7, C.white)
  // painel de LED na fachada
  G.quad([-18, 6, -8.6], [0, 6, -8.6], [0, 13, -8.6], [-18, 13, -8.6], [0.2, 0.24, 0.3], [0, 0, -1])
  // torre de transmissão (treliça simplificada)
  const tx = 14, tz = 8
  for (let k = 0; k < 9; k++) {
    const y = k * 5, s = 2.4 - k * 0.22
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) B.prism(tx + sx * s, tz + sz * s, y, y + 5, 0.12, 4, k % 2 ? C.white : C.red)
    B.box(tx - s, y + 4.9, tz - s, tx + s, y + 5, tz + s, C.white)
  }
  B.prism(tx, tz, 45, 52, 0.1, 4, C.red)
  for (const [x, z] of [[-26, -20], [-14, -20], [-2, -20], [26, 20]] as const) tree(P, x, z, 7)
  for (const x of [-26, 26]) palm(P, x, 4, 9)
  return P
}

function fiscalizacao(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-30, -28, 30, 26, 0.08, C.pave)
  B.rect(-24, -26, 24, -12, 0.12, C.paveDk)
  // pódio + torre sóbria com brises verticais
  B.box(-20, 0, -8, 20, 5, 16, C.conc, C.roof)
  walls(G, -19.6, 0.5, -8.3, 19.6, 4.4, 15.6, C.glassDk)
  const y0 = 5, y1 = 37
  walls(G, -10, y0, -2, 10, y1, 12, C.glass)
  for (let x = -10; x <= 10; x += 1.6) {
    B.box(x - 0.18, y0, -2.9, x + 0.18, y1, -2, C.white)
    B.box(x - 0.18, y0, 12, x + 0.18, y1, 12.9, C.white)
  }
  for (let z = -2; z <= 12; z += 1.6) {
    B.box(-10.9, y0, z - 0.18, -10, y1, z + 0.18, C.white)
    B.box(10, y0, z - 0.18, 10.9, y1, z + 0.18, C.white)
  }
  B.box(-11, y1, -3, 11, y1 + 1.2, 13, C.white, C.roof)
  // balança estilizada no espelho d'água
  B.rect(-8, -24, 8, -14, 0.14, C.water)
  B.prism(0, -19, 0.14, 3.4, 0.15, 6, C.concDk)
  B.box(-3, 3.3, -19.1, 3, 3.5, -18.9, C.concDk)
  for (const x of [-3, 3]) B.prism(x, -19, 2.2, 2.4, 0.8, 10, C.concDk, { top: C.concDk })
  for (const x of [-27, -20, 20, 27]) palm(P, x, -24, 9.5)
  for (const z of [0, 10, 20]) for (const x of [-27, 27]) tree(P, x, z, 7)
  return P
}

function transporte(): Parts {
  const P = parts()
  const B = P.body
  B.rect(-40, -32, 40, 30, 0.07, C.asphalt)
  // plataformas e cobertura ondulada sobre pilares
  for (const z of [-14, 0, 14]) {
    B.box(-34, 0, z - 2, 34, 0.35, z + 2, C.pave)
    for (let x = -32; x <= 32; x += 8) B.prism(x, z, 0.35, 6, 0.22, 6, C.white)
    for (let x = -34; x < 34; x += 4) B.quad([x, 6, z - 4.5], [x + 4, 6, z - 4.5], [x + 4, 6.9, z + 4.5], [x, 6.9, z + 4.5], C.white, [0, 1, -0.1])
  }
  // ônibus nas baias
  const busCols: RGB[] = [C.yellow, C.blue, C.green, C.white, ORANGE]
  let k = 0
  for (const z of [-7, 7, 21]) {
    for (let x = -30; x < 26; x += 15) {
      const col = busCols[k++ % busCols.length]
      B.box(x, 0.4, z - 1.3, x + 12, 3.4, z + 1.3, col)
      P.glass.quad([x + 0.3, 1.8, z - 1.32], [x + 11.7, 1.8, z - 1.32], [x + 11.7, 3, z - 1.32], [x + 0.3, 3, z - 1.32], C.glassDk, [0, 0, -1])
    }
  }
  // prédio da administração e relógio
  B.box(-38, 0, -30, -20, 7, -20, C.white, C.roof)
  walls(P.glass, -37.6, 0.5, -30.3, -20.4, 6.4, -19.7, C.glass)
  B.box(-22, 0, -31, -20, 14, -29, C.concDk)
  B.box(-22.1, 11, -31.1, -19.9, 13, -30.9, C.white)
  for (const x of [-10, 4, 18, 32]) palm(P, x, -28, 8.5)
  return P
}

function seguranca(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-30, -28, 30, 26, 0.08, C.pave)
  // quartel: três andares com faixa azul
  const top = banded(P, -24, -6, 10, 12, 3, { fh: 3.8, slabCol: C.white })
  B.box(-24.5, 3.8, -6.6, 10.5, 4.6, -6.3, C.blue)
  B.box(-24.5, 7.6, -6.6, 10.5, 8.4, -6.3, C.blue)
  // brasão (disco) e entrada
  B.prism(-7, -6.7, 9, 9.1, 1.6, 12, C.yellow, { top: C.yellow, a0: 0 })
  B.box(-11, 3.4, -11, -3, 3.9, -6.2, C.white)
  // garagem com viaturas
  B.box(14, 0, -4, 28, 5, 12, C.conc, C.roof)
  for (let z = -2; z < 11; z += 4.2) {
    B.box(14.6, 0.3, z, 18.8, 1.6, z + 2, C.white)
    B.box(14.6, 1.6, z + 0.2, 17.6, 2.3, z + 1.8, C.white)
    B.box(15.8, 2.3, z + 0.6, 16.4, 2.5, z + 1.4, C.blue)
  }
  // torre de rádio e mastros
  for (let k = 0; k < 6; k++) B.prism(22, -16, k * 5, k * 5 + 5, 0.5 - k * 0.06, 6, k % 2 ? C.white : C.red, { r1: 0.5 - (k + 1) * 0.06 })
  for (const x of [-20, -17, -14]) {
    B.prism(x, -16, 0, 11, 0.07, 5, C.white)
    B.box(x + 0.07, 9.4, -16.02, x + 2.2, 10.8, -15.98, x === -20 ? C.green : x === -17 ? C.blue : C.white)
  }
  G.rect(-24, -6, 10, 12, 0.02, C.glassDk)
  parking(P, -26, -26, 8, -20, { fill: 0.5, seed: 5 })
  for (const x of [-27, 27]) for (const z of [-18, -6, 6, 18]) tree(P, x, z, 6.5)
  B.box(-4, top, 0, 2, top + 2.5, 6, C.conc, C.roof) // casa de máquinas
  return P
}

function saneamento(): Parts {
  const P = parts()
  const B = P.body
  B.rect(-40, -32, 40, 30, 0.08, C.grassDk)
  // decantadores circulares
  for (const [x, z, r] of [[-22, -12, 9], [0, -12, 9], [-22, 12, 8], [0, 12, 8]] as const) {
    B.prism(x, z, 0, 2.4, r, 28, C.conc, { top: C.conc })
    B.prism(x, z, 2.4, 2.45, r - 0.6, 28, C.water, { top: C.water })
    B.box(x - r, 2.5, z - 0.3, x + r, 2.9, z + 0.3, STEEL)
    B.prism(x, z, 2.4, 3.6, 0.6, 8, STEEL, { top: STEEL })
  }
  // tanques retangulares
  for (const z of [-18, -6, 6]) {
    B.box(14, 0, z, 34, 2, z + 9, C.conc, C.conc)
    B.rect(14.6, z + 0.6, 33.4, z + 8.4, 2.02, [0.3, 0.52, 0.5])
  }
  // casa de controle e caixa d'água elevada
  B.box(14, 0, 18, 30, 6, 28, C.white, C.roof)
  walls(P.glass, 14.3, 2, 17.7, 29.7, 4.6, 28.3, C.glass)
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) B.prism(-34 + sx * 2.4, 22 + sz * 2.4, 0, 16, 0.25, 6, C.concDk)
  B.prism(-34, 22, 16, 22, 4.2, 18, C.white, { top: C.white })
  B.prism(-34, 22, 22, 23, 4.2, 18, C.white, { r1: 2, top: C.white })
  B.box(-34.3, 18, 17.7, -33.7, 20.5, 17.85, C.blue)
  for (let x = -39; x < 39; x += 3) B.prism(x, -31, 0, 2, 0.05, 4, STEEL)
  for (const x of [-36, -12, 10, 36]) tree(P, x, 28, 6.5)
  lamp(B, 10, -28, 6)
  return P
}

function rural(): Parts {
  const P = parts()
  const B = P.body
  B.rect(-41, -33, 41, 31, 0.07, SOIL)
  // lavouras em faixas (curvas de nível retas, como na maquete)
  const fields: [number, number, number, number, RGB][] = [
    [-40, -32, -4, -6, CROP_A],
    [-40, -4, -4, 30, CROP_B],
    [0, -32, 40, -14, CROP_C],
  ]
  for (const [x0, z0, x1, z1, col] of fields) {
    B.rect(x0, z0, x1, z1, 0.1, col)
    for (let z = z0 + 1.5; z < z1; z += 2.2) B.rect(x0 + 0.5, z - 0.25, x1 - 0.5, z + 0.25, 0.12, [col[0] * 0.8, col[1] * 0.85, col[2] * 0.8])
  }
  // sede: celeiro vermelho, casa e silos
  B.box(6, 0, -6, 22, 7, 8, BRICK)
  B.quad([5.4, 7, -6.5], [14, 11, -6.5], [14, 11, 8.5], [5.4, 7, 8.5], C.roof, [-1, 1, 0])
  B.quad([22.6, 7, -6.5], [14, 11, -6.5], [14, 11, 8.5], [22.6, 7, 8.5], C.roof, [1, 1, 0])
  B.quad([6, 7, -6], [22, 7, -6], [14, 11, -6], [14, 11, -6], BRICK, [0, 0, -1])
  B.quad([6, 7, 8], [22, 7, 8], [14, 11, 8], [14, 11, 8], BRICK, [0, 0, 1])
  B.box(11, 0, -6.05, 17, 5, -6, C.white)
  for (const x of [28, 34]) {
    B.prism(x, 0, 0, 12, 2.6, 14, STEEL, { top: STEEL })
    B.prism(x, 0, 12, 14, 2.6, 14, STEEL, { r1: 0.3, top: STEEL })
  }
  B.box(6, 0, 16, 16, 3.4, 26, C.white)
  B.quad([5.6, 3.4, 15.6], [11, 5.4, 15.6], [11, 5.4, 26.4], [5.6, 3.4, 26.4], C.tile, [-1, 1, 0])
  B.quad([16.4, 3.4, 15.6], [11, 5.4, 15.6], [11, 5.4, 26.4], [16.4, 3.4, 26.4], C.tile, [1, 1, 0])
  // açude
  B.prism(30, 20, 0.05, 0.15, 7, 18, C.water, { top: C.water })
  // trator
  B.box(-2, 0.6, -10, 1, 2.4, -7, C.green)
  B.prism(-2.2, -9.2, 0, 1.6, 0.8, 8, [0.15, 0.15, 0.15])
  for (const x of [-38, -26, -14]) tree(P, x, 30.5, 7)
  for (const z of [10, 18, 26]) palm(P, 39, z, 9)
  return P
}

function residencia(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-30, -28, 30, 26, 0.08, C.grass)
  B.rect(-4, -28, 4, -10, 0.1, C.pave)
  // casa modernista: laje balanço sobre pilotis e volume de vidro
  B.box(-18, 0, -8, 18, 0.5, 12, C.pave)
  walls(G, -14, 0.5, -6, 10, 3.6, 10, C.glass)
  B.box(-19, 3.6, -9.5, 19, 4.2, 13, C.white, C.roof)
  B.box(-8, 4.2, -4, 16, 7.6, 10, C.white, C.roof)
  walls(G, -7.6, 4.6, -4.3, 15.6, 7.2, 9.7, C.glassDk)
  for (const x of [-18, -6, 6, 18]) B.prism(x, -9, 0.5, 3.6, 0.18, 6, C.white)
  // piscina e deque
  B.rect(-16, 14, 8, 22, 0.12, [0.66, 0.5, 0.36])
  B.rect(-14, 15, 4, 21, 0.14, C.water)
  // muro baixo e portão
  B.box(-30, 0, -27.5, -4, 1.6, -27, C.white)
  B.box(4, 0, -27.5, 30, 1.6, -27, C.white)
  for (const x of [-26, -16, 16, 26]) palm(P, x, -22, 9.5)
  for (const [x, z] of [[-26, 6], [-26, 18], [24, 18], [24, 4], [14, -18]] as const) tree(P, x, z, 7)
  return P
}

export const MORE_BUILDERS = {
  polo_industrial,
  centro_comercial,
  imprensa,
  fiscalizacao,
  transporte,
  seguranca,
  saneamento,
  rural,
  residencia,
}
