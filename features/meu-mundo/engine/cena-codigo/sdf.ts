// features/meu-mundo/engine/cena-codigo/sdf.ts — FORMA POR CAMPO DE DISTÂNCIA (SDF) para peças orgânicas
// em código (árvore, raiz, copa). A mesma técnica da arcada 3D do site da Allineare
// (`SITES/allineare-odontologia/components/three/procedural/sdf.ts`), trazida para o kit:
//
//  1. a forma é UM campo f(x,y,z) (< 0 dentro): cápsulas afinadas e elipsoides unidos com
//     `smin` (união SUAVE: a raiz vira tronco e o galho sai da forquilha sem emenda nem fenda);
//  2. Surface Nets extrai a superfície (um vértice por célula, quads limpos, poucos triângulos);
//  3. a NORMAL vem do gradiente do campo, não da face: superfície lisa com malha leve;
//  4. relaxamento laplaciano leve tira o serrilhado da grade;
//  5. oclusão de ambiente lida do próprio campo (`ao`): escurece dobras, forquilhas e o vão entre tufos.
//
// TypeScript puro, sem textura e sem biblioteca: a saída entra no `Geo` (cor por vértice) como o resto do kit.

import { noise, type V3 } from "./kit"

export type Field = (x: number, y: number, z: number) => number

export interface Malha {
  p: Float32Array
  n: Float32Array
  i: Uint32Array
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const mixN = (a: number, b: number, t: number) => a + (b - a) * t

/** União suave polinomial (iq). `k` em metros = largura da "massa" que junta as duas formas. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

/** Elipsoide (aproximação de iq: boa perto da superfície). */
export function sdEllipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2)
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2)
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

/** Cápsula de raio variável de a (raio ra) até b (raio rb). */
export function sdTaper(px: number, py: number, pz: number, a: V3, b: V3, ra: number, rb: number): number {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2]
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2]
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1)
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - mixN(ra, rb, h)
}

/** Cadeia de cápsulas por uma polilinha (raiz, galho, tronco torto), raio por ponto, juntas suaves. */
export function sdChain(px: number, py: number, pz: number, pts: readonly V3[], radii: readonly number[], k = 0): number {
  let d = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const s = sdTaper(px, py, pz, pts[i], pts[i + 1], radii[i], radii[i + 1])
    d = k > 0 && d < Infinity ? smin(d, s, k) : Math.min(d, s)
  }
  return d
}

/** Ruído de valor centrado (−0,5…0,5) — o "lombo" orgânico que se soma ao campo. */
export const ruido = (x: number, y: number, z: number) => noise(x, y, z) - 0.5

/**
 * Surface Nets: amostra o campo numa grade de passo `step` dentro de [min, max] e devolve a malha
 * indexada com normais pelo gradiente. A caixa precisa de FOLGA (a forma não pode encostar nas faces).
 */
export function surfaceNets(field: Field, min: V3, max: V3, step: number): Malha {
  const nx = Math.max(2, Math.ceil((max[0] - min[0]) / step) + 1)
  const ny = Math.max(2, Math.ceil((max[1] - min[1]) / step) + 1)
  const nz = Math.max(2, Math.ceil((max[2] - min[2]) / step) + 1)
  const ox = min[0], oy = min[1], oz = min[2]
  const vals = new Float32Array(nx * ny * nz)
  const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) vals[idx(i, j, k)] = field(ox + i * step, oy + j * step, oz + k * step)

  const cx = nx - 1, cy = ny - 1, cz = nz - 1
  const cellVert = new Int32Array(cx * cy * cz).fill(-1)
  const cidx = (i: number, j: number, k: number) => i + cx * (j + cy * k)
  const pos: number[] = []
  const corner = new Float32Array(8)
  const EDGES: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          const v = vals[idx(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]
          corner[c] = v
          if (v < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, n = 0
        for (const [a, b] of EDGES) {
          const va = corner[a], vb = corner[b]
          if (va < 0 === vb < 0) continue
          const t = va / (va - vb)
          sx += (a & 1) + ((b & 1) - (a & 1)) * t
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
          n++
        }
        cellVert[cidx(i, j, k)] = pos.length / 3
        pos.push(ox + (i + sx / n) * step, oy + (j + sy / n) * step, oz + (k + sz / n) * step)
      }

  // quads nas arestas da grade que trocam de sinal. Enrolamento do kit (`Geo.quad`): (a, c, b)
  const ind: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) ind.push(a, c, b, a, d, c)
    else ind.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < cz; k++)
    for (let j = 1; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        const v0 = vals[idx(i, j, k)], v1 = vals[idx(i + 1, j, k)]
        if (v0 < 0 !== v1 < 0) quad(cellVert[cidx(i, j - 1, k - 1)], cellVert[cidx(i, j, k - 1)], cellVert[cidx(i, j, k)], cellVert[cidx(i, j - 1, k)], v0 < 0)
      }
  for (let k = 1; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 1; i < cx; i++) {
        const v0 = vals[idx(i, j, k)], v1 = vals[idx(i, j + 1, k)]
        if (v0 < 0 !== v1 < 0) quad(cellVert[cidx(i - 1, j, k - 1)], cellVert[cidx(i - 1, j, k)], cellVert[cidx(i, j, k)], cellVert[cidx(i, j, k - 1)], v0 < 0)
      }
  for (let k = 0; k < cz; k++)
    for (let j = 1; j < cy; j++)
      for (let i = 1; i < cx; i++) {
        const v0 = vals[idx(i, j, k)], v1 = vals[idx(i, j, k + 1)]
        if (v0 < 0 !== v1 < 0) quad(cellVert[cidx(i - 1, j - 1, k)], cellVert[cidx(i, j - 1, k)], cellVert[cidx(i, j, k)], cellVert[cidx(i - 1, j, k)], v0 < 0)
      }

  const p = new Float32Array(pos)
  return { p, n: normais(field, p, step * 0.5), i: new Uint32Array(ind) }
}

/** Normais pelo gradiente do campo (diferenças centrais com meio-passo `e`). */
export function normais(field: Field, p: Float32Array, e: number): Float32Array {
  const n = new Float32Array(p.length)
  for (let v = 0; v < p.length; v += 3) {
    const x = p[v], y = p[v + 1], z = p[v + 2]
    let gx = field(x + e, y, z) - field(x - e, y, z)
    let gy = field(x, y + e, z) - field(x, y - e, z)
    let gz = field(x, y, z + e) - field(x, y, z - e)
    const l = Math.hypot(gx, gy, gz) || 1
    gx /= l; gy /= l; gz /= l
    n[v] = gx; n[v + 1] = gy; n[v + 2] = gz
  }
  return n
}

/** Relaxamento laplaciano leve (tira o serrilhado da grade sem encolher a forma). */
export function relax(m: Malha, iteracoes = 1, lambda = 0.3): Malha {
  const { p, i } = m
  const nv = p.length / 3
  const viz: number[][] = Array.from({ length: nv }, () => [])
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t], b = i[t + 1], c = i[t + 2]
    viz[a].push(b, c); viz[b].push(a, c); viz[c].push(a, b)
  }
  let cur = p
  for (let it = 0; it < iteracoes; it++) {
    const next = new Float32Array(cur.length)
    for (let v = 0; v < nv; v++) {
      const l = viz[v]
      if (!l.length) {
        next[v * 3] = cur[v * 3]; next[v * 3 + 1] = cur[v * 3 + 1]; next[v * 3 + 2] = cur[v * 3 + 2]
        continue
      }
      let sx = 0, sy = 0, sz = 0
      for (const u of l) { sx += cur[u * 3]; sy += cur[u * 3 + 1]; sz += cur[u * 3 + 2] }
      const q = l.length
      next[v * 3] = mixN(cur[v * 3], sx / q, lambda)
      next[v * 3 + 1] = mixN(cur[v * 3 + 1], sy / q, lambda)
      next[v * 3 + 2] = mixN(cur[v * 3 + 2], sz / q, lambda)
    }
    cur = next
  }
  return { p: cur, n: m.n, i }
}

/**
 * SIMPLIFICA a malha até ~`alvoTri` triângulos por colapso de arestas com quádricas (Garland–Heckbert):
 * tira vértice onde a superfície é quase plana e guarda onde ela dobra (vão entre cachos, forquilha).
 * Borda aberta (o corte da caixa embaixo do chão) fica travada; colapso que vira face ao avesso ou que
 * quebraria a malha (mais de 2 vizinhos em comum) é recusado. Depois, recalcule as normais pelo CAMPO
 * (`normais`) nos vértices finais: a sombra continua lisa com bem menos triângulos.
 */
export function simplificar(m: Malha, alvoTri: number): Malha {
  const nv = m.p.length / 3
  const P = Float64Array.from(m.p)
  const F = Int32Array.from(m.i)
  const nf = F.length / 3
  if (nf <= alvoTri) return m
  const vivaF = new Uint8Array(nf).fill(1)
  const Q = new Float64Array(nv * 10)
  const facesDe: number[][] = Array.from({ length: nv }, () => [])
  const nrm = (f: number): V3 | null => {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2]
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2]
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    const l = Math.hypot(x, y, z)
    return l < 1e-12 ? null : [x / l, y / l, z / l]
  }
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) facesDe[F[f * 3 + k]].push(f)
    const n = nrm(f)
    if (!n) continue
    const a = F[f * 3]
    const d = -(n[0] * P[a * 3] + n[1] * P[a * 3 + 1] + n[2] * P[a * 3 + 2])
    const q = [n[0] * n[0], n[0] * n[1], n[0] * n[2], n[0] * d, n[1] * n[1], n[1] * n[2], n[1] * d, n[2] * n[2], n[2] * d, d * d]
    for (let k = 0; k < 3; k++) {
      const v = F[f * 3 + k]
      for (let j = 0; j < 10; j++) Q[v * 10 + j] += q[j]
    }
  }
  // borda aberta: aresta com uma face só → trava os dois vértices
  const trava = new Uint8Array(nv)
  const contaAresta = new Map<number, number>()
  const chave = (a: number, b: number) => (a < b ? a * nv + b : b * nv + a)
  for (let f = 0; f < nf; f++)
    for (let k = 0; k < 3; k++) {
      const key = chave(F[f * 3 + k], F[f * 3 + ((k + 1) % 3)])
      contaAresta.set(key, (contaAresta.get(key) ?? 0) + 1)
    }
  for (const [key, n] of contaAresta)
    if (n !== 2) {
      trava[Math.floor(key / nv)] = 1
      trava[key % nv] = 1
    }
  const erro = (q: Float64Array | number[], o: number, x: number, y: number, z: number) =>
    q[o] * x * x + 2 * q[o + 1] * x * y + 2 * q[o + 2] * x * z + 2 * q[o + 3] * x + q[o + 4] * y * y + 2 * q[o + 5] * y * z + 2 * q[o + 6] * y + q[o + 7] * z * z + 2 * q[o + 8] * z + q[o + 9]
  const qq = new Float64Array(10)
  const custo = (a: number, b: number): [number, number, number, number] => {
    for (let j = 0; j < 10; j++) qq[j] = Q[a * 10 + j] + Q[b * 10 + j]
    const cands: V3[] = [
      [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]],
      [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]],
      [(P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2],
    ]
    let best = Infinity, bx = 0, by = 0, bz = 0
    for (const c of cands) {
      const e = erro(qq, 0, c[0], c[1], c[2])
      if (e < best) { best = e; bx = c[0]; by = c[1]; bz = c[2] }
    }
    // aresta curta primeiro em empate (evita fatias compridas)
    const L = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2
    return [Math.max(0, best) + L * 1e-4, bx, by, bz]
  }
  // fila de prioridade (heap binário) com carimbo de versão por vértice
  const ver = new Uint32Array(nv)
  const heap: { c: number; a: number; b: number; va: number; vb: number }[] = []
  const up = (i: number) => {
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heap[p].c <= heap[i].c) break
      ;[heap[p], heap[i]] = [heap[i], heap[p]]
      i = p
    }
  }
  const down = (i: number) => {
    for (;;) {
      const l = i * 2 + 1, r = l + 1
      let s = i
      if (l < heap.length && heap[l].c < heap[s].c) s = l
      if (r < heap.length && heap[r].c < heap[s].c) s = r
      if (s === i) break
      ;[heap[s], heap[i]] = [heap[i], heap[s]]
      i = s
    }
  }
  const push = (a: number, b: number) => {
    if (trava[a] || trava[b]) return
    heap.push({ c: custo(a, b)[0], a, b, va: ver[a], vb: ver[b] })
    up(heap.length - 1)
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) { heap[0] = last; down(0) }
    return top
  }
  for (const key of contaAresta.keys()) push(Math.floor(key / nv), key % nv)
  // vizinhos por marcador (sem Set): marca[x] = carimbo da consulta
  const marca = new Int32Array(nv)
  let carimbo = 0
  const vizinhos = (v: number, out: number[]) => {
    out.length = 0
    carimbo++
    for (const f of facesDe[v])
      if (vivaF[f])
        for (let k = 0; k < 3; k++) {
          const u = F[f * 3 + k]
          if (u !== v && marca[u] !== carimbo) { marca[u] = carimbo; out.push(u) }
        }
    return out
  }
  const va: number[] = [], vb: number[] = []
  let vivas = nf
  while (vivas > alvoTri && heap.length) {
    const e = pop()
    const { a, b } = e
    if (e.va !== ver[a] || e.vb !== ver[b]) continue
    // malha continua inteira: aresta interna tem exatamente 2 vizinhos em comum
    vizinhos(b, vb)
    vizinhos(a, va) // marca[] fica com os vizinhos de a
    if (marca[b] !== carimbo) continue
    let comum = 0
    for (const x of vb) if (marca[x] === carimbo) comum++
    if (comum !== 2) continue
    const [, x, y, z] = custo(a, b)
    // nenhuma face vira ao avesso
    const ox = P[a * 3], oy = P[a * 3 + 1], oz = P[a * 3 + 2], px = P[b * 3], py = P[b * 3 + 1], pz = P[b * 3 + 2]
    let ok = true
    for (const v of [a, b])
      for (const f of facesDe[v]) {
        if (!vivaF[f]) continue
        const fa = F[f * 3], fb = F[f * 3 + 1], fc = F[f * 3 + 2]
        if ((fa === a || fb === a || fc === a) && (fa === b || fb === b || fc === b)) continue
        const n0 = nrm(f)
        P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z
        P[b * 3] = x; P[b * 3 + 1] = y; P[b * 3 + 2] = z
        const n1 = nrm(f)
        P[a * 3] = ox; P[a * 3 + 1] = oy; P[a * 3 + 2] = oz
        P[b * 3] = px; P[b * 3 + 1] = py; P[b * 3 + 2] = pz
        if (n0 && (!n1 || n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.3)) { ok = false; break }
      }
    if (!ok) continue
    // colapsa b em a
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z
    for (let j = 0; j < 10; j++) Q[a * 10 + j] += Q[b * 10 + j]
    for (const f of facesDe[b]) {
      if (!vivaF[f]) continue
      let temA = false
      for (let k = 0; k < 3; k++) if (F[f * 3 + k] === a) temA = true
      if (temA) { vivaF[f] = 0; vivas--; continue }
      for (let k = 0; k < 3; k++) if (F[f * 3 + k] === b) F[f * 3 + k] = a
      facesDe[a].push(f)
    }
    facesDe[b] = []
    facesDe[a] = facesDe[a].filter((f) => vivaF[f] === 1)
    ver[a]++; ver[b]++
    for (const u of vizinhos(a, va)) push(a, u)
  }
  // compacta
  const novo = new Int32Array(nv).fill(-1)
  const pos: number[] = [], nor: number[] = [], ind: number[] = []
  for (let f = 0; f < nf; f++) {
    if (!vivaF[f]) continue
    for (let k = 0; k < 3; k++) {
      const v = F[f * 3 + k]
      if (novo[v] < 0) {
        novo[v] = pos.length / 3
        pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
        nor.push(m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2])
      }
      ind.push(novo[v])
    }
  }
  return { p: new Float32Array(pos), n: new Float32Array(nor), i: new Uint32Array(ind) }
}

/**
 * Oclusão de ambiente pelo campo (iq): anda pela normal e vê quanto o campo "fecha" antes do esperado.
 * 1 = aberto, 0 = enterrado. `passo` em metros (≈ tamanho da dobra que se quer escurecer).
 */
export function ao(field: Field, x: number, y: number, z: number, nx: number, ny: number, nz: number, passo: number, forca = 1): number {
  let occ = 0, w = 1
  for (let s = 1; s <= 5; s++) {
    const h = passo * s
    occ += (h - field(x + nx * h, y + ny * h, z + nz * h)) * w
    w *= 0.6
  }
  return clamp(1 - (forca * occ) / (passo * 2.2), 0, 1)
}
