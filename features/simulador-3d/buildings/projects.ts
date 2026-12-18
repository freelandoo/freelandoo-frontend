// Projeto de empresa ganho no mercado (B8), desenhado pela fase em que está:
//   contratado/licenciamento = terreno demarcado com estacas, fita e placa;
//   obra = tapume em volta, estrutura de aço subindo com o progresso e guindaste;
//   rampa = prédio pronto, poucos carros; operacao = prédio pronto e pátio cheio.
// Espaço local do lote (36 × 56 m), fachada para −Z, como os outros prédios.

import type { MarketProjectWon } from "../types"
import { Geo, rng, type RGB } from "../scene/geo"
import { C, parts, walls, type Parts } from "./kit"
import { shed } from "./more"
import { carGeo, CAR_COLORS } from "./props"
import { guindasteGeo, tapumeGeo } from "./decor"

const ORANGE: RGB = [0.95, 0.45, 0.12]
const STEEL: RGB = [0.58, 0.6, 0.63]
const NAVY: RGB = [0.13, 0.22, 0.42]

let CAR: Geo | null = null
let CRANE: Geo | null = null
let FENCE: Geo | null = null

function cars(g: Geo, z0: number, n: number, seed: number) {
  CAR ??= carGeo()
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const x = -15 + (i % 11) * 2.8, z = z0 + Math.floor(i / 11) * 6
    g.append(CAR, x, 0.06, z, CAR_COLORS[Math.floor(r() * CAR_COLORS.length)], Math.PI / 2)
  }
}

export function projectParts(p: Pick<MarketProjectWon, "building" | "phase" | "progress" | "id">): Parts {
  const P = parts()
  const B = P.body
  const industrial = p.building === "polo_industrial"
  const seed = [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)
  B.rect(-18, -28, 18, 28, 0.06, p.phase === "contratado" || p.phase === "licenciamento" ? [0.5, 0.42, 0.32] : C.paveDk)
  // placa da obra com a cor do projeto
  B.prism(-14, -26, 0, 3, 0.08, 4, C.white)
  B.prism(-9, -26, 0, 3, 0.08, 4, C.white)
  B.box(-14.2, 3, -26.1, -8.8, 5.6, -25.9, industrial ? NAVY : C.green)
  B.box(-13.8, 4.8, -26.15, -9.2, 5.2, -26.1, C.yellow)

  if (p.phase === "contratado" || p.phase === "licenciamento") {
    // estacas e fita de demarcação
    for (let x = -16; x <= 16; x += 4) for (const z of [-24, 24]) B.prism(x, z, 0, 1.2, 0.06, 4, ORANGE)
    for (let z = -24; z <= 24; z += 4) for (const x of [-16, 16]) B.prism(x, z, 0, 1.2, 0.06, 4, ORANGE)
    for (const z of [-24, 24]) B.box(-16, 1.05, z - 0.02, 16, 1.12, z + 0.02, ORANGE)
    for (const x of [-16, 16]) B.box(x - 0.02, 1.05, -24, x + 0.02, 1.12, 24, ORANGE)
    // máquina de topografia/terraplenagem
    B.box(-2, 0, 2, 2, 1.6, 6, C.yellow)
    B.box(-1.4, 1.6, 2.6, 1.4, 2.8, 4.6, C.yellow)
    return P
  }
  if (p.phase === "obra") {
    FENCE ??= tapumeGeo()
    for (let x = -15.6; x <= 15.6; x += 2.4) B.append(FENCE, x, 0, -25)
    const f = Math.max(0.15, Math.min(1, p.progress))
    const h = (industrial ? 10 : 9) * f
    // pilares e vigas de aço até a altura do progresso
    for (let x = -14; x <= 14; x += 4) for (let z = -12; z <= 18; z += 6) B.box(x - 0.18, 0, z - 0.18, x + 0.18, h, z + 0.18, STEEL)
    for (let y = 3; y <= h; y += 3) {
      for (let z = -12; z <= 18; z += 6) B.box(-14, y - 0.2, z - 0.12, 14, y, z + 0.12, STEEL)
      for (let x = -14; x <= 14; x += 4) B.box(x - 0.12, y - 0.2, -12, x + 0.12, y, 18, STEEL)
    }
    B.rect(-14, -12, 14, 18, 0.1, C.conc) // laje do térreo
    CRANE ??= guindasteGeo()
    B.append(CRANE, 16, 0, 22)
    B.box(-12, 0, -22, -6, 1.4, -18, [0.55, 0.5, 0.45]) // monte de areia/brita
    return P
  }
  // pronto: galpão (indústria) ou loja grande (comércio)
  if (industrial) {
    shed(P, -15, -10, 15, 22, 10)
    B.box(-15.2, 7, -10.6, 15.2, 8.4, -10.1, NAVY)
  } else {
    B.box(-15, 0, -6, 15, 9, 22, C.white, C.roof)
    walls(P.glass, -13, 0.4, -6.4, 13, 5, -6.1, C.glass)
    B.box(-14, 5.6, -6.6, 14, 8.2, -6, C.green)
    B.box(-6, 8.2, -6.7, 6, 8.8, -6.5, C.yellow)
  }
  // estacionamento na frente
  B.rect(-17, -24, 17, -13, 0.07, C.asphalt)
  for (let x = -16.4; x <= 16.4; x += 2.8) B.rect(x - 0.05, -23.6, x + 0.05, -19, 0.08, C.stripe)
  cars(B, -21.3, p.phase === "operacao" ? 10 + (seed % 5) : 3, seed)
  return P
}
