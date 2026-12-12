// Bens cosméticos da residência (B10): cada bem comprado aparece na casa.
// Só aparência; nada aqui mexe em nota, orçamento ou voto.
// Espaço local do lote da residência (60 × 54 m), fachada para −Z, como em
// buildings/more.ts → residencia(): casa em x −19..19, z −9,5..13; volume de
// cima em x −8..16, z −4..10, laje a 7,6 m.

import { Geo, type RGB } from "../scene/geo"
import { C, parts, walls, type Parts } from "./kit"
import { florGeo } from "./decor"

const WOOD: RGB = [0.56, 0.38, 0.23]
const DECK: RGB = [0.66, 0.5, 0.36]
const STEEL: RGB = [0.72, 0.74, 0.76]
const TERRA: RGB = [0.78, 0.42, 0.28]

let FLOR: Geo | null = null

export const COSMETIC_KEYS = ["jardim", "varanda", "biblioteca", "painel_solar", "piscina", "atelie", "observatorio", "fachada"] as const

export function residenceCosmetics(owned: readonly string[]): Parts {
  const P = parts()
  const { body: B, glass: G } = P
  const has = (k: string) => owned.includes(k)

  if (has("jardim")) {
    // canteiros dos dois lados do caminho de entrada e sebe baixa no muro
    FLOR ??= florGeo()
    for (const z of [-24, -20, -16, -12]) {
      B.append(FLOR, -7.5, 0.08, z)
      B.append(FLOR, 7.5, 0.08, z)
    }
    for (const [x0, x1] of [[-29, -5], [5, 29]] as const) B.box(x0, 0.08, -26.6, x1, 1.0, -25.6, C.leaf, [0.32, 0.56, 0.26])
  }

  if (has("piscina")) {
    // deque, piscina com borda, espreguiçadeiras e guarda-sol
    B.rect(-17, 13.5, 10, 23, 0.12, DECK)
    B.box(-15.2, 0.12, 14.8, 4.2, 0.22, 21.6, C.white)
    B.rect(-14.6, 15.3, 3.6, 21.1, 0.24, C.water)
    for (const x of [5.5, 7.5]) {
      B.box(x, 0.12, 15, x + 1, 0.45, 17.2, C.white)
      B.box(x, 0.45, 16.6, x + 1, 0.85, 17.2, C.white)
    }
    B.prism(8.5, 19.5, 0.12, 2.6, 0.06, 6, STEEL)
    B.prism(8.5, 19.5, 2.3, 2.75, 1.6, 8, C.red, { r1: 0.15, top: C.red })
  }

  if (has("varanda")) {
    // terraço sobre o térreo: guarda-corpo de vidro e pérgola de madeira
    for (let x = -18.6; x <= -8.4; x += 2.04) B.prism(x, -9.2, 4.2, 5.3, 0.05, 4, STEEL)
    G.box(-18.7, 4.2, -9.27, -8.3, 5.25, -9.17, C.glass)
    B.box(-18.7, 5.25, -9.3, -8.3, 5.33, -9.14, STEEL)
    for (const x of [-18.4, -8.6]) for (const z of [-8.8, -4.6]) B.prism(x, z, 4.2, 7.2, 0.12, 4, WOOD)
    for (let x = -18.4; x <= -8.5; x += 0.9) B.box(x - 0.07, 7.2, -9.2, x + 0.07, 7.42, -4.2, WOOD)
    B.box(-18.6, 7.0, -9, -8.4, 7.2, -8.6, WOOD)
    B.box(-18.6, 7.0, -4.8, -8.4, 7.2, -4.4, WOOD)
  }

  if (has("biblioteca")) {
    // anexo à esquerda: volume branco com janelas altas e estreitas
    B.box(-29, 0.08, -7, -20.5, 4.8, 5, C.white, C.roof)
    B.box(-29.3, 4.8, -7.3, -20.2, 5.2, 5.3, C.white, C.roof)
    for (let z = -6; z <= 3.5; z += 1.5) G.box(-29.05, 0.8, z, -28.95, 4.3, z + 0.6, C.glassDk)
    for (let x = -28; x <= -22; x += 1.5) G.box(x, 0.8, -7.05, x + 0.6, 4.3, -6.95, C.glassDk)
    B.box(-20.5, 0.08, -2, -19, 3.4, 1, C.white)
  }

  if (has("atelie")) {
    // pavilhão de vidro no jardim da direita, laje fina branca
    B.box(18, 0.08, -8, 28, 0.35, 1, C.pave)
    walls(G, 18.4, 0.35, -7.6, 27.6, 3.4, 0.6, C.glass)
    B.box(17.6, 3.4, -8.4, 28.4, 3.75, 1.4, C.white, C.roof)
    for (const [x, z] of [[18.4, -7.6], [27.6, -7.6], [18.4, 0.6], [27.6, 0.6]] as const) B.prism(x, z, 0.35, 3.4, 0.1, 4, C.white)
    // cavalete e tela à vista
    B.box(21, 0.35, -5, 21.12, 2.2, -4.88, WOOD)
    B.box(20.4, 1.3, -5.1, 21.7, 2.3, -5.02, [0.95, 0.86, 0.55])
  }

  if (has("painel_solar")) {
    // fileiras de painéis inclinados sobre a laje de cima
    for (let z = -2.5; z <= 7.5; z += 2.5)
      for (let x = -6.5; x <= 12.5; x += 3.2) {
        // deixa livre a volta da cúpula do observatório (centro em x −5, z 4)
        if (has("observatorio") && x < -1 && z > 0 && z < 7.5) continue
        B.quad([x, 7.75, z], [x + 2.9, 7.75, z], [x + 2.9, 8.55, z + 1.7], [x, 8.55, z + 1.7], C.solar, [0, 1, -0.4])
        B.box(x + 0.2, 7.6, z + 1.5, x + 0.35, 8.55, z + 1.65, STEEL)
        B.box(x + 2.55, 7.6, z + 1.5, x + 2.7, 8.55, z + 1.65, STEEL)
      }
  }

  if (has("observatorio")) {
    // torreta cilíndrica com cúpula prateada e fresta escura
    B.prism(-5, 4, 7.6, 9.4, 2.3, 16, C.white)
    B.prism(-5, 4, 9.4, 10.5, 2.4, 16, [0.82, 0.84, 0.86], { r1: 1.9 })
    B.prism(-5, 4, 10.5, 11.3, 1.9, 16, [0.84, 0.86, 0.88], { r1: 1.1 })
    B.prism(-5, 4, 11.3, 11.7, 1.1, 16, [0.86, 0.88, 0.9], { r1: 0.2, top: [0.86, 0.88, 0.9] })
    B.box(-5.35, 9.6, 1.5, -4.65, 11.5, 2.2, [0.12, 0.13, 0.16])
  }

  if (has("fachada")) {
    // brises verticais de madeira na fachada de cima e parede de destaque no térreo
    for (let x = -7.6; x <= 15.6; x += 0.8) B.box(x, 4.3, -4.7, x + 0.22, 7.5, -4.45, WOOD)
    B.box(-14.6, 0.5, -6.6, -11.6, 3.6, -6.2, TERRA)
    B.box(7.4, 0.5, -6.6, 10.4, 3.6, -6.2, TERRA)
  }
  return P
}
