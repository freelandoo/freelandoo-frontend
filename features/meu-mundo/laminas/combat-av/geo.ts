// features/meu-mundo/laminas/combat-av/geo.ts — geometrias baratas dos poderes (piloto Combat AV, 07/12).
//
// Toda malha com UV pensada para o energy-material: a malha é a SILHUETA, o shader é a vida.
// Nasce uma vez no warm(); as que mudam de forma (raio) só reescrevem posições.
// Orçamento (triângulos): arco 64–96 · fita 2×seg · anel 96 · cone 128 · casca ≤ 320 · lasca 8–12.

import type { Scene } from "@babylonjs/core/scene"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"

function make(scene: Scene, name: string, pos: number[], uv: number[], idx: number[], updatable = false) {
  const m = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = pos
  vd.indices = idx
  vd.uvs = uv
  const nor: number[] = []
  VertexData.ComputeNormals(pos, idx, nor)
  vd.normals = nor
  vd.applyToMesh(m, updatable)
  m.isPickable = false
  m.doNotSyncBoundingInfo = true
  m.alwaysSelectAsActiveMesh = true
  m.setEnabled(false)
  return m
}

/**
 * Arco plano (crescente) no plano XZ, aberto para +Z: u = ao longo do arco (0..1), v = através.
 * `bend` curva a ponta para cima (corte que "sobe"), em metros.
 */
export function arcMesh(scene: Scene, name: string, radius: number, sweep: number, width: number, segs = 24, bend = 0) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const a = -sweep / 2 + sweep * u
    const lift = Math.sin(Math.PI * u) * bend
    for (let j = 0; j < 2; j++) {
      const r = radius + (j === 0 ? -width / 2 : width / 2)
      pos.push(Math.sin(a) * r, lift, Math.cos(a) * r)
      uv.push(u, j)
    }
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  return make(scene, name, pos, uv, idx)
}

/** Faixa reta ao longo de +Z (rastro no chão, fenda): u ao longo, v através. */
export function stripMesh(scene: Scene, name: string, length: number, width: number, segs = 8) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    pos.push(-width / 2, 0, u * length, width / 2, 0, u * length)
    uv.push(u, 0, u, 1)
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  return make(scene, name, pos, uv, idx)
}

/** Quadrado no plano XZ (decalque) ou XY (`upright`, para virar de frente à câmera). */
export function quadMesh(scene: Scene, name: string, size: number, upright = false) {
  const s = size / 2
  const pos = upright ? [-s, -s, 0, s, -s, 0, s, s, 0, -s, s, 0] : [-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s]
  return make(scene, name, pos, [0, 0, 1, 0, 1, 1, 0, 1], upright ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3])
}

/** Cilindro aberto (parede do vórtice, coluna): u em volta, v para cima. Raio do topo ≠ da base = cone. */
export function tubeMesh(scene: Scene, name: string, rBottom: number, rTop: number, height: number, segs = 24, rings = 3, twist = 0) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= rings; j++) {
    const v = j / rings
    const r = rBottom + (rTop - rBottom) * v
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const a = u * Math.PI * 2 + twist * v
      pos.push(Math.sin(a) * r, v * height, Math.cos(a) * r)
      uv.push(u, v)
    }
  }
  const row = segs + 1
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < segs; i++) {
      const k = j * row + i
      idx.push(k, k + row, k + 1, k + 1, k + row, k + row + 1)
    }
  return make(scene, name, pos, uv, idx)
}

/**
 * Fita de raio (polilinha que vira de frente para a câmera): `n` pontos, reescrita a cada
 * tremida por `bolt.update(pontos, olho)`. u ao longo, v através.
 */
export class BoltRibbon {
  readonly mesh: Mesh
  private readonly pos: Float32Array
  constructor(
    scene: Scene,
    name: string,
    readonly n: number,
    private readonly width: number,
  ) {
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i < n; i++) {
      pos.push(0, 0, 0, 0, 0, 0)
      uv.push(i / (n - 1), 0, i / (n - 1), 1)
      if (i < n - 1) {
        const k = i * 2
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
    this.mesh = make(scene, name, pos, uv, idx, true)
    this.pos = new Float32Array(pos)
  }

  private static tmpD = new Vector3()
  private static tmpE = new Vector3()
  private static tmpS = new Vector3()

  update(pts: Vector3[], eye: Vector3, widthK = 1) {
    const { n, pos } = this
    const d = BoltRibbon.tmpD
    const e = BoltRibbon.tmpE
    const s = BoltRibbon.tmpS
    for (let i = 0; i < n; i++) {
      const p = pts[i]
      const q = pts[Math.min(n - 1, i + 1)]
      const o = pts[Math.max(0, i - 1)]
      q.subtractToRef(o, d)
      eye.subtractToRef(p, e)
      Vector3.CrossToRef(d, e, s)
      s.normalize().scaleInPlace((this.width * widthK) / 2)
      pos[i * 6] = p.x - s.x
      pos[i * 6 + 1] = p.y - s.y
      pos[i * 6 + 2] = p.z - s.z
      pos[i * 6 + 3] = p.x + s.x
      pos[i * 6 + 4] = p.y + s.y
      pos[i * 6 + 5] = p.z + s.z
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, pos, false, false)
  }
}

/** Pontos de um raio de `a` até `b`: zigue-zague angular com desvio máximo no meio. */
export function boltPoints(a: Vector3, b: Vector3, n: number, jag: number, out: Vector3[], rnd: () => number = Math.random) {
  const dir = b.subtract(a)
  const len = dir.length()
  const side = Vector3.Cross(dir, Vector3.Up())
  if (side.lengthSquared() < 1e-6) side.set(1, 0, 0)
  side.normalize()
  const up = Vector3.Cross(side, dir).normalize()
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const env = Math.sin(Math.PI * t) * jag * len
    const p = (out[i] ??= new Vector3())
    a.addToRef(dir.scale(t), p)
    if (i > 0 && i < n - 1) {
      p.addInPlace(side.scale((rnd() * 2 - 1) * env))
      p.addInPlace(up.scale((rnd() * 2 - 1) * env * 0.6))
    }
  }
  return out
}

/** Lasca de pedra/cristal: prisma de 5 lados afinando no topo (10 tri laterais + base). */
export function shardMesh(scene: Scene, name: string, r: number, h: number, sides = 5, tipK = 0.18) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  // faces chapadas: vértices duplicados por face (normal dura = cara de pedra lapidada)
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2
    const a1 = ((i + 1) / sides) * Math.PI * 2
    const j0 = 0.75 + 0.5 * ((i * 7919) % 13) / 13
    const j1 = 0.75 + 0.5 * (((i + 1) * 7919) % 13) / 13
    const k = pos.length / 3
    pos.push(Math.sin(a0) * r * j0, 0, Math.cos(a0) * r * j0, Math.sin(a1) * r * j1, 0, Math.cos(a1) * r * j1)
    pos.push(Math.sin(a1) * r * tipK, h, Math.cos(a1) * r * tipK, Math.sin(a0) * r * tipK, h * (0.9 + 0.1 * j0), Math.cos(a0) * r * tipK)
    uv.push(i / sides, 0, (i + 1) / sides, 0, (i + 1) / sides, 1, i / sides, 1)
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
  }
  return make(scene, name, pos, uv, idx)
}

/** Bloco de rocha irregular (monólito, pedregulho): caixa com cantos puxados por ruído fixo. */
export function boulderMesh(scene: Scene, name: string, sx: number, sy: number, sz: number, seed = 1) {
  const r = (i: number) => {
    const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  // icosaedro achatado: 20 faces chapadas
  const t = (1 + Math.sqrt(5)) / 2
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(([x, y, z], i) => {
    const k = 0.78 + r(i) * 0.4
    const l = Math.hypot(x, y, z)
    return [(x / l) * sx * k, (y / l) * sy * k, (z / l) * sz * k]
  })
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  F.forEach((f, i) => {
    const k = pos.length / 3
    for (const vi of f) pos.push(...V[vi])
    const o = (i % 5) / 5
    const p = Math.floor(i / 5) / 4
    uv.push(o, p, o + 0.2, p, o + 0.1, p + 0.25)
    idx.push(k, k + 1, k + 2)
  })
  return make(scene, name, pos, uv, idx)
}
