// Os 5 níveis visuais dos prédios (fatia B7). A geometria do prédio não muda;
// o nível acende peças instanciadas em volta dele e troca o acabamento:
//   1 = abandonado: fachada gasta escura, tapume, entulho e andaime;
//   2 = em obra: fachada um pouco gasta, andaime e guindaste;
//   3 = normal;
//   4 = bem cuidado: canteiros de flores e árvores a mais;
//   5 = exemplar: tudo do 4, mais palmeiras.
// Mais nível = mais carros no estacionamento (trânsito decorativo).

import type { BuildingId } from "../types"
import { Geo, type RGB } from "../scene/geo"
import type { Prop } from "./props"

const STEEL: RGB = [0.6, 0.62, 0.64]
const ORANGE: RGB = [0.95, 0.45, 0.12]
const YELLOW: RGB = [0.96, 0.74, 0.12]

/** Tapume de obra: placa 2,4 × 2,2 m, branca com faixa laranja. */
export function tapumeGeo(): Geo {
  const g = new Geo()
  g.box(-1.2, 0, -0.04, 1.2, 1.5, 0.04, [0.95, 0.95, 0.93])
  g.box(-1.2, 1.5, -0.04, 1.2, 2.2, 0.04, ORANGE)
  g.box(-1.2, 0, -0.3, -1.1, 0.12, 0.3, STEEL)
  return g
}

/** Andaime: torre de tubos 2,4 × 1,2 × 10 m com pranchas a cada 2 m (escala em Y). */
export function andaimeGeo(): Geo {
  const g = new Geo()
  for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) g.box(x - 0.05, 0, z - 0.05, x + 0.05, 10, z + 0.05, STEEL)
  for (let y = 2; y <= 10; y += 2) {
    g.box(-1.25, y - 0.06, -0.6, 1.25, y, 0.6, [0.62, 0.5, 0.34])
    g.box(-1.2, y + 0.9, -0.62, 1.2, y + 0.96, -0.56, ORANGE)
  }
  // diagonal
  g.quad([-1.2, 0, -0.62], [-1.1, 0, -0.62], [1.2, 2, -0.62], [1.1, 2, -0.62], STEEL, [0, 0, -1])
  return g
}

/** Monte de entulho (cerca de 3 m de largura). */
export function entulhoGeo(): Geo {
  const g = new Geo()
  g.prism(0, 0, 0, 1.1, 1.6, 7, [0.55, 0.5, 0.45], { r1: 0.35, top: [0.5, 0.46, 0.42] })
  g.box(0.9, 0, -0.4, 1.9, 0.5, 0.3, [0.66, 0.3, 0.22])
  g.box(-1.9, 0, 0.2, -1.1, 0.35, 0.9, [0.78, 0.76, 0.72])
  return g
}

/** Canteiro de flores 3 × 1,2 m com borda de concreto. */
export function florGeo(): Geo {
  const g = new Geo()
  g.box(-1.5, 0, -0.6, 1.5, 0.4, 0.6, [0.8, 0.79, 0.76], [0.3, 0.45, 0.2])
  const cols: RGB[] = [[0.9, 0.2, 0.25], [0.98, 0.8, 0.2], [0.95, 0.5, 0.7], [0.98, 0.98, 0.95]]
  let k = 0
  for (let x = -1.3; x < 1.3; x += 0.42) for (const z of [-0.3, 0.15]) g.box(x, 0.4, z, x + 0.3, 0.62, z + 0.3, cols[k++ % cols.length])
  return g
}

/** Guindaste de torre amarelo (~28 m). */
export function guindasteGeo(): Geo {
  const g = new Geo()
  g.box(-1.5, 0, -1.5, 1.5, 0.8, 1.5, [0.55, 0.55, 0.55])
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) g.box(x - 0.1, 0.8, z - 0.1, x + 0.1, 27, z + 0.1, YELLOW)
  for (let y = 2; y < 27; y += 2.5) g.box(-0.7, y, -0.7, 0.7, y + 0.15, 0.7, YELLOW)
  g.box(-0.9, 27, -0.9, 0.9, 28.6, 0.9, [0.95, 0.95, 0.93])
  g.box(-8, 28.6, -0.4, 22, 29.4, 0.4, YELLOW) // lança
  g.box(-8, 26.8, -0.8, -5, 28.6, 0.8, [0.5, 0.5, 0.5]) // contrapeso
  g.box(17, 20, -0.04, 17.08, 28.6, 0.04, [0.2, 0.2, 0.2]) // cabo
  return g
}

/** Fachada principal (espaço local): linha z, faixa em X e altura do andaime (0 = sem andaime). */
const FACADE: Record<BuildingId, { z: number; x0: number; x1: number; h: number }> = {
  prefeitura: { z: -4.6, x0: -14, x1: 14, h: 6 },
  hospital: { z: -10, x0: -28, x1: 28, h: 19 },
  escola: { z: 1.2, x0: -21, x1: 5, h: 11 },
  legislativo: { z: -11, x0: -29, x1: 11, h: 8 },
  praca: { z: -20.5, x0: -20, x1: 20, h: 0 },
  bairros: { z: -12.4, x0: 4.5, x1: 15.5, h: 24 },
  polo_industrial: { z: -14.6, x0: -35, x1: 3, h: 9 },
  centro_comercial: { z: -12.6, x0: -30, x1: 30, h: 5.5 },
  imprensa: { z: -9.2, x0: -21, x1: 3, h: 21 },
  fiscalizacao: { z: -9, x0: -19, x1: 19, h: 5 },
  transporte: { z: -31, x0: -37, x1: -21, h: 7 },
  seguranca: { z: -7, x0: -23, x1: 9, h: 11 },
  saneamento: { z: -22, x0: -30, x1: 8, h: 0 },
  rural: { z: -6.6, x0: 7, x1: 21, h: 7 },
  residencia: { z: -10, x0: -17, x1: 17, h: 4 },
}

type DecorProp = Prop & { lv: [number, number] }

/** Peças de nível de um prédio, no espaço local do lote (`w`,`d` = tamanho do lote). */
export function levelDecor(id: BuildingId, w: number, d: number): DecorProp[] {
  const f = FACADE[id]
  const out: DecorProp[] = []
  const span = f.x1 - f.x0
  const along = (step: number, cap: number) => {
    const n = Math.max(1, Math.min(cap, Math.floor(span / step)))
    const x0 = (f.x0 + f.x1) / 2 - ((n - 1) * step) / 2
    return Array.from({ length: n }, (_, i) => x0 + i * step)
  }
  // 1: tapume na frente e entulho
  for (const x of along(2.4, 14)) out.push({ k: "tapume", x, z: f.z - 3, lv: [1, 1] })
  out.push({ k: "entulho", x: f.x0 + 2, z: f.z - 6, rot: 0.4, lv: [1, 1] })
  out.push({ k: "entulho", x: f.x1 - 3, z: f.z - 5.5, rot: 2.1, s: 0.8, lv: [1, 1] })
  out.push({ k: "entulho", x: (f.x0 + f.x1) / 2, z: f.z - 7, rot: 1.2, s: 0.7, lv: [1, 2] })
  // 1–2: andaime na fachada; 2: guindaste
  if (f.h > 0) {
    for (const x of along(2.6, 8)) out.push({ k: "andaime", x, z: f.z - 0.8, s: [1, f.h / 10, 1], lv: [1, 2] })
    out.push({ k: "guindaste", x: f.x1 + 4, z: f.z + 5, rot: 0.6, s: Math.max(0.6, Math.min(1.3, f.h / 16)), lv: [2, 2] })
  }
  // 4–5: canteiros na frente e árvores nos cantos do lote; 5: palmeiras
  for (const x of along(6, 6)) out.push({ k: "flor", x, z: f.z - 2.6, lv: [4, 5] })
  const hw = w / 2 - 2.5, hd = d / 2 - 2.5
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, hd]] as const) out.push({ k: "arvore", x, z, rot: x + z, s: 0.95, lv: [4, 5] })
  for (const [x, z] of [[-hw + 4, -hd], [hw - 4, -hd], [-hw, 0], [hw, 0]] as const) out.push({ k: "palmeira", x, z, rot: x - z, s: 1.05, lv: [5, 5] })
  return out
}

/** Carro do estacionamento: em que nível ele aparece (1 = sempre). */
export const carMinLevel = (i: number) => [1, 2, 3, 4, 1, 3, 2, 4, 1, 5][i % 10]
