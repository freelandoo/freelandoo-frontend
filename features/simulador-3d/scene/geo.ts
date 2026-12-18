// Geometria em código para o Simulador 3D: cor por vértice, uma malha por peça.
// Ideia copiada do kit de cenário em código do Meu Mundo (classe Geo), sem
// importar o motor do jogo.

import type { Scene } from "@babylonjs/core/scene"
import type { Material } from "@babylonjs/core/Materials/material"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"

export type V3 = [number, number, number]
export type RGB = readonly [number, number, number]

export const mul = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f]
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Sorteio com semente (mulberry32): o cenário é igual em toda partida. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ruído suave barato (soma de senos) em [−1, 1], para variar cor de grama. */
export const wave = (x: number, z: number) =>
  (Math.sin(x * 0.031 + z * 0.017) + Math.sin(x * 0.011 - z * 0.043 + 1.7) + 0.6 * Math.sin(x * 0.083 + z * 0.071 + 4.1)) / 2.6

/** Sombra de forma assada: faces viradas para o sol um pouco mais claras. */
const SUN: V3 = [0.45, 0.8, -0.4]
const shadeOf = (n: V3) => 0.9 + 0.16 * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2])

export class Geo {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  i: number[] = []
  get count() {
    return this.p.length / 3
  }
  private v(pos: V3, nor: V3, col: RGB) {
    this.p.push(pos[0], pos[1], pos[2])
    this.n.push(nor[0], nor[1], nor[2])
    this.c.push(col[0], col[1], col[2], 1)
  }
  /** Quadrilátero a,b,c,d em volta; vira sozinho para a normal apontar para `want`. */
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, want?: V3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    if (want && nx * want[0] + ny * want[1] + nz * want[2] < 0) return this.quad(a, d, c, b, col)
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    const s = this.count
    const k = mul(col, shadeOf([nx, ny, nz]))
    for (const q of [a, b, c, d]) this.v(q, [nx, ny, nz], k)
    this.i.push(s, s + 2, s + 1, s, s + 3, s + 2)
  }
  /** Copia outra geometria para dentro desta, deslocada (e tingida). */
  append(o: Geo, dx: number, dy: number, dz: number, tint: RGB = [1, 1, 1], rotY = 0) {
    const base = this.count
    const c = Math.cos(rotY), sn = Math.sin(rotY)
    for (let k = 0; k < o.p.length; k += 3) {
      const x = o.p[k], z = o.p[k + 2]
      this.p.push(x * c + z * sn + dx, o.p[k + 1] + dy, -x * sn + z * c + dz)
      const nx = o.n[k], nz = o.n[k + 2]
      this.n.push(nx * c + nz * sn, o.n[k + 1], -nx * sn + nz * c)
    }
    for (let k = 0; k < o.c.length; k += 4) this.c.push(o.c[k] * tint[0], o.c[k + 1] * tint[1], o.c[k + 2] * tint[2], o.c[k + 3])
    for (const i of o.i) this.i.push(i + base)
  }
  /** Caixa alinhada aos eixos, sem fundo. `top` = cor do teto. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: RGB, top: RGB = col) {
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top, [0, 1, 0])
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, [0, 0, -1])
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1])
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [-1, 0, 0])
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], col, [1, 0, 0])
  }
  /** Retângulo horizontal (chão, faixa, vaga). */
  rect(x0: number, z0: number, x1: number, z1: number, y: number, col: RGB) {
    this.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], col, [0, 1, 0])
  }
  /** Chão em grade n×n com vértices compartilhados: a cor varia suave por vértice. */
  grid(x0: number, z0: number, x1: number, z1: number, n: number, y: number, col: (x: number, z: number) => RGB) {
    const s = this.count
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * j) / n
        this.v([x, y, z], [0, 1, 0], mul(col(x, z), shadeOf([0, 1, 0])))
      }
    }
    const row = n + 1
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = s + j * row + i
        // mesma volta do quad() virado para cima
        this.i.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
      }
    }
  }
  /** Prisma de `n` lados (coluna, rotunda, tronco). r1 = raio no topo. */
  prism(cx: number, cz: number, y0: number, y1: number, r0: number, n: number, col: RGB, o: { r1?: number; top?: RGB; a0?: number; a1?: number } = {}) {
    const r1 = o.r1 ?? r0
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2
    for (let k = 0; k < n; k++) {
      const t0 = a0 + ((a1 - a0) * k) / n, t1 = a0 + ((a1 - a0) * (k + 1)) / n
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1)
      const tm = (t0 + t1) / 2
      this.quad(
        [cx + c0 * r0, y0, cz + s0 * r0],
        [cx + c1 * r0, y0, cz + s1 * r0],
        [cx + c1 * r1, y1, cz + s1 * r1],
        [cx + c0 * r1, y1, cz + s0 * r1],
        col,
        [Math.cos(tm), 0, Math.sin(tm)],
      )
      if (o.top && r1 > 0) {
        const s = this.count
        const k3 = mul(o.top, shadeOf([0, 1, 0]))
        this.v([cx, y1, cz], [0, 1, 0], k3)
        this.v([cx + c0 * r1, y1, cz + s0 * r1], [0, 1, 0], k3)
        this.v([cx + c1 * r1, y1, cz + s1 * r1], [0, 1, 0], k3)
        // mesma convenção do quad: a ordem dos índices gira contra a normal desejada
        this.i.push(s, s + 1, s + 2)
      }
    }
  }
  /** Linha tracejada no chão ao longo de X ou Z. */
  dashes(x0: number, z0: number, x1: number, z1: number, y: number, col: RGB, w = 0.18, on = 3, off = 3) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    const len = alongX ? x1 - x0 : z1 - z0
    for (let s = 0; s + on <= len; s += on + off) {
      if (alongX) this.rect(x0 + s, z0 - w / 2, x0 + s + on, z0 + w / 2, y, col)
      else this.rect(x0 - w / 2, z0 + s, x0 + w / 2, z0 + s + on, y, col)
    }
  }
  build(name: string, scene: Scene, mat: Material) {
    const m = new Mesh(name, scene)
    const vd = new VertexData()
    vd.positions = this.p
    vd.normals = this.n
    vd.colors = this.c
    vd.indices = this.i
    vd.applyToMesh(m)
    m.material = mat
    return m
  }
}
