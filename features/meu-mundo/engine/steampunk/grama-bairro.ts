// features/meu-mundo/engine/steampunk/grama-bairro.ts — onde nasce a GRAMA em tufos no bairro (02/12, pedido do Alex:
// "coloca em tudo onde tiver, inclusive no bairro e centro se tiver lá onde colocar").
//
// O chão do bairro é areia amarelada com tufos secos pintados na textura ("soil", pedido do Alex): a grama aqui é
// MATO VERDE MUSGO em manchas, não um tapete. Nasce só na areia: o gramado de dentro do anel (fora da praça,
// dos caminhos de paralelepípedo e das pracinhas), a faixa entre a calçada e o muro (fora dos lotes e da rua de
// saída) e um pouco além do muro. Nunca dentro de colisor (árvore, banco, poste, lanterna). O motor é o dos
// Domínios (`cena-codigo/grama.ts`): só perto da câmera, 1 chamada de desenho.
// O centro não recebe: lá tudo até as fachadas é laje (`steampunk/center.ts`, `centerGround`), não há areia.

import type { Box2 } from "../collision"
import type { FonteGrama } from "../cena-codigo/grama"
import type { Lot, NeighborhoodDims } from "../../types"

type RGB = [number, number, number]

/** VERDE MUSGO perto do chão (pedido do Alex, 02/12: "no bairro está azul, tem que estar verde musgo próximo do chão").
 *  O tufo escurece a cor (0,62 no pé → 0,86 na ponta); à noite o `world.ts` tinge contra o azul do luar. */
const MUSGO: RGB = [0.5, 0.58, 0.27]
const MUSGO_ESC: RGB = [0.42, 0.52, 0.25]

function hash(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
/** Ruído de valor 0–1, liso (manchas de mato). */
function ruido(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z)
  const fx = x - ix, fz = z - iz
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Ponto dentro do retângulo girado (centro, meia-largura, meio-fundo, giro em y) com folga. */
function dentro(x: number, z: number, cx: number, cz: number, hx: number, hz: number, rot: number, pad: number) {
  const dx = x - cx, dz = z - cz
  const c = Math.cos(rot), s = Math.sin(rot)
  const lx = dx * c - dz * s, lz = dx * s + dz * c
  return Math.abs(lx) < hx + pad && Math.abs(lz) < hz + pad
}

export function gramaDoBairro(d: NeighborhoodDims, lots: readonly Lot[], boxes: readonly Box2[], exit: { x: number; z: number } | null): FonteGrama {
  const R = d.ring, RH = d.roadHalf, SW = d.sidewalk
  const inner = d.innerWalk
  const anelFora = R + RH + SW + 0.4
  const muro = d.hedge
  const sq = d.square?.r ?? 5
  // colisores só ao alcance da grama (as casas entram pelos lotes)
  const caixas = boxes.filter((b) => b.lot === undefined)
  const naCaixa = (x: number, z: number) => caixas.some((b) => dentro(x, z, b.x, b.z, b.hx, b.hz, b.rot, 0.35))
  const peso = (x: number, z: number): number => {
    const m = Math.max(Math.abs(x), Math.abs(z))
    let zona = 0
    if (m < inner - 0.4) {
      // gramado do anel: fora da praça (paralelepípedo de 19 m), dos 4 caminhos (3 m) e das pracinhas
      if (m < 10.2 || Math.abs(x) < 2 || Math.abs(z) < 2) return 0
      if ((d.squares ?? []).some(([cx, cz]) => Math.hypot(x - cx, z - cz) < sq + 0.6)) return 0
      zona = 0.85
    } else if (m > anelFora && m < muro - 0.8) {
      // entre a calçada e o muro: fora dos lotes e da rua de saída
      if (lots.some((l) => dentro(x, z, l.position.x, l.position.z, l.width / 2, l.depth / 2, l.rotationY, 0.5))) return 0
      if (x > R && Math.abs(z - d.exitZ) < RH + 1.6 && x < d.exitEnd + 2) return 0
      zona = 1
    } else if (m > muro + 1.4 && m < muro + 34) {
      // além do muro: o mato continua (a câmera vê por cima do gradil)
      if (x > R && Math.abs(z - d.exitZ) < RH + 1.6 && x < d.exitEnd + 4) return 0
      zona = 0.9
    } else return 0
    if (exit && Math.hypot(x - exit.x, z - exit.z) < 5) return 0
    if (naCaixa(x, z)) return 0
    // manchas: tufos juntos e areia limpa entre elas
    const n = ruido(x * 0.11 + 7, z * 0.11 - 3) * 0.7 + ruido(x * 0.37, z * 0.37 + 11) * 0.3
    return zona * (0.08 + 0.72 * smooth(0.42, 0.72, n))
  }
  const cor = (x: number, z: number): RGB => {
    const t = ruido(x * 0.06 - 5, z * 0.06 + 2)
    return [MUSGO[0] + (MUSGO_ESC[0] - MUSGO[0]) * t, MUSGO[1] + (MUSGO_ESC[1] - MUSGO[1]) * t, MUSGO[2] + (MUSGO_ESC[2] - MUSGO[2]) * t]
  }
  return { name: "bairro", grama: { peso, cor, altura: 0.5 }, height: () => 0.012 }
}
