// features/meu-mundo/engine/guide-path.ts — a SETA DO GUIA no mundo (01/12, pedido do Alex).
//
// "Uma setinha brilhante, bem brilhante mesmo, com partículas, mostrando para onde
// tem que ir — e vai deixando um rastro pro personagem ir onde tem que ir."
//
// Peças (todas criadas na primeira vez que há destino; nada existe antes):
//  • a SETA: dourada, flutuando ~1,8 m à frente do personagem, apontando para o
//    próximo trecho do caminho; balança, pulsa e solta faíscas;
//  • o RASTRO: uma fita de setas de luz no chão que corre do personagem até o
//    destino (a textura anda no sentido do destino), desviando dos prédios —
//    o caminho sai de uma busca A* numa grade de 1 m sobre as caixas de colisão
//    da cena, alisada por linha de visada; refeita só quando o destino muda ou
//    o personagem sai do caminho (nunca por quadro);
//  • a FAÍSCA que percorre o rastro na frente do personagem (cometa com brilho);
//  • o FAROL no destino: coluna de luz alta com anel no chão e estrelinhas subindo.
// Tudo aditivo e sem GlowLayer; qualidade baixa = menos partículas. Visual local:
// nada vai à rede.

import type { Scene } from "@babylonjs/core/scene"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer"
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder"
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder"
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem"
import "@babylonjs/core/Particles/particleSystemComponent"
import { Constants } from "@babylonjs/core/Engines/constants"
import type { Box2 } from "./collision"
import type { QualityTier } from "./quality"
import { publishGuidePath } from "./guide-corridor"

const GOLD = new Color3(1, 0.78, 0.3)
const GOLD_HOT = new Color3(1, 0.92, 0.62)
const GREEN = new Color3(0.45, 1, 0.62)

/** Grade da busca (m) e folga em volta das caixas (m). */
const CELL = 1
const PAD = 0.55
/** Raio de chegada (m) e quanto do rastro aparece na frente (m). */
export const ARRIVE_R = 3.2
const TRAIL_MAX = 70
/** Espaço entre pontos da fita (m) e quantos cabem. */
const STEP = 0.5
const CAP = Math.ceil(TRAIL_MAX / STEP) + 4
/** Uma seta da textura a cada TILE metros; a textura anda SPEED m/s. */
const TILE = 1.4
const SPEED = 2.6
const RIBBON_W = 1.05
const RIBBON_Y = 0.08

// ── caminho (A* na grade) ────────────────────────────────────────────────────
export interface Bounds {
  x0: number
  x1: number
  z0: number
  z1: number
}
type XZ = { x: number; z: number }

/** Grade de células bloqueadas a partir das caixas (retângulos girados), com folga. */
export class NavGrid {
  readonly w: number
  readonly h: number
  readonly blocked: Uint8Array
  constructor(
    readonly b: Bounds,
    boxes: readonly Box2[],
    /** Lado da célula (m): 1 na rua; menor dentro de casa e prédio, onde o vão tem menos de 2 m. */
    readonly cell = CELL,
  ) {
    this.w = Math.max(1, Math.ceil((b.x1 - b.x0) / this.cell))
    this.h = Math.max(1, Math.ceil((b.z1 - b.z0) / this.cell))
    this.blocked = new Uint8Array(this.w * this.h)
    for (const box of boxes) {
      const reach = Math.hypot(box.hx, box.hz) + PAD
      const c = Math.cos(box.rot)
      const s = Math.sin(box.rot)
      const i0 = Math.max(0, Math.floor((box.x - reach - b.x0) / this.cell))
      const i1 = Math.min(this.w - 1, Math.floor((box.x + reach - b.x0) / this.cell))
      const j0 = Math.max(0, Math.floor((box.z - reach - b.z0) / this.cell))
      const j1 = Math.min(this.h - 1, Math.floor((box.z + reach - b.z0) / this.cell))
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const dx = b.x0 + (i + 0.5) * this.cell - box.x
          const dz = b.z0 + (j + 0.5) * this.cell - box.z
          // mesma conta do collision.ts (local da caixa)
          const lx = dx * c - dz * s
          const lz = dx * s + dz * c
          if (Math.abs(lx) <= box.hx + PAD && Math.abs(lz) <= box.hz + PAD) this.blocked[j * this.w + i] = 1
        }
    }
  }
  cellOf(p: XZ) {
    const i = Math.max(0, Math.min(this.w - 1, Math.floor((p.x - this.b.x0) / this.cell)))
    const j = Math.max(0, Math.min(this.h - 1, Math.floor((p.z - this.b.z0) / this.cell)))
    return j * this.w + i
  }
  center(k: number): XZ {
    return { x: this.b.x0 + ((k % this.w) + 0.5) * this.cell, z: this.b.z0 + (Math.floor(k / this.w) + 0.5) * this.cell }
  }
  free(k: number) {
    return this.blocked[k] === 0
  }
  /** A célula livre mais perto (anéis crescentes); -1 se não houver em 12 m. */
  nearestFree(k: number) {
    if (this.free(k)) return k
    const ci = k % this.w
    const cj = Math.floor(k / this.w)
    for (let r = 1; r <= 12; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
          const i = ci + di
          const j = cj + dj
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue
          const n = j * this.w + i
          if (this.free(n)) return n
        }
    return -1
  }
  /** Linha livre entre dois pontos (amostra a cada meia célula). */
  sight(a: XZ, b: XZ) {
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    const n = Math.max(1, Math.ceil(d / (this.cell * 0.5)))
    for (let k = 1; k < n; k++) {
      const t = k / n
      if (!this.free(this.cellOf({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }))) return false
    }
    return true
  }
}

/** G3 (18/12): o último findPath achou caminho de verdade? (false = devolveu a reta de queda). */
export const lastPath = { ok: true }

/** Caminho de `from` a `to` (polilinha alisada). Sem caminho: a reta (melhor que nada). */
export function findPath(g: NavGrid, from: XZ, to: XZ): XZ[] {
  lastPath.ok = false
  const s = g.nearestFree(g.cellOf(from))
  const e = g.nearestFree(g.cellOf(to))
  if (s < 0 || e < 0) return [from, to]
  lastPath.ok = true
  if (s === e || g.sight(from, to)) return [from, to]
  const N = g.w * g.h
  const gs = new Float32Array(N).fill(Infinity)
  const came = new Int32Array(N).fill(-1)
  const closed = new Uint8Array(N)
  const ex = e % g.w
  const ez = Math.floor(e / g.w)
  const hOf = (k: number) => {
    const dx = Math.abs((k % g.w) - ex)
    const dz = Math.abs(Math.floor(k / g.w) - ez)
    return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)
  }
  // fila de prioridade (heap binário de índices)
  const heap: number[] = []
  const f = new Float32Array(N)
  const push = (k: number) => {
    heap.push(k)
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (f[heap[p]] <= f[heap[i]]) break
      ;[heap[p], heap[i]] = [heap[i], heap[p]]
      i = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l
        if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }
  gs[s] = 0
  f[s] = hOf(s)
  push(s)
  let found = false
  let budget = 60000
  while (heap.length && budget-- > 0) {
    const k = pop()
    if (closed[k]) continue
    if (k === e) {
      found = true
      break
    }
    closed[k] = 1
    const ci = k % g.w
    const cj = Math.floor(k / g.w)
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue
        const i = ci + di
        const j = cj + dj
        if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue
        const n = j * g.w + i
        if (closed[n] || !g.free(n)) continue
        // diagonal não corta quina
        if (di && dj && (!g.free(cj * g.w + i) || !g.free(j * g.w + ci))) continue
        const cost = gs[k] + (di && dj ? 1.4142 : 1)
        if (cost < gs[n]) {
          gs[n] = cost
          came[n] = k
          f[n] = cost + hOf(n)
          push(n)
        }
      }
  }
  let end = e
  if (!found) {
    // G6: o destino fica dentro de um cerco (a fonte com bancos em volta): vai até a célula alcançada mais perto
    let best = Infinity
    for (let k = 0; k < N; k++) if (closed[k] && hOf(k) < best) {
      best = hOf(k)
      end = k
    }
    if (best * g.cell > 5) {
      lastPath.ok = false
      return [from, to]
    }
    to = g.center(end)
  }
  const cells: XZ[] = []
  for (let k = end; k !== -1; k = came[k]) cells.push(g.center(k))
  cells.reverse()
  cells[0] = from
  cells[cells.length - 1] = to
  // alisa: de cada ponto, pula para o mais longe que ainda se vê
  const out: XZ[] = [from]
  let a = 0
  while (a < cells.length - 1) {
    let b = cells.length - 1
    while (b > a + 1 && !g.sight(cells[a], cells[b])) b--
    out.push(cells[b])
    a = b
  }
  return out
}

// ── texturas ─────────────────────────────────────────────────────────────────
function tex(scene: Scene, name: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, true)
  const g = t.getContext() as CanvasRenderingContext2D
  g.clearRect(0, 0, w, h)
  draw(g)
  t.hasAlpha = true
  t.update()
  return t
}

/** A fita: duas bordas finas + uma seta ">" no meio (u = ao longo, v = atravessado). */
function chevronTexture(scene: Scene) {
  const t = tex(scene, "mm-guide-chevron", 128, 128, (g) => {
    const S = 128
    // bordas (trilhos) suaves
    for (const y of [10, S - 10]) {
      const gr = g.createLinearGradient(0, y - 7, 0, y + 7)
      gr.addColorStop(0, "rgba(255,255,255,0)")
      gr.addColorStop(0.5, "rgba(255,255,255,0.55)")
      gr.addColorStop(1, "rgba(255,255,255,0)")
      g.fillStyle = gr
      g.fillRect(0, y - 7, S, 14)
    }
    // halo da seta
    g.save()
    g.shadowColor = "rgba(255,255,255,0.95)"
    g.shadowBlur = 14
    g.strokeStyle = "rgba(255,255,255,1)"
    g.lineWidth = 15
    g.lineCap = "round"
    g.lineJoin = "round"
    g.beginPath()
    g.moveTo(40, 28)
    g.lineTo(84, 64)
    g.lineTo(40, 100)
    g.stroke()
    g.restore()
  })
  t.wrapU = Texture.WRAP_ADDRESSMODE
  t.wrapV = Texture.CLAMP_ADDRESSMODE
  return t
}

function radialTexture(scene: Scene, name: string, ring: boolean) {
  return tex(scene, name, 128, 128, (g) => {
    const c = 64
    const gr = g.createRadialGradient(c, c, ring ? c * 0.35 : 0, c, c, c)
    if (ring) {
      gr.addColorStop(0, "rgba(255,255,255,0)")
      gr.addColorStop(0.7, "rgba(255,255,255,0.95)")
      gr.addColorStop(0.8, "rgba(255,255,255,0.2)")
      gr.addColorStop(0.9, "rgba(255,255,255,0.65)")
      gr.addColorStop(1, "rgba(255,255,255,0)")
    } else {
      gr.addColorStop(0, "rgba(255,255,255,1)")
      gr.addColorStop(0.3, "rgba(255,255,255,0.6)")
      gr.addColorStop(1, "rgba(255,255,255,0)")
    }
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
  })
}

function beamTexture(scene: Scene) {
  const t = tex(scene, "mm-guide-beam", 128, 128, (g) => {
    const S = 128
    const gr = g.createLinearGradient(0, S, 0, 0)
    gr.addColorStop(0, "rgba(255,255,255,0.95)")
    gr.addColorStop(0.45, "rgba(255,255,255,0.45)")
    gr.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = gr
    g.fillRect(0, 0, S, S)
    g.globalCompositeOperation = "destination-out"
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = `rgba(0,0,0,${0.25 + (0.5 * ((x * 37) % 7)) / 7})`
      g.fillRect(x + 9, 0, 5, S)
    }
  })
  t.wrapU = Texture.WRAP_ADDRESSMODE
  return t
}

function starTexture(scene: Scene) {
  return tex(scene, "mm-guide-star", 64, 64, (g) => {
    const c = 32
    const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.55)
    glow.addColorStop(0, "rgba(255,255,255,1)")
    glow.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = glow
    g.fillRect(0, 0, 64, 64)
    g.translate(c, c)
    for (let i = 0; i < 4; i++) {
      const gr = g.createLinearGradient(0, 0, c, 0)
      gr.addColorStop(0, "rgba(255,255,255,1)")
      gr.addColorStop(1, "rgba(255,255,255,0)")
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(0, -1.8)
      g.lineTo(c, 0)
      g.lineTo(0, 1.8)
      g.closePath()
      g.fill()
      g.rotate(Math.PI / 2)
    }
  })
}

function glowMat(scene: Scene, name: string, t: DynamicTexture | null, color: Color3) {
  const m = new StandardMaterial(name, scene)
  if (t) m.opacityTexture = t
  m.disableLighting = true
  m.diffuseColor = Color3.Black()
  m.specularColor = Color3.Black()
  m.emissiveColor = color.clone()
  m.backFaceCulling = false
  m.alphaMode = Constants.ALPHA_ADD
  m.disableDepthWrite = true
  return m
}

/** A seta (flecha chata: haste + ponta), no plano XZ apontando para +z. */
function arrowMesh(scene: Scene) {
  // contorno: ponta (triângulo) + haste (retângulo); duas faces (cima e baixo)
  const P = [
    [0, 0.62], [-0.46, 0.08], [-0.17, 0.08], [-0.17, -0.5], [0.17, -0.5], [0.17, 0.08], [0.46, 0.08],
  ]
  const positions: number[] = []
  for (const [x, z] of P) positions.push(x, 0, z)
  // triângulos (leque a partir dos pontos certos: ponta e haste separadas)
  const idx = [0, 6, 1, 1, 6, 2, 2, 6, 5, 2, 5, 3, 3, 5, 4]
  const indices = [...idx, ...idx.slice().reverse()]
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  const m = new Mesh("mm-guide-arrow", scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.indices = indices
  vd.normals = normals
  vd.applyToMesh(m)
  return m
}

// ── a peça inteira ───────────────────────────────────────────────────────────
interface Built {
  ribbon: Mesh
  ribbonMat: StandardMaterial
  chevron: DynamicTexture
  pos: Float32Array
  col: Float32Array
  uv: Float32Array
  arrow: Mesh
  arrowMat: StandardMaterial
  halo: Mesh
  haloMat: StandardMaterial
  wisp: Mesh
  beam: Mesh
  beamMat: StandardMaterial
  beamTex: DynamicTexture
  ring: Mesh
  ringMat: StandardMaterial
  sparks: ParticleSystem
  trailSparks: ParticleSystem | null
  beaconSparks: ParticleSystem | null
  owned: { dispose: () => void }[]
}

export class GuidePath {
  private built: Built | null = null
  private grid: NavGrid | null = null
  private moversKey = ""
  private moversAt = 0
  private gridKey = ""
  private path: XZ[] = []
  private pathFor = ""
  private pathOk = true
  private pathFrom: XZ = { x: 0, z: 0 }
  private replanAt = 0
  private t = 0
  private shown = false
  private arrowAt = new Vector3()
  private arrowDir = 0
  private wispD = 0
  private readonly emitAt = new Vector3()
  private readonly wispAt = new Vector3()
  private readonly beaconAt = new Vector3()

  constructor(
    private readonly scene: Scene,
    private tier: QualityTier,
    private readonly cell = CELL,
  ) {}

  setTier(t: QualityTier) {
    this.tier = t
    if (!this.built) return
    this.built.sparks.emitRate = t === "low" ? 14 : 36
  }

  /** As caixas mudaram (casa subiu de nível): a grade é refeita no próximo plano. */
  invalidate() {
    this.gridKey = ""
  }

  private build(): Built {
    if (this.built) return this.built
    const scene = this.scene
    const owned: { dispose: () => void }[] = []
    const low = this.tier === "low"

    // fita (malha atualizável com capacidade fixa)
    const chevron = chevronTexture(scene)
    owned.push(chevron)
    const ribbon = new Mesh("mm-guide-ribbon", scene)
    const pos = new Float32Array(CAP * 2 * 3)
    const col = new Float32Array(CAP * 2 * 4)
    const uv = new Float32Array(CAP * 2 * 2)
    const indices: number[] = []
    for (let i = 0; i < CAP - 1; i++) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    const vd = new VertexData()
    vd.positions = pos
    vd.colors = col
    vd.uvs = uv
    vd.indices = indices
    vd.applyToMesh(ribbon, true)
    ribbon.hasVertexAlpha = true
    ribbon.isPickable = false
    ribbon.alwaysSelectAsActiveMesh = true
    const ribbonMat = glowMat(scene, "mm-guide-ribbon-mat", chevron, GOLD)
    ribbonMat.zOffset = -2
    ribbon.material = ribbonMat
    owned.push(ribbon, ribbonMat)

    // seta flutuante + halo embaixo
    const arrow = arrowMesh(scene)
    const arrowMat = glowMat(scene, "mm-guide-arrow-mat", null, GOLD_HOT)
    arrowMat.alphaMode = Constants.ALPHA_COMBINE
    arrowMat.alpha = 0.95
    arrowMat.disableDepthWrite = false
    arrow.material = arrowMat
    arrow.isPickable = false
    const glowTex = radialTexture(scene, "mm-guide-glow", false)
    const halo = CreatePlane("mm-guide-halo", { size: 2.4 }, scene)
    const haloMat = glowMat(scene, "mm-guide-halo-mat", glowTex, GOLD)
    halo.material = haloMat
    halo.billboardMode = Mesh.BILLBOARDMODE_ALL
    halo.isPickable = false
    owned.push(arrow, arrowMat, glowTex, halo, haloMat)

    // faísca que percorre o rastro
    const starTex = starTexture(scene)
    const wisp = CreatePlane("mm-guide-wisp", { size: 0.9 }, scene)
    const wispMat = glowMat(scene, "mm-guide-wisp-mat", starTex, GOLD_HOT)
    wisp.material = wispMat
    wisp.billboardMode = Mesh.BILLBOARDMODE_ALL
    wisp.isPickable = false
    owned.push(starTex, wisp, wispMat)

    // farol no destino
    const beamTex = beamTexture(scene)
    const beam = CreateCylinder("mm-guide-beam", { height: 1, diameter: 2, tessellation: 20, cap: 0 }, scene)
    const beamMat = glowMat(scene, "mm-guide-beam-mat", beamTex, GOLD)
    beamMat.alpha = 0.42
    beam.material = beamMat
    beam.isPickable = false
    const ringTex = radialTexture(scene, "mm-guide-ring", true)
    const ring = CreateGround("mm-guide-ring", { width: 1, height: 1 }, scene)
    const ringMat = glowMat(scene, "mm-guide-ring-mat", ringTex, GOLD)
    ringMat.zOffset = -3
    ring.material = ringMat
    ring.isPickable = false
    owned.push(beamTex, beam, beamMat, ringTex, ring, ringMat)

    const spark = (name: string, cap: number, rate: number, emitter: Vector3) => {
      const ps = new ParticleSystem(name, cap, scene)
      ps.particleTexture = starTex
      ps.emitter = emitter
      ps.blendMode = ParticleSystem.BLENDMODE_ADD
      ps.color1 = new Color4(1, 0.9, 0.55, 1)
      ps.color2 = new Color4(1, 0.7, 0.25, 1)
      ps.colorDead = new Color4(1, 0.5, 0.1, 0)
      ps.minSize = 0.08
      ps.maxSize = 0.24
      ps.minLifeTime = 0.5
      ps.maxLifeTime = 1.1
      ps.emitRate = rate
      ps.gravity = new Vector3(0, 0.6, 0)
      ps.minEmitPower = 0.2
      ps.maxEmitPower = 0.7
      ps.updateSpeed = 1 / 60
      owned.push(ps)
      return ps
    }
    const sparks = spark("mm-guide-sparks", low ? 40 : 110, low ? 14 : 36, this.emitAt)
    sparks.createSphereEmitter(0.35)
    const trailSparks = low ? null : spark("mm-guide-trail-sparks", 90, 46, this.wispAt)
    trailSparks?.createSphereEmitter(0.25)
    const beaconSparks = low ? null : spark("mm-guide-beacon-sparks", 70, 22, this.beaconAt)
    if (beaconSparks) {
      beaconSparks.createCylinderEmitter(1.1, 0.2, 0.4, 0)
      beaconSparks.gravity = new Vector3(0, 2.2, 0)
      beaconSparks.minLifeTime = 1.2
      beaconSparks.maxLifeTime = 2.4
      beaconSparks.maxSize = 0.3
    }

    for (const m of [ribbon, arrow, halo, wisp, beam, ring]) m.setEnabled(false)
    this.built = { ribbon, ribbonMat, chevron, pos, col, uv, arrow, arrowMat, halo, haloMat, wisp, beam, beamMat, beamTex, ring, ringMat, sparks, trailSparks, beaconSparks, owned }
    return this.built
  }

  private show(on: boolean) {
    if (on === this.shown || !this.built) return
    this.shown = on
    const b = this.built
    for (const m of [b.ribbon, b.arrow, b.halo, b.wisp, b.beam, b.ring]) m.setEnabled(on)
    for (const ps of [b.sparks, b.trailSparks, b.beaconSparks]) {
      if (!ps) continue
      if (on) ps.start()
      else ps.stop()
    }
  }

  /** Sem destino (ou painel aberto): some tudo; o caminho guardado é esquecido. */
  hide() {
    this.show(false)
    if (this.pathFor) publishGuidePath(null)
    this.pathFor = ""
  }

  /**
   * Um quadro. `me` = personagem; `goal` = destino resolvido pela cena (null = some).
   * `boxes`/`bounds` = colisão da cena (a grade só é refeita quando mudam).
   * Devolve a distância pelo caminho.
   */
  update(dt: number, me: XZ, goal: (XZ & { key: string; r?: number }) | null, boxes: readonly Box2[], bounds: Bounds, movers: readonly Box2[] = []): { d: number; arrived: boolean } | null {
    if (!goal) {
      this.hide()
      return null
    }
    const b = this.build()
    this.t += dt
    const arriveR = goal.r ?? ARRIVE_R
    const direct = Math.hypot(goal.x - me.x, goal.z - me.z)

    // grade (caixas + limites) e caminho
    // G6: veículos na rua também barram (a seta passava por dentro do carro e o corredor prendia a pessoa nele);
    // eles mudam de lugar: a grade se refaz quando algum anda 1 m, no máximo uma vez por segundo
    const mk = movers.map((b) => `${Math.round(b.x)},${Math.round(b.z)}`).join(";")
    const moved = mk !== this.moversKey && this.t >= this.moversAt
    const gk = `${boxes.length}:${bounds.x0},${bounds.x1},${bounds.z0},${bounds.z1}`
    if (gk !== this.gridKey || moved) {
      this.moversKey = mk
      this.moversAt = this.t + 1
      this.grid = new NavGrid(bounds, movers.length ? boxes.concat(movers) : boxes, this.cell)
      this.gridKey = gk
      this.pathFor = ""
    }
    const off = this.path.length ? distToPath(this.path, me) : Infinity
    const stale = this.pathFor !== goal.key || off > 3.5 || Math.hypot(me.x - this.pathFrom.x, me.z - this.pathFrom.z) > 30
    if ((stale && this.t >= this.replanAt) || !this.path.length) {
      this.path = this.grid ? findPath(this.grid, me, goal) : [me, goal]
      this.pathOk = this.grid ? lastPath.ok : false
      this.pathFor = goal.key
      this.pathFrom = { x: me.x, z: me.z }
      this.replanAt = this.t + 0.4
    }

    // G3: o corredor da lição travada segue este caminho (o inteiro, não só o trecho na frente)
    publishGuidePath(this.path, this.pathOk)

    // trecho na frente: do ponto do caminho mais perto de mim até o fim
    const ahead = trimAhead(this.path, me)
    const total = lengthOf(ahead)
    const arrived = direct <= arriveR
    this.show(true)

    // ── fita ──
    const n = arrived ? 0 : this.fillRibbon(b, ahead)
    b.ribbon.setEnabled(n > 1)
    b.chevron.uOffset -= (dt * SPEED) / TILE
    b.ribbonMat.emissiveColor.copyFrom(GOLD).scaleInPlace(0.85 + 0.25 * Math.sin(this.t * 3.1))

    // ── seta flutuante: aponta para ~2,5 m à frente no caminho ──
    const look = pointAlong(ahead, Math.min(2.5, Math.max(0.01, total)))
    const dir = Math.atan2(look.x - me.x, look.z - me.z)
    let dd = dir - this.arrowDir
    dd = Math.atan2(Math.sin(dd), Math.cos(dd))
    this.arrowDir += dd * Math.min(1, dt * 8)
    const lead = 1.75
    const bob = Math.sin(this.t * 3.4) * 0.09
    const ax = me.x + Math.sin(this.arrowDir) * lead
    const az = me.z + Math.cos(this.arrowDir) * lead
    this.arrowAt.set(ax, 0.55 + bob, az)
    b.arrow.setEnabled(!arrived)
    b.halo.setEnabled(!arrived)
    b.arrow.position.copyFrom(this.arrowAt)
    b.arrow.rotation.set(-0.22, this.arrowDir, 0)
    const pulse = 1 + 0.08 * Math.sin(this.t * 6.2)
    b.arrow.scaling.setAll(1.15 * pulse)
    b.arrowMat.emissiveColor.copyFrom(GOLD_HOT).scaleInPlace(1.05 + 0.25 * Math.sin(this.t * 6.2))
    b.halo.position.set(ax, 0.5 + bob, az)
    b.haloMat.alpha = 0.55 + 0.2 * Math.sin(this.t * 6.2)
    this.emitAt.set(ax, 0.6 + bob, az)
    b.sparks.emitRate = arrived ? 0 : this.tier === "low" ? 14 : 36

    // ── faísca correndo o rastro (laço nos primeiros 26 m) ──
    const loop = Math.min(26, total)
    if (!arrived && loop > 2) {
      this.wispD = (this.wispD + dt * 9) % loop
      const w = pointAlong(ahead, this.wispD)
      const fade = Math.min(1, this.wispD / 1.5, (loop - this.wispD) / 1.5)
      this.wispAt.set(w.x, 0.35 + 0.08 * Math.sin(this.t * 9), w.z)
      b.wisp.position.copyFrom(this.wispAt)
      b.wisp.scaling.setAll(0.6 + 0.6 * fade)
      b.wisp.setEnabled(true)
      if (b.trailSparks) b.trailSparks.emitRate = 46 * fade
    } else {
      b.wisp.setEnabled(false)
      if (b.trailSparks) b.trailSparks.emitRate = 0
    }

    // ── farol no destino (fica alto: é ele que se vê de longe) ──
    const H = 16
    b.beam.position.set(goal.x, H / 2, goal.z)
    b.beam.scaling.set(arrived ? 1.25 : 0.95, H, arrived ? 1.25 : 0.95)
    b.beamTex.vOffset -= dt * 0.35
    b.beamTex.uOffset += dt * 0.05
    b.beamMat.emissiveColor.copyFrom(arrived ? GREEN : GOLD)
    // G6: câmera perto ou dentro da coluna (a porta de casa fica atrás de quem joga): some, senão cobre meia tela
    const cam = this.scene.activeCamera?.globalPosition
    const near = cam ? Math.max(0, Math.min(1, (Math.hypot(cam.x - goal.x, cam.z - goal.z) - 5) / 6)) : 1
    b.beamMat.alpha = ((arrived ? 0.55 : 0.4) + 0.08 * Math.sin(this.t * 2.4)) * near
    const rs = arriveR * 2 * (1 + 0.06 * Math.sin(this.t * 3))
    b.ring.position.set(goal.x, RIBBON_Y + 0.02, goal.z)
    b.ring.scaling.set(rs, 1, rs)
    b.ring.rotation.y += dt * 0.6
    b.ringMat.emissiveColor.copyFrom(arrived ? GREEN : GOLD)
    this.beaconAt.set(goal.x, 0.2, goal.z)
    return { d: arrived ? 0 : total, arrived }
  }

  /** Escreve a fita: pontos a cada STEP m pelo caminho (até TRAIL_MAX), com fade nas pontas. */
  private fillRibbon(b: Built, ahead: XZ[]): number {
    const pts: XZ[] = []
    const total = lengthOf(ahead)
    const len = Math.min(TRAIL_MAX, total)
    // começa um pouco à frente dos pés (a seta flutuante ocupa ali)
    for (let d = 0.6; d <= len && pts.length < CAP; d += STEP) pts.push(pointAlong(ahead, d))
    if (pts.length < CAP && len > 0.6) pts.push(pointAlong(ahead, len))
    const n = pts.length
    if (n < 2) return n
    const half = RIBBON_W / 2
    let along = 0
    for (let i = 0; i < CAP; i++) {
      const k = i * 2
      if (i >= n) {
        // sobra da capacidade: colapsa no último ponto (sem área, não desenha)
        const p = pts[n - 1]
        for (const v of [k, k + 1]) {
          b.pos.set([p.x, RIBBON_Y, p.z], v * 3)
          b.col.set([0, 0, 0, 0], v * 4)
          b.uv.set([along / TILE, v % 2], v * 2)
        }
        continue
      }
      const p = pts[i]
      const q = pts[Math.min(n - 1, i + 1)]
      const o = pts[Math.max(0, i - 1)]
      let tx = q.x - o.x
      let tz = q.z - o.z
      const tl = Math.hypot(tx, tz) || 1
      tx /= tl
      tz /= tl
      if (i > 0) along += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)
      // normal no chão (perpendicular à direção)
      const nx = tz * half
      const nz = -tx * half
      const fadeIn = Math.min(1, along / 1.2)
      const fadeOut = Math.min(1, (len - along) / 2.5)
      const a = Math.max(0, Math.min(fadeIn, fadeOut))
      b.pos.set([p.x - nx, RIBBON_Y, p.z - nz], k * 3)
      b.pos.set([p.x + nx, RIBBON_Y, p.z + nz], (k + 1) * 3)
      b.col.set([1, 1, 1, a], k * 4)
      b.col.set([1, 1, 1, a], (k + 1) * 4)
      b.uv.set([along / TILE, 0], k * 2)
      b.uv.set([along / TILE, 1], (k + 1) * 2)
    }
    b.ribbon.updateVerticesData(VertexBuffer.PositionKind, b.pos)
    b.ribbon.updateVerticesData(VertexBuffer.ColorKind, b.col)
    b.ribbon.updateVerticesData(VertexBuffer.UVKind, b.uv)
    return n
  }

  dispose() {
    publishGuidePath(null)
    if (!this.built) return
    for (const o of this.built.owned) o.dispose()
    this.built = null
  }
}

// ── polilinha ────────────────────────────────────────────────────────────────
function lengthOf(p: XZ[]) {
  let L = 0
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)
  return L
}

function pointAlong(p: XZ[], d: number): XZ {
  if (p.length < 2) return p[0] ?? { x: 0, z: 0 }
  let left = d
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]
    const b = p[i]
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    if (left <= l) {
      const t = l > 1e-6 ? left / l : 0
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
    }
    left -= l
  }
  return p[p.length - 1]
}

/** Projeção de `me` no caminho: índice do segmento e o ponto. */
function project(p: XZ[], me: XZ) {
  let best = { i: 0, x: p[0].x, z: p[0].z, d: Infinity }
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]
    const b = p[i]
    const vx = b.x - a.x
    const vz = b.z - a.z
    const l2 = vx * vx + vz * vz || 1
    const t = Math.max(0, Math.min(1, ((me.x - a.x) * vx + (me.z - a.z) * vz) / l2))
    const x = a.x + vx * t
    const z = a.z + vz * t
    const d = Math.hypot(me.x - x, me.z - z)
    if (d < best.d) best = { i, x, z, d }
  }
  return best
}

function distToPath(p: XZ[], me: XZ) {
  return p.length < 2 ? Infinity : project(p, me).d
}

/** O caminho a partir de mim: eu → ponto projetado → o resto. */
function trimAhead(p: XZ[], me: XZ): XZ[] {
  if (p.length < 2) return [me, p[0] ?? me]
  const pr = project(p, me)
  return [me, { x: pr.x, z: pr.z }, ...p.slice(pr.i)]
}
