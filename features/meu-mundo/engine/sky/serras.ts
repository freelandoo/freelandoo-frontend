// features/meu-mundo/engine/sky/serras.ts — ANEL DE SERRAS NO HORIZONTE (02/12, pedido do Alex: "sombras de
// montanhas, como se tivessem montanhas cercando"). Bairro, centro e Domínios.
//
// Como no horizonte do vídeo de referência: 3 CAMADAS, uma atrás da outra, cada uma mais puxada para a cor da
// bruma (perspectiva de ar) — perto quase sombra, com a borda do topo pegando a luz; meio a 50%; longe quase
// céu. Baixas (perto ≤ ~8° de elevação) e com VÃOS: o céu aparece entre elas (a 1ª leva de céu com paisagem
// pintada virou "paredão" e foi reprovada — aqui as serras ficam longe, baixas e na cor do ar).
//
//  • PERTO: maciços POR CAMPO DE DISTÂNCIA (`cena-codigo/sdf.ts`, a técnica da árvore da Floresta): picos
//    elipsoides unidos por `smin`, sulcos de erosão e crista por ruído; 6 moldes guardados, cada maciço é uma
//    cópia girada/escalada. Só a metade da frente (a de trás nunca aparece).
//  • MEIO e LONGE: faixa contínua com a crista por ruído "ridged" no círculo (fecha sem emenda), facetas
//    claras/escuras pela inclinação.
//
// Presa à câmera como a cúpula do céu (`infiniteDistance`): sempre no horizonte, sem névoa (a bruma vem pintada
// na cor), raio um pouco menor que o da cúpula. A COR é repintada por `pintar` (névoa, corpo, borda, neve): a
// cidade chama a cada mudança de hora; o Domínio uma vez.

import type { Scene } from "@babylonjs/core/scene"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase"
import type { Material } from "@babylonjs/core/Materials/material"
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines"
import { noise } from "../cena-codigo/kit"
import { ao, normais, relax, ruido, sdEllipsoid, simplificar, smax, smin, surfaceNets, type Field, type Malha } from "../cena-codigo/sdf"

type C3 = readonly [number, number, number]

export interface SerrasCor {
  /** cor da névoa/bruma no horizonte (a do jogo naquele momento) */
  haze: C3
  /** corpo da serra de perto (a "sombra") */
  base: C3
  /** borda do topo que pega a luz (sol, lua) */
  rim: C3
  /** neve nos picos (Gelo, Floresta ao luar) — omitir = sem */
  neve?: C3
}

export interface SerrasPerfil {
  /** elevação máxima do pico (graus) por camada: perto, meio, longe */
  elev: [number, number, number]
  /** quanto cada camada puxa para a bruma (0–1) */
  ar: [number, number, number]
  /** maciços na camada de perto */
  macicos: number
  /** fração do círculo sem serra (vãos) */
  vao: number
  /** onde a neve começa (0–1 da altura local; > 1 = sem neve) */
  neveDe: number
}

const PERFIL: SerrasPerfil = { elev: [7.5, 5.5, 3.6], ar: [0.16, 0.48, 0.74], macicos: 11, vao: 0.22, neveDe: 0.8 }
const CAMADA_R = [0.84, 0.91, 0.975] as const

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// ── molde do maciço (coordenadas locais: x −1…1 largura, y 0…1 altura, z ≤ 0 = frente, virada para o centro) ──
interface Molde {
  p: Float32Array
  i: Uint32Array
  tom: Float32Array
}
const MOLDES = new Map<number, Molde>()

function moldeMacico(v: number): Molde {
  const pronto = MOLDES.get(v)
  if (pronto) return pronto
  const r = (q: number) => noise(v * 13.1 + q * 7.7, q * 3.3, v * 0.7)
  const picos: { x: number; h: number; w: number }[] = []
  const n = 3 + Math.floor(r(1) * 2.99)
  for (let k = 0; k < n; k++) {
    const x = -0.75 + (1.5 * (k + 0.5)) / n + (r(10 + k) - 0.5) * 0.3
    const centro = 1 - Math.abs(x) * 0.6
    picos.push({ x, h: (0.45 + r(20 + k) * 0.55) * centro, w: 0.28 + r(30 + k) * 0.22 })
  }
  // o pico mais alto chega a 1
  const hMax = Math.max(...picos.map((p) => p.h))
  for (const p of picos) p.h /= hMax
  const f: Field = (x, y, z) => {
    let d = Infinity
    for (const p of picos) {
      const e = sdEllipsoid(x - p.x, y, z, p.w, p.h, 0.32)
      d = d === Infinity ? e : smin(d, e, 0.14)
    }
    if (d < 0.12 && d > -0.12) {
      // crista e sulcos de erosão (descem do topo); mais fortes no alto
      const sulco = Math.abs(Math.sin(x * 17 + ruido(x * 3, y * 2, v) * 4)) * 0.035 * clamp01(y * 1.6)
      d += sulco + ruido(x * 6 + v, y * 6, z * 6) * 0.03 + ruido(x * 14, y * 14 + v, z * 14) * 0.012
    }
    d = smax(d, z, 0.02) // só a frente
    return smax(d, -y - 0.06, 0.02) // pé enterrado abaixo do horizonte
  }
  const passo = 0.022
  let m: Malha = relax(surfaceNets(f, [-1.15, -0.1, -0.42], [1.15, 1.08, 0.06], passo), 1, 0.3)
  m = simplificar(m, 340)
  m.n = normais(f, m.p, passo * 0.5)
  // tom: luz de cima/esquerda/frente + oclusão do campo (vales escuros)
  const L = [-0.45, 0.75, -0.5]
  const ll = Math.hypot(L[0], L[1], L[2])
  const tom = new Float32Array(m.p.length / 3)
  for (let k = 0; k < tom.length; k++) {
    const nx = m.n[k * 3], ny = m.n[k * 3 + 1], nz = m.n[k * 3 + 2]
    const lam = clamp01(((nx * L[0] + ny * L[1] + nz * L[2]) / ll) * 0.75 + 0.35)
    const o = ao(f, m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2], nx, ny, nz, 0.03, 0.9)
    tom[k] = lam * (0.45 + 0.55 * o)
  }
  const M = { p: m.p, i: m.i, tom }
  MOLDES.set(v, M)
  return M
}

/** Crista periódica (fecha no círculo) do tipo "ridged": 0…1. */
function crista(a: number, seed: number, freq: number) {
  let s = 0, amp = 0.55, f = freq, tot = 0
  for (let o = 0; o < 4; o++) {
    const n = noise(Math.cos(a) * f + seed, Math.sin(a) * f - seed, seed * 0.37 + o * 11)
    s += (1 - Math.abs(n * 2 - 1)) * amp
    tot += amp
    amp *= 0.5
    f *= 2.1
  }
  return Math.pow(s / tot, 1.6)
}

/**
 * Profundidade no fundo do buffer (logo à frente da cúpula, que fica em 0,99999): as serras ficam ATRÁS de
 * tudo que se vê, qualquer que seja o raio. Sem isso, no nível baixo (névoa até 115 m, serra de perto a ~90 m)
 * a serra cobriria os prédios entre 90 e 115 m.
 */
class SerrasFundoPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, "MmSerrasFundo", 300, { MMSERRASFUNDO: false })
    this._enable(true)
  }
  getClassName() {
    return "MmSerrasFundoPlugin"
  }
  prepareDefines(defines: MaterialDefines) {
    defines["MMSERRASFUNDO"] = true
  }
  getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    return shaderType === "vertex" ? {
          // faixa 0,9995…0,99998 pela distância (raio = escala da malha): as camadas e os maciços se ordenam
          // entre si, e tudo fica atrás do mundo (com minZ 0,1, só passa à frente do que está além de ~400 m)
          CUSTOM_VERTEX_MAIN_END: "gl_Position.z = gl_Position.w * (0.9995 + 0.00048 * clamp(gl_Position.w / (length(finalWorld[0].xyz) * 1.05), 0.0, 1.0));",
        } : null
  }
}

export class Serras {
  readonly mesh: Mesh
  private readonly mat: StandardMaterial
  /** por vértice: camada (0 perto, 1 meio, 2 longe), tom (0–1), altura local (0 pé … 1 topo) */
  private readonly camada: Uint8Array
  private readonly tom: Float32Array
  private readonly alt: Float32Array
  private readonly cores: Float32Array
  private readonly perfil: SerrasPerfil

  constructor(scene: Scene, o: { radius: number; seed?: number; perfil?: Partial<SerrasPerfil>; name?: string }) {
    const P = (this.perfil = { ...PERFIL, ...o.perfil })
    const seed = o.seed ?? 7
    const pos: number[] = [], cam: number[] = [], tom: number[] = [], alt: number[] = [], idx: number[] = []
    const rr = (q: number) => noise(seed * 3.1 + q * 1.37, seed * 0.5, q * 0.71)

    // ── vãos: setores sem serra (o céu aparece) ──
    const vaos: [number, number][] = []
    const nv = 3
    for (let k = 0; k < nv; k++) {
      const c = (k / nv) * Math.PI * 2 + rr(100 + k) * 1.4
      vaos.push([c, ((P.vao * Math.PI * 2) / nv) * (0.6 + rr(110 + k) * 0.8) * 0.5])
    }
    const noVao = (a: number, folga = 0) => {
      let m = 1
      for (const [c, w] of vaos) {
        const d = Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)))
        m = Math.min(m, smooth(w * 0.55, w + folga, d))
      }
      return m
    }

    // ── camadas de faixa (meio e longe) ──
    for (const L of [2, 1] as const) {
      const R = CAMADA_R[L]
      const el = Math.tan((P.elev[L] * Math.PI) / 180)
      const N = 240
      const base = pos.length / 3
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2
        const h = el * (0.25 + 0.75 * crista(a, seed + L * 17, L === 2 ? 1.6 : 2.3)) * (0.35 + 0.65 * noVao(a, 0.3))
        const h2 = el * (0.25 + 0.75 * crista(a + 0.004, seed + L * 17, L === 2 ? 1.6 : 2.3)) * (0.35 + 0.65 * noVao(a + 0.004, 0.3))
        const lado = clamp01(0.5 + (h - h2) * 600) // face virada para a luz (facetas)
        const cx = Math.cos(a) * R, cz = Math.sin(a) * R
        for (const [y, t, al] of [[-0.03, 0.4, 0], [h * 0.55, 0.35 + lado * 0.3, 0.55], [h, 0.45 + lado * 0.5, 1]] as const) {
          pos.push(cx, y, cz)
          cam.push(L)
          tom.push(t)
          alt.push(al)
        }
      }
      for (let i = 0; i < N; i++) {
        const a0 = base + i * 3, b0 = base + (i + 1) * 3
        for (let r = 0; r < 2; r++) idx.push(a0 + r, b0 + r, b0 + r + 1, a0 + r, b0 + r + 1, a0 + r + 1)
      }
    }

    // ── camada de perto: maciços por campo ──
    const R0 = CAMADA_R[0]
    const el0 = Math.tan((P.elev[0] * Math.PI) / 180)
    for (let k = 0; k < P.macicos; k++) {
      const a = (k / P.macicos) * Math.PI * 2 + (rr(200 + k) - 0.5) * 0.35
      const m = noVao(a)
      if (m < 0.35) continue
      const M = moldeMacico((Math.floor(rr(210 + k) * 997) % 6) + 1)
      const meiaLarg = (0.22 + rr(220 + k) * 0.16) * R0 // em radianos × R (arco)
      const h = el0 * (0.55 + rr(230 + k) * 0.45) * m * R0
      const prof = 0.05 * R0
      // frente (−z local) aponta para o centro
      const espelho = rr(240 + k) < 0.5 ? -1 : 1
      const base = pos.length / 3
      for (let q = 0; q < M.tom.length; q++) {
        const lx = M.p[q * 3] * espelho, ly = M.p[q * 3 + 1], lz = M.p[q * 3 + 2]
        const rad = R0 + lz * prof // z ≤ 0 (a frente) → mais perto do centro
        // dobra a largura no arco (o maciço acompanha o círculo)
        const ang = a + (lx * meiaLarg) / R0
        pos.push(Math.cos(ang) * rad, ly * h - 0.03 * (1 - clamp01(ly * 4)), Math.sin(ang) * rad)
        cam.push(0)
        tom.push(M.tom[q])
        alt.push(clamp01(ly))
      }
      for (let q = 0; q < M.i.length; q += 3) {
        // o espelho inverte o enrolamento (material sem descarte de face: só por ordem)
        if (espelho < 0) idx.push(base + M.i[q], base + M.i[q + 2], base + M.i[q + 1])
        else idx.push(base + M.i[q], base + M.i[q + 1], base + M.i[q + 2])
      }
    }

    this.camada = Uint8Array.from(cam)
    this.tom = Float32Array.from(tom)
    this.alt = Float32Array.from(alt)
    this.cores = new Float32Array(this.tom.length * 4)
    const vd = new VertexData()
    vd.positions = pos
    vd.indices = idx
    vd.colors = this.cores
    this.mesh = new Mesh(o.name ?? "mm-serras", scene)
    vd.applyToMesh(this.mesh, true)
    const mat = (this.mat = new StandardMaterial((o.name ?? "mm-serras") + "-mat", scene))
    mat.disableLighting = true
    mat.emissiveColor = new Color3(1, 1, 1)
    mat.diffuseColor = new Color3(0, 0, 0)
    mat.specularColor = new Color3(0, 0, 0)
    mat.fogEnabled = false
    mat.backFaceCulling = false
    new SerrasFundoPlugin(mat)
    this.mesh.material = mat
    this.mesh.isPickable = false
    this.mesh.infiniteDistance = true
    this.mesh.applyFog = false
    this.mesh.alwaysSelectAsActiveMesh = true
    this.mesh.scaling.setAll(o.radius)
  }

  /** Triângulos do anel (para a medida). */
  get tris() {
    return (this.mesh.getTotalIndices() / 3) | 0
  }

  /** Repinta: perspectiva de ar por camada, pé dissolvido na bruma, borda clara no topo, neve. */
  pintar(c: SerrasCor) {
    const { haze, base, rim, neve } = c
    const P = this.perfil
    const out = this.cores
    for (let k = 0; k < this.tom.length; k++) {
      const L = this.camada[k], t = this.tom[k], al = this.alt[k]
      // corpo: sombra → meio pelo tom; borda do topo clareia para a cor da luz
      const corpo = 0.55 + 0.6 * t
      const borda = smooth(0.62, 1, al) * smooth(0.45, 0.85, t) * (L === 0 ? 0.55 : 0.35)
      let r = base[0] * corpo, g = base[1] * corpo, b = base[2] * corpo
      r += (rim[0] - r) * borda; g += (rim[1] - g) * borda; b += (rim[2] - b) * borda
      if (neve && L < 2) {
        const nv = smooth(P.neveDe, P.neveDe + 0.12, al + (t - 0.5) * 0.25) * (0.55 + 0.45 * t)
        r += (neve[0] - r) * nv; g += (neve[1] - g) * nv; b += (neve[2] - b) * nv
      }
      // ar: a camada puxa para a bruma, e o pé some nela (sem linha entre chão e serra)
      const ar = P.ar[L]
      const pe = 1 - smooth(0, 0.5, al)
      const m = clamp01(ar + pe * (1 - ar) * 0.92)
      out[k * 4] = r + (haze[0] - r) * m
      out[k * 4 + 1] = g + (haze[1] - g) * m
      out[k * 4 + 2] = b + (haze[2] - b) * m
      out[k * 4 + 3] = 1
    }
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, out)
  }

  setRadius(r: number) {
    this.mesh.scaling.setAll(r)
  }

  setEnabled(v: boolean) {
    this.mesh.setEnabled(v)
  }

  dispose() {
    this.mesh.dispose()
    this.mat.dispose()
  }
}
