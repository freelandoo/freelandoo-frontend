// Os prédios do Simulador 3D, feitos em código (B1; vegetação e carros instanciados na B2).
// Cada construtor devolve o corpo (concreto, cor por vértice) e o vidro, no espaço
// local: centro do lote na origem, fachada principal voltada para −Z.

import type { BuildingId } from "../types"
import { mul } from "../scene/geo"
import { C, banded, lamp, palm, parking, parts, tree, walls, type Parts } from "./kit"
import { MORE_BUILDERS } from "./more"

function prefeitura(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  // esplanada
  B.rect(-15, -22, 15, 11, 0.12, C.pave)
  for (let x = -14; x <= 14; x += 4) B.rect(x - 0.05, -22, x + 0.05, -4, 0.13, C.paveDk)
  // pódio de dois andares com vidro na frente
  B.box(-15, 0, -4, 15, 0.6, 11, C.white)
  walls(G, -14.6, 0.6, -3.6, 14.6, 5.2, 10.6, C.glass)
  B.box(-15.3, 5.2, -4.3, 15.3, 6, 11.3, C.white, C.roof)
  // marquise da entrada sobre colunas finas
  B.box(-10, 4.4, -10, 10, 4.8, -4, C.white)
  for (const x of [-9.4, -3.2, 3.2, 9.4]) B.prism(x, -9.4, 0, 4.4, 0.18, 6, C.white)
  // torre: lâminas de concreto nas laterais, pele de vidro na frente e atrás
  B.box(-7.5, 6, -2, -5.5, 44, 10, C.white)
  B.box(5.5, 6, -2, 7.5, 44, 10, C.white)
  G.quad([-5.5, 6, -1.7], [5.5, 6, -1.7], [5.5, 42, -1.7], [-5.5, 42, -1.7], C.glass, [0, 0, -1])
  G.quad([-5.5, 6, 9.7], [5.5, 6, 9.7], [5.5, 42, 9.7], [-5.5, 42, 9.7], C.glass, [0, 0, 1])
  for (let y = 9.5; y < 42; y += 3.5) {
    B.box(-5.5, y, -2, 5.5, y + 0.25, -1.55, C.conc)
    B.box(-5.5, y, 9.55, 5.5, y + 0.25, 10, C.conc)
  }
  B.box(-7.8, 42, -2.3, 7.8, 44.6, 10.3, C.white, C.roof)
  // letreiro (faixa escura no alto da lâmina, onde fica o nome)
  B.box(-7.6, 30, -2.1, -7.45, 41, 1.5, C.glassDk)
  // mastros com bandeiras (Brasil, estado, município)
  const flags = [C.green, C.blue, C.yellow]
  for (let k = 0; k < 3; k++) {
    const x = -3 + k * 3
    B.prism(x, -17, 0, 12, 0.07, 5, C.white)
    B.box(x + 0.07, 10.2, -17.02, x + 2.6, 11.8, -16.98, flags[k])
  }
  // fileira de palmeiras na esplanada (como no Paço da referência)
  for (const x of [-14, -10.5, 10.5, 14]) palm(P, x, -20.5, 9 + (x > 0 ? 0.6 : 0))
  for (const z of [-12, -4, 4]) for (const x of [-17, 17]) palm(P, x, z, 10)
  return P
}

function hospital(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  parking(P, -30, -36, 30, -14)
  B.rect(-32, -14, 32, 12, 0.12, C.pave)
  const top = banded(P, -29, -9, 29, 9, 5, { fh: 3.8 })
  // empenas cegas nas pontas
  B.box(-30.4, 0, -9.4, -26.5, top, 9.4, C.white)
  B.box(26.5, 0, -9.4, 30.4, top, 9.4, C.white)
  // marquise e acesso de ambulância
  B.box(-8, 3.6, -14, 8, 4.1, -9.3, C.white)
  for (const x of [-7.5, 7.5]) B.prism(x, -13.5, 0, 3.6, 0.2, 6, C.white)
  // cruz vermelha na empena
  B.box(-29.2, top - 7, -9.6, -27.7, top - 2.5, -9.45, C.red)
  B.box(-30.7, top - 5.5, -9.6, -26.2, top - 4, -9.45, C.red)
  // heliponto e casa de máquinas na cobertura
  B.prism(14, 0, top, top + 0.3, 5, 16, C.concDk, { top: C.asphalt })
  B.box(-14, top, -4, -4, top + 3, 4, C.conc, C.roof)
  G.rect(-29, -9, 29, 9, 0.02, C.glassDk) // sombra de vidro no chão sob o térreo
  // palmeiras na beira do estacionamento e na frente do prédio
  for (const x of [-27, -17, -7, 3, 13, 23]) palm(P, x + 2, -38.3, 9.5)
  for (const x of [-26, -19, 19, 26]) palm(P, x, -12.2, 8.5)
  return P
}

function escola(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-24, -18, 20, 17, 0.1, C.pave)
  // bloco A, painéis azuis entre as janelas
  B.box(-22, 0, 2, 6, 0.5, 14, C.white)
  for (let f = 0; f < 3; f++) {
    const y = 0.5 + f * 3.4
    walls(G, -21.8, y + 0.9, 2.2, 5.8, y + 2.9, 13.8, C.glass)
    B.box(-22, y, 2, 6, y + 0.9, 14, C.white)
    B.box(-22, y + 2.9, 2, 6, y + 3.4, 14, C.white)
    for (let x = -21; x <= 5; x += 4) B.box(x, y + 0.9, 1.7, x + 1.2, y + 2.9, 2.2, C.blue)
  }
  B.box(-22.3, 10.7, 1.7, 6.3, 11.3, 14.3, C.white, C.roof)
  // bloco B, amarelo, em L
  for (let f = 0; f < 3; f++) {
    const y = f * 3.4
    B.box(6, y, -6, 18, y + 0.9, 16, C.yellow)
    walls(G, 6.2, y + 0.9, -5.8, 17.8, y + 2.9, 15.8, C.glass)
    B.box(6, y + 2.9, -6, 18, y + 3.4, 16, C.yellow)
  }
  B.box(5.7, 10.2, -6.3, 18.3, 10.8, 16.3, C.white, C.roof)
  // quadra poliesportiva com linhas
  B.rect(-22, -16, 0, -3, 0.12, [0.72, 0.33, 0.24])
  B.rect(-21, -15, -1, -4, 0.13, [0.25, 0.45, 0.62])
  for (const x of [-21, -11, -1]) B.rect(x - 0.08, -15, x + 0.08, -4, 0.14, C.stripe)
  B.rect(-21, -15.08, -1, -14.92, 0.14, C.stripe)
  B.rect(-21, -4.08, -1, -3.92, 0.14, C.stripe)
  for (const x of [-22, -16.5, -11, -5.5, 0]) for (const z of [-16, -3]) B.prism(x, z, 0, 3.2, 0.05, 4, C.concDk)
  for (const x of [-14, 12]) tree(P, x, -17, 6, 2)
  for (const x of [4, 9, 14, 19]) palm(P, x, -16.5, 8)
  return P
}

function legislativo(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  // esplanada com gramados e passeio central
  B.rect(-34, -22, 36, 14, 0.1, C.pave)
  B.rect(-30, -21, -3, -11, 0.14, C.grass)
  B.rect(3, -21, 30, -11, 0.14, C.grass)
  // ala principal: térreo de vidro, pavimento superior fechado com rasgos
  B.box(-30, 0, -10, 12, 0.5, 9, C.white)
  walls(G, -29.6, 0.5, -9.6, 11.6, 4, 8.6, C.glass)
  B.box(-30.4, 4, -10.4, 12.4, 8.2, 9.4, C.white, C.roof)
  for (let x = -28; x < 11; x += 3) G.quad([x, 5, -10.45], [x + 1.6, 5, -10.45], [x + 1.6, 7.4, -10.45], [x, 7.4, -10.45], C.glassDk, [0, 0, -1])
  // cobertura em dente de serra com painéis solares
  for (let x = -29; x < 11; x += 4) {
    B.quad([x, 8.2, -9.5], [x + 3.6, 8.2, -9.5], [x + 3.6, 9.8, 8.5], [x, 9.8, 8.5], C.solar, [0, 1, -0.3])
    B.quad([x, 8.2, 8.5], [x + 3.6, 8.2, 8.5], [x + 3.6, 9.8, 8.5], [x, 9.8, 8.5], C.white, [0, 0, 1])
  }
  // rotunda do plenário
  const cx = 23, cz = 0
  B.prism(cx, cz, 0, 0.6, 12, 28, C.white, { top: C.white })
  G.prism(cx, cz, 0.6, 4, 11, 28, C.glass)
  B.prism(cx, cz, 4, 4.8, 12.2, 28, C.white, { top: C.white })
  G.prism(cx, cz, 4.8, 8, 10, 28, C.glass)
  B.prism(cx, cz, 8, 8.8, 11, 28, C.white, { top: C.white })
  B.prism(cx, cz, 8.8, 12, 9.5, 28, C.conc, { r1: 3.5, top: C.white })
  // escadaria
  for (let s = 0; s < 4; s++) B.box(-6, 0, -12 - s * 0.6, 6, 0.5 - s * 0.12, -10, C.conc)
  for (const x of [-26, -16, 16, 28]) tree(P, x, -16, 7, 2.4)
  for (const z of [-20, -16, -12]) for (const x of [-7.5, 7.5]) palm(P, x, z, 9)
  return P
}

function praca(): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  B.rect(-22, -20, 22, 20, 0.1, C.pave)
  // quatro canteiros de grama entre os passeios em cruz
  for (const [x0, z0] of [[-21, -19], [3, -19], [-21, 3], [3, 3]] as const) {
    B.box(x0, 0, z0, x0 + 18, 0.35, z0 + 16, C.concDk, C.grass)
  }
  // chafariz central
  B.prism(0, 0, 0, 0.7, 4.5, 20, C.conc, { top: C.conc })
  B.prism(0, 0, 0.7, 0.72, 4, 20, C.water, { top: C.water })
  B.prism(0, 0, 0.7, 2.2, 0.6, 8, C.conc, { top: C.conc })
  G.prism(0, 0, 2.2, 3.6, 0.35, 8, C.water, { r1: 0.05 })
  // coreto
  const kx = -12, kz = 11
  B.prism(kx, kz, 0.35, 1.1, 3.6, 8, C.white, { top: C.paveDk })
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    B.prism(kx + Math.cos(a) * 3.1, kz + Math.sin(a) * 3.1, 1.1, 4, 0.12, 5, C.white)
  }
  B.prism(kx, kz, 4, 5.8, 4.2, 8, C.tile, { r1: 0.2 })
  // bancos
  for (const [x, z] of [[-4, -6], [4, -6], [-4, 6], [4, 6]] as const) B.box(x - 1.2, 0, z - 0.3, x + 1.2, 0.45, z + 0.3, C.trunk)
  // árvores e postes
  for (const [x, z] of [[-17, -15], [-8, -15], [8, -15], [17, -15], [17, 7], [8, 15], [17, 15], [-17, -5]] as const) tree(P, x, z, 7.5, 2.6)
  for (const [x, z] of [[-2, -12], [2, 12], [-12, 2], [12, -2]] as const) lamp(B, x, z, 4.5)
  return P
}

function torreRes(P: Parts, x: number, z: number, floors: number, wall = C.white) {
  const { body: B, glass: G } = P
  const fh = 2.9, w = 6
  B.box(x - w, 0, z - w, x + w, 1.2, z + w, C.concDk)
  for (let f = 0; f < floors; f++) {
    const y = 1.2 + f * fh
    walls(G, x - w + 0.2, y + 0.8, z - w + 0.2, x + w - 0.2, y + 2.2, z + w - 0.2, C.glassDk)
    B.box(x - w, y, z - w, x + w, y + 0.8, z + w, wall)
    B.box(x - w, y + 2.2, z - w, x + w, y + fh, z + w, wall)
    // pilares de canto entre as janelas
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(x + sx * w - 0.6 * (sx > 0 ? 1 : 0), y + 0.8, z + sz * w - 0.6 * (sz > 0 ? 1 : 0), x + sx * w + 0.6 * (sx < 0 ? 1 : 0), y + 2.2, z + sz * w + 0.6 * (sz < 0 ? 1 : 0), wall)
  }
  const top = 1.2 + floors * fh
  B.box(x - w - 0.2, top, z - w - 0.2, x + w + 0.2, top + 0.6, z + w + 0.2, wall, C.roof)
  B.box(x - 2, top + 0.6, z - 1.5, x + 2, top + 3, z + 1.5, mul(wall, 0.95), C.roof)
}

function casa(P: Parts, x: number, z: number, wall: (typeof C)[keyof typeof C]) {
  const B = P.body
  B.box(x - 3.5, 0, z - 4.5, x + 3.5, 3, z + 4.5, wall)
  // telhado de duas águas (cumeeira ao longo de Z)
  B.quad([x - 3.9, 3, z - 4.8], [x, 4.6, z - 4.8], [x, 4.6, z + 4.8], [x - 3.9, 3, z + 4.8], C.tile, [-1, 1, 0])
  B.quad([x + 3.9, 3, z - 4.8], [x, 4.6, z - 4.8], [x, 4.6, z + 4.8], [x + 3.9, 3, z + 4.8], C.tile, [1, 1, 0])
  B.quad([x - 3.5, 3, z - 4.5], [x + 3.5, 3, z - 4.5], [x, 4.5, z - 4.5], [x, 4.5, z - 4.5], wall, [0, 0, -1])
  B.quad([x - 3.5, 3, z + 4.5], [x + 3.5, 3, z + 4.5], [x, 4.5, z + 4.5], [x, 4.5, z + 4.5], wall, [0, 0, 1])
  P.glass.quad([x - 1.6, 0.9, z - 4.52], [x - 0.2, 0.9, z - 4.52], [x - 0.2, 2.2, z - 4.52], [x - 1.6, 2.2, z - 4.52], C.glassDk, [0, 0, -1])
  B.quad([x + 0.6, 0, z - 4.52], [x + 1.8, 0, z - 4.52], [x + 1.8, 2.2, z - 4.52], [x + 0.6, 2.2, z - 4.52], C.trunk, [0, 0, -1])
}

function bairros(): Parts {
  const P = parts()
  const B = P.body
  B.rect(-30, -24, 30, 24, 0.08, C.grassDk)
  B.rect(-30, -24, 30, -16, 0.1, C.pave)
  torreRes(P, -18, 10, 12)
  torreRes(P, 0, 14, 14, [0.93, 0.9, 0.84])
  torreRes(P, 18, 8, 10)
  torreRes(P, 10, -6, 8, [0.9, 0.88, 0.85])
  const walls4 = [C.white, C.yellow, [0.85, 0.6, 0.55] as const, [0.7, 0.8, 0.86] as const]
  for (let k = 0; k < 4; k++) casa(P, -26 + k * 8.4, -10, walls4[k] as (typeof C)[keyof typeof C])
  for (const x of [-28, -10, 6, 26]) tree(P, x, -20, 6, 2)
  return P
}

export const BUILDERS: Record<BuildingId, () => Parts> = {
  prefeitura,
  hospital,
  escola,
  legislativo,
  praca,
  bairros,
  ...MORE_BUILDERS,
}
