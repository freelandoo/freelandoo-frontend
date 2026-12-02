// features/meu-mundo/engine/cena-codigo/sdf-pecas.ts — PEÇAS ORGÂNICAS POR CAMPO DE DISTÂNCIA para TODOS os Domínios.
// A técnica da árvore da Floresta da Lua (`sdf.ts`, a da arcada da Allineare) virou molde genérico:
//
//  • ROCHA: poliedro convexo de planos tortos unidos por `smax` (quina CHANFRADA macia, não aresta de faca),
//    lombo de ruído por cima, sulcos de camada (arenito) e capa de neve opcional (o campo INCHA no alto).
//  • ÁRVORE: tronco + raízes + galhos num campo só (contraforte e forquilha sem emenda) e copa de cachos
//    (elipsoides unidos por `smin`); folhas facetadas do tema por cima, só perto.
//  • TOCO: cilindro torto com raízes fundidas e o corte reto em cima.
//
// Cada forma é amostrada UMA vez por (estilo, variante) — Surface Nets → relaxamento → simplificação por
// quádricas em CADEIA (perto → longe → lod) → normal recalculada no campo → tom pela oclusão do campo.
// A cena só copia a malha guardada (giro + escala) com a cor do TEMA, que cada arquivo de peças passa
// (`EstiloRocha.cor`, `EstiloArvore.casca`). Assim a paleta e a "luz da ref" continuam em cada Domínio.

import { type Geo, type RGB, type V3 } from "./kit"
import type { Cena } from "./kit-cena"
import { face, mix, mul, rnd, sunK, tube, type Foliage } from "./kit-natureza"
import { ao, normais, relax, ruido, sdChain, sdEllipsoid, simplificar, smax, smin, surfaceNets, type Field, type Malha } from "./sdf"

type G = Geo

// ═══════════════ comum: guardar e despejar ═══════════════

/** Malha guardada + tom por vértice (0–1, já com a oclusão do campo). */
export interface Parte {
  m: Malha
  tom: Float32Array
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

function caixa(f: Field, min: V3, max: V3, passo: number) {
  return relax(surfaceNets(f, min, max, passo), 1, 0.3)
}

/** Simplifica a malha (fina ou do nível anterior) e recalcula a normal no campo. */
function nivelDe(base: Malha, f: Field, alvo: number, passo: number): Malha {
  const m = simplificar(base, alvo)
  m.n = normais(f, m.p, passo * 0.5)
  return m
}

/**
 * Copia a parte para o bloco: escala por eixo (ex, ey, ez), giro `rot` em torno de y, posição (x, y, z).
 * A normal passa pela inversa da escala (fica certa na pedra alongada). `cor(tom, py, nMundo)` dá a cor do tema;
 * o sol do kit (`sunK`) entra por cima, como em todas as peças.
 */
export function despejar(g: G, pt: Parte, x: number, y: number, z: number, ex: number, ey: number, ez: number, rot: number, cor: (t: number, py: number, n: V3, k: number) => RGB) {
  const ca = Math.cos(rot), sa = Math.sin(rot)
  const { m, tom } = pt
  const base = g.count
  for (let k = 0; k < tom.length; k++) {
    const px = m.p[k * 3] * ex, py = m.p[k * 3 + 1] * ey, pz = m.p[k * 3 + 2] * ez
    let nx = m.n[k * 3] / ex, ny = m.n[k * 3 + 1] / ey, nz = m.n[k * 3 + 2] / ez
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    const n: V3 = [nx * ca - nz * sa, ny, nx * sa + nz * ca]
    g.v([x + px * ca - pz * sa, y + py, z + px * sa + pz * ca], n, mul(cor(tom[k], m.p[k * 3 + 1], n, k), sunK(n)))
  }
  for (let k = 0; k < m.i.length; k++) g.i.push(base + m.i[k])
}

/** Cor da copa pelo tom: sombra funda → meio → topo claro (a paleta do tema). */
export const corFolhagem = (f: Foliage) => (t: number): RGB => (t < 0.5 ? mix(mul(f.dark, 0.7), f.mid, t * 2) : mix(f.mid, f.hi, t * 2 - 1))

// ═══════════════ ROCHA ═══════════════

/**
 * Forma de uma família de rochas. Coordenadas NORMALIZADAS: raio ≈ 1 no chão, topo ≈ 1 de altura, pé
 * enterrado até −0,4 (o corte da caixa fica embaixo do chão e nunca aparece).
 */
export interface FormaRocha {
  /** planos de lado (5–9): mais = mais redonda */
  lados: number
  /** largura do chanfro (m normalizados): 0,05 = quina viva de basalto · 0,3 = matacão rolado */
  chanfro: number
  /** lombo de ruído (amplitude) */
  lombo: number
  /** inclinação dos lados para dentro (0 = paredes de pé; 0,4 = pirâmide) */
  afina: number
  /** planos do topo (1–3) e quanto eles caem (rad) */
  topos: number
  queda: number
  /** sulcos horizontais de camada (arenito): amplitude e camadas por unidade de altura */
  sulco?: number
  camadas?: number
  /** capa de neve: espessura no alto (o campo incha onde a face olha para cima) */
  neve?: number
  /** picos (iceberg): 0 = topo plano de planos, 1 = um pico alto fora do eixo */
  pico?: number
  /** triângulos por nível: [lod 0, lod 1] */
  tri: [number, number]
}

export interface EstiloRocha {
  chave: string
  forma: FormaRocha
  /**
   * Cor do vértice: `t` = tom (oclusão e contato), `yN` = altura normalizada (0 pé … 1 topo), `n` = normal no
   * MUNDO (a luz da ref vem de um lado fixo), `neve` = 0–1 onde a capa cobre, `k` = índice (sorteio estável).
   */
  cor: (t: number, yN: number, n: V3, neve: number, k: number) => RGB
}

interface RochaMolde {
  partes: [Parte, Parte]
  /** 0–1 por vértice: onde a capa de neve cobre (para a cor) */
  neve: [Float32Array, Float32Array]
  topo: number
}
const ROCHA_CACHE = new Map<string, RochaMolde>()
const VARIANTES_ROCHA = 6

function campoRocha(F: FormaRocha, v: number): { f: Field; capa: (x: number, y: number, z: number) => number; topo: number } {
  const r = (q: number) => rnd(v * 31 + 7, q)
  const cy = 0.35
  type Pl = [number, number, number, number] // nx, ny, nz, o
  const pls: Pl[] = []
  const a0 = r(1) * Math.PI * 2
  for (let i = 0; i < F.lados; i++) {
    const a = a0 + ((i + (r(10 + i) - 0.5) * 0.55) / F.lados) * Math.PI * 2
    const phi = F.afina * (0.6 + r(20 + i) * 0.8) + (r(30 + i) - 0.5) * 0.25
    const R = 0.86 + r(40 + i) * 0.2
    const nx = Math.cos(a) * Math.cos(phi), ny = Math.sin(phi), nz = Math.sin(a) * Math.cos(phi)
    pls.push([nx, ny, nz, R * Math.cos(phi)])
  }
  // topo: planos caídos para lados sorteados, passando perto de y = 1 (fora do eixo)
  const sx = (r(50) - 0.5) * 0.3, sz = (r(51) - 0.5) * 0.3
  const topo = 0.92 + r(52) * 0.16
  for (let i = 0; i < F.topos; i++) {
    const ta = r(60 + i) * Math.PI * 2, q = F.queda * (0.5 + r(70 + i) * 0.7)
    const nx = Math.cos(ta) * Math.sin(q), ny = Math.cos(q), nz = Math.sin(ta) * Math.sin(q)
    const o = nx * sx + ny * (topo - cy) + nz * sz
    pls.push([nx, ny, nz, o])
  }
  pls.push([0, -1, 0, cy + 0.42]) // pé enterrado
  const pico = F.pico ?? 0
  const pk: V3 = [sx * 2.2, 0, sz * 2.2]
  const k = F.chanfro
  const base: Field = (x, y, z) => {
    const dy = y - cy
    let d = -Infinity
    for (const p of pls) {
      const e = p[0] * x + p[1] * dy + p[2] * z - p[3]
      d = d === -Infinity ? e : smax(d, e, k)
    }
    if (pico > 0) {
      // pico: cone torto que sobe do meio (iceberg)
      const hx = x - pk[0] * (y / 1.6), hz = z - pk[2] * (y / 1.6)
      const cone = (Math.hypot(hx, hz) - (1.65 * pico - y) * 0.55) * 0.85
      d = smin(d, smax(cone, -y - 0.4, 0.1), 0.25)
    }
    return d
  }
  const neve = F.neve ?? 0
  // capa: 0 embaixo → 1 no alto; a língua escorre por um lado (ruído largo)
  const capa = (x: number, y: number, z: number) => {
    if (!neve) return 0
    const lim = 0.55 + ruido(x * 1.3 + v, 0, z * 1.3) * 0.4
    return clamp01((y / topo - lim) * 5)
  }
  const f: Field = (x, y, z) => {
    let d = base(x, y, z)
    if (d > 0.35 || d < -0.35) return d
    d += ruido(x * 2.1 + v, y * 2.1, z * 2.1) * F.lombo + ruido(x * 5.3, y * 5.3 + v, z * 5.3) * F.lombo * 0.35
    if (F.sulco) {
      const t = y * (F.camadas ?? 6) + ruido(x * 0.9, v, z * 0.9) * 0.8
      const fr = t - Math.floor(t)
      d += F.sulco * Math.max(0, 1 - Math.abs(fr - 0.5) * 6) // sulco fino entre camadas
    }
    if (neve) d -= neve * capa(x, y, z)
    return d
  }
  return { f, capa, topo: topo + (neve ? neve * 0.8 : 0) + pico * 0.65 }
}

function rochaMolde(E: EstiloRocha, v: number): RochaMolde {
  const key = E.chave + "|" + v
  let M = ROCHA_CACHE.get(key)
  if (M) return M
  const F = E.forma
  const { f, capa, topo } = campoRocha(F, v)
  const passo = 0.085
  const top = topo + 0.25
  const fina = caixa(f, [-1.5, -0.45, -1.5], [1.5, top, 1.5], passo)
  const m0 = nivelDe(fina, f, F.tri[0], passo)
  const m1 = nivelDe(m0, f, F.tri[1], passo)
  const tudo: Field = (x, y, z) => Math.min(f(x, y, z), y + 0.02)
  const tomDe = (m: Malha) => {
    const t = new Float32Array(m.p.length / 3)
    for (let k = 0; k < t.length; k++) {
      const x = m.p[k * 3], y = m.p[k * 3 + 1], z = m.p[k * 3 + 2]
      const o = ao(tudo, x, y, z, m.n[k * 3], m.n[k * 3 + 1], m.n[k * 3 + 2], 0.09, 0.85)
      const pe = 0.66 + 0.34 * clamp01((y + 0.05) / 0.4) // contato no chão
      t[k] = o * pe
    }
    return t
  }
  const neveDe = (m: Malha) => {
    const t = new Float32Array(m.p.length / 3)
    if (F.neve) for (let k = 0; k < t.length; k++) t[k] = clamp01(capa(m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2]) * 1.4 - 0.15) * clamp01(m.n[k * 3 + 1] * 2.2 - 0.1)
    return t
  }
  M = { partes: [{ m: m0, tom: tomDe(m0) }, { m: m1, tom: tomDe(m1) }], neve: [neveDe(m0), neveDe(m1)], topo }
  ROCHA_CACHE.set(key, M)
  return M
}

/**
 * ROCHA POR CAMPO. `w` = meia largura (m), `h` = altura (m) do corpo sem neve, `ax` = alongamento em x, `rot` =
 * giro. `y` = base (normalmente 0; o `assentar` da cena sobe tudo). Devolve a altura total (com a capa).
 */
export function rochaCampo(c: Cena, x: number, z: number, w: number, h: number, seed: number, lod: number, E: EstiloRocha, o: { rot?: number; ax?: number; y?: number; geo?: G } = {}) {
  const v = (Math.abs(Math.floor(seed * 7 + 3)) % VARIANTES_ROCHA) + 1
  const M = rochaMolde(E, v)
  const nv = lod > 0 ? 1 : 0
  const pt = M.partes[nv], nev = M.neve[nv]
  const rot = o.rot ?? rnd(seed, 91) * Math.PI * 2
  const ax = o.ax ?? 1
  const ey = h
  const tp = M.topo
  despejar(o.geo ?? c.geo(x, z), pt, x, o.y ?? 0, z, w * ax, ey, w, rot, (t, py, n, k) => E.cor(t, clamp01(py / tp), n, nev[k], k))
  return h * tp
}

// ═══════════════ ÁRVORE ═══════════════

/** Esqueleto e copa de uma família de árvores (escala de 12 m; a cena escala por h/12). */
export interface EstiloArvore {
  chave: string
  /** forquilha (m, na árvore de 12 m) e quanto o tronco inclina */
  forquilha: number
  inclina: number
  /** raio do tronco no pé e na forquilha */
  raio: [number, number]
  raizes: number
  /** galhos grossos: quantos, alcance (fração de 12 m), altura da ponta (fração), raio na forquilha */
  galhos: { n: number; alcance: number; alto: number; raio: number }
  /** galho-guia no meio subindo até esta altura (m), 0 = sem */
  guia: number
  /** copa: raio do cacho (m), achatamento (ry/rx), cachos extra por galho (para fora e mais baixo), cacho do topo */
  copa: { r: number; achata: number; extra: number; topo: number; miolo: boolean; corteFundo: number }
  /** tronco torto pelo vento (bétula do Cânion): a copa corre para um lado */
  vento?: number
  /** cor da casca: tom, altura (m na árvore de 12 m), normal no mundo */
  casca: (t: number, y: number, n: V3) => RGB
  /** folhas facetadas por cima da copa (só perto): quantas e tamanho (m) */
  folhas?: { n: number; s: number }
  /** raminhos finos por baixo da copa (só perto) */
  ramos?: boolean
  /** triângulos por nível (casca, copa): perto, longe, lod */
  tri: [[number, number], [number, number], [number, number]]
}

interface ArvMolde {
  casca: Parte
  copa: Parte
  /** pontos na pele da copa para as folhas facetadas (posição + normal) */
  folhas: { p: V3; n: V3 }[]
  ramos: [V3, V3][]
  pontas: V3[]
}
const ARV_CACHE = new Map<string, ArvMolde>()
const ARV_FINA = new Map<string, { casca: Malha; copa: Malha; fC: Field; fF: Field; tudo: Field; lombos: { c: V3; r: V3 }[]; folhas: { p: V3; n: V3 }[]; ramos: [V3, V3][]; pontas: V3[] }>()
const VARIANTES_ARV = 5

/** Cadeia com esfera envolvente: longe dela, a distância à esfera basta (corte barato). */
function cadeia(pts: V3[], radii: number[], k: number) {
  const c: V3 = [0, 0, 0]
  for (const p of pts) for (let a = 0; a < 3; a++) c[a] += p[a] / pts.length
  let R = 0
  pts.forEach((p, i) => (R = Math.max(R, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + radii[i])))
  return (x: number, y: number, z: number, dAtual: number, folga: number) => {
    const far = Math.hypot(x - c[0], y - c[1], z - c[2]) - R
    return far > dAtual + folga ? far : sdChain(x, y, z, pts, radii, k)
  }
}

function arvoreFina(E: EstiloArvore, v: number) {
  const key = E.chave + "|" + v
  const pronto = ARV_FINA.get(key)
  if (pronto) return pronto
  const r = (q: number) => rnd(v * 13 + 5, q)
  const la = r(1) * 6.28, lean = E.inclina * (0.6 + r(2) * 0.8)
  const dx = Math.cos(la), dz = Math.sin(la)
  const vento = E.vento ?? 0
  const fy = E.forquilha
  const curva = (t: number) => (vento ? Math.sin(t * Math.PI * 0.8) * vento : t * lean)
  const p1: V3 = [dx * curva(0.3), fy * 0.3, dz * curva(0.3)]
  const p2: V3 = [dx * curva(0.65), fy * 0.65, dz * curva(0.65)]
  const fork: V3 = [dx * curva(1), fy, dz * curva(1)]
  const [r0, r1] = E.raio
  const tronco = cadeia([[0, -0.6, 0], p1, p2, fork], [r0, r0 * 0.78 + r1 * 0.22, r0 * 0.4 + r1 * 0.6, r1], 0.4)
  const raizes: ReturnType<typeof cadeia>[] = []
  for (let i = 0; i < E.raizes; i++) {
    const a = (i / E.raizes) * Math.PI * 2 + r(3) * 2 + (r(60 + i) - 0.5) * 0.5
    const ca = Math.cos(a), sa = Math.sin(a), L = r0 * (2.4 + r(64 + i) * 1.1)
    raizes.push(cadeia([[ca * r0 * 0.25, r0 * 2.1, sa * r0 * 0.25], [ca * r0 * 1.1, r0 * 0.5, sa * r0 * 1.1], [ca * L, -0.6, sa * L]], [r0 * 0.5, r0 * 0.36, r0 * 0.22], 0.35))
  }
  const galhos: ReturnType<typeof cadeia>[] = []
  const pontas: V3[] = []
  const angs: number[] = []
  const a0 = r(4) * 6.28
  const G = E.galhos
  for (let i = 0; i < G.n; i++) {
    const a = a0 + (i / G.n) * Math.PI * 2 + (r(5 + i) - 0.5) * 0.7
    const ca = Math.cos(a) + dx * vento * 0.25, sa = Math.sin(a) + dz * vento * 0.25
    const R = 12 * (G.alcance + (r(10 + i) - 0.5) * 0.06)
    const ty = 12 * (G.alto + (r(14 + i) - 0.5) * 0.05)
    const mid: V3 = [fork[0] + ca * R * 0.42, fy + (ty - fy) * 0.55, fork[2] + sa * R * 0.42]
    const tip: V3 = [fork[0] + ca * R, ty, fork[2] + sa * R]
    galhos.push(cadeia([fork, mid, tip], [G.raio, G.raio * 0.74, G.raio * 0.5], 0.3))
    pontas.push(tip)
    angs.push(a)
  }
  if (E.guia > 0) galhos.push(cadeia([fork, [fork[0] + 0.15, (fy + E.guia) / 2, fork[2] - 0.1], [fork[0], E.guia, fork[2]]], [G.raio * 0.8, G.raio * 0.6, G.raio * 0.45], 0.3))

  const fC: Field = (x, y, z) => {
    let d = tronco(x, y, z, Infinity, 0)
    for (const rz of raizes) d = smin(d, rz(x, y, z, d, 0.9), 0.9)
    for (const g of galhos) d = smin(d, g(x, y, z, d, 0.6), 0.6)
    return d > 0.35 || d < -0.35 ? d : d + ruido(x * 1.6, y * 0.22, z * 1.6) * 0.1
  }

  // copa: um cacho em cada ponta de galho (+ extras para fora e mais baixos), cacho do topo e miolo
  const C = E.copa
  const lombos: { c: V3; r: V3 }[] = []
  pontas.forEach((tp, i) => {
    const a = angs[i]
    lombos.push({ c: [tp[0], tp[1] + C.r * 0.35, tp[2]], r: [C.r, C.r * C.achata, C.r] })
    for (let e = 0; e < C.extra; e++) {
      const b = a + (e % 2 ? 0.7 : -0.7) * (0.6 + rnd(v, i, 30 + e) * 0.5)
      const q = C.r * (0.62 + rnd(v, i, 40 + e) * 0.2)
      lombos.push({ c: [tp[0] + Math.cos(b) * C.r * 0.85, tp[1] - C.r * 0.15 + (rnd(v, i, 50 + e) - 0.5) * 0.6, tp[2] + Math.sin(b) * C.r * 0.85], r: [q, q * C.achata, q] })
    }
  })
  let cx = 0, cz = 0, cyMax = 0
  for (const l of lombos) { cx += l.c[0] / lombos.length; cz += l.c[2] / lombos.length; cyMax = Math.max(cyMax, l.c[1]) }
  if (C.topo > 0) lombos.push({ c: [cx, cyMax + C.r * 0.45, cz], r: [C.r * C.topo, C.r * C.topo * C.achata, C.r * C.topo] })
  if (C.miolo) {
    let raio = 0
    for (const l of lombos) raio = Math.max(raio, Math.hypot(l.c[0] - cx, l.c[2] - cz))
    lombos.push({ c: [cx, cyMax, cz], r: [raio * 0.85, C.r * 0.9, raio * 0.85] })
  }
  let y0 = Infinity
  for (const l of lombos) y0 = Math.min(y0, l.c[1] - l.r[1])
  const corte = y0 + C.corteFundo
  const fF: Field = (x, y, z) => {
    let d = Infinity
    for (const l of lombos) {
      const e = sdEllipsoid(x - l.c[0], y - l.c[1], z - l.c[2], l.r[0], l.r[1], l.r[2])
      d = d === Infinity ? e : smin(d, e, 0.3)
    }
    if (d < 0.8 && d > -0.8) d += ruido(x * 0.7 + v, y * 0.7, z * 0.7) * 0.28 + ruido(x * 1.7, y * 1.7 + v, z * 1.7) * 0.12
    return C.corteFundo > 0 ? smax(d, corte - y, 0.8) : d
  }
  const tudo: Field = (x, y, z) => Math.min(fC(x, y, z), fF(x, y, z), y + 0.05)

  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, yT = -Infinity
  for (const l of lombos) {
    x0 = Math.min(x0, l.c[0] - l.r[0]); x1 = Math.max(x1, l.c[0] + l.r[0])
    z0 = Math.min(z0, l.c[2] - l.r[2]); z1 = Math.max(z1, l.c[2] + l.r[2]); yT = Math.max(yT, l.c[1] + l.r[1])
  }
  let gx0 = -r0 * 4, gx1 = r0 * 4, gz0 = -r0 * 4, gz1 = r0 * 4, gy1 = fy
  for (const p of [...pontas, fork]) {
    gx0 = Math.min(gx0, p[0] - 1); gx1 = Math.max(gx1, p[0] + 1); gz0 = Math.min(gz0, p[2] - 1); gz1 = Math.max(gz1, p[2] + 1); gy1 = Math.max(gy1, p[1] + 1)
  }
  gy1 = Math.max(gy1, E.guia + 1)
  const casca = caixa(fC, [gx0, -0.4, gz0], [gx1, gy1, gz1], 0.42)
  const copa = caixa(fF, [x0 - 1.2, Math.max(0.5, y0 - 1.2), z0 - 1.2], [x1 + 1.2, yT + 1.2, z1 + 1.2], 0.62)

  // pontos para as folhas facetadas: vértices da copa fina que olham para fora e para cima (espaçados)
  const folhas: { p: V3; n: V3 }[] = []
  if (E.folhas) {
    const nv = copa.p.length / 3
    const passo = Math.max(1, Math.floor(nv / (E.folhas.n * 1.6)))
    for (let k = Math.floor(r(80) * passo); k < nv && folhas.length < E.folhas.n; k += passo) {
      const ny = copa.n[k * 3 + 1]
      if (ny < -0.35) continue
      folhas.push({ p: [copa.p[k * 3], copa.p[k * 3 + 1], copa.p[k * 3 + 2]], n: [copa.n[k * 3], ny, copa.n[k * 3 + 2]] })
    }
  }
  const ramos: [V3, V3][] = []
  if (E.ramos)
    pontas.forEach((p, i) => {
      for (const s of [-1, 1]) {
        const b = angs[i] + s * (0.85 + rnd(v, 20 + i) * 0.3)
        ramos.push([[p[0] * 0.8 + fork[0] * 0.2, p[1] - 0.5, p[2] * 0.8 + fork[2] * 0.2], [p[0] + Math.cos(b) * 1.4, p[1] + 0.1, p[2] + Math.sin(b) * 1.4]])
      }
    })
  const out = { casca, copa, fC, fF, tudo, lombos, folhas, ramos, pontas }
  ARV_FINA.set(key, out)
  return out
}

function arvoreMolde(E: EstiloArvore, v: number, nivel: 0 | 1 | 2): ArvMolde {
  const key = E.chave + "|" + v + "|" + nivel
  let M = ARV_CACHE.get(key)
  if (M) return M
  const F = arvoreFina(E, v)
  const antes = nivel > 0 ? arvoreMolde(E, v, (nivel - 1) as 0 | 1) : null
  const [tC, tF] = E.tri[nivel]
  const mC = nivelDe(antes ? antes.casca.m : F.casca, F.fC, tC, 0.42)
  const mF = nivelDe(antes ? antes.copa.m : F.copa, F.fF, tF, 0.62)
  const tomC = new Float32Array(mC.p.length / 3)
  for (let k = 0; k < tomC.length; k++) {
    const x = mC.p[k * 3], y = mC.p[k * 3 + 1], z = mC.p[k * 3 + 2]
    const o = ao(F.tudo, x, y, z, mC.n[k * 3], mC.n[k * 3 + 1], mC.n[k * 3 + 2], 0.32, 0.9)
    tomC[k] = o * (0.62 + 0.38 * clamp01((y + 0.1) / 2.2))
  }
  let yb = Infinity, yt = -Infinity
  for (const l of F.lombos) { yb = Math.min(yb, l.c[1] - l.r[1]); yt = Math.max(yt, l.c[1] + l.r[1]) }
  const tomF = new Float32Array(mF.p.length / 3)
  for (let k = 0; k < tomF.length; k++) {
    const x = mF.p[k * 3], y = mF.p[k * 3 + 1], z = mF.p[k * 3 + 2]
    const ny = mF.n[k * 3 + 1]
    const o = ao(F.tudo, x, y, z, mF.n[k * 3], ny, mF.n[k * 3 + 2], 0.42, 1.05)
    const alto = clamp01((y - yb) / Math.max(1, yt - yb))
    // tom do PRÓPRIO cacho (topo claro, base escura): é o que faz cada cacho ler separado
    let lt = 0.5, best = Infinity
    for (const l of F.lombos) {
      const e = sdEllipsoid(x - l.c[0], y - l.c[1], z - l.c[2], l.r[0], l.r[1], l.r[2])
      if (e < best) { best = e; lt = 0.5 + 0.5 * Math.max(-1, Math.min(1, (y - l.c[1]) / l.r[1])) }
    }
    const t = 0.08 + 0.36 * lt + 0.26 * (0.5 + 0.5 * ny) + 0.3 * alto + ruido(x * 0.5, y * 0.5, z * 0.5 + v) * 0.14
    tomF[k] = clamp01(t) * (0.35 + 0.65 * o)
  }
  M = { casca: { m: mC, tom: tomC }, copa: { m: mF, tom: tomF }, folhas: nivel === 0 ? F.folhas : [], ramos: nivel === 0 ? F.ramos : [], pontas: F.pontas }
  ARV_CACHE.set(key, M)
  return M
}

/** Folha facetada: losango de 2 triângulos sobre a pele da copa (normal `n`), girado pelo sorteio. */
function folhaFacetada(g: G, p: V3, n: V3, s: number, f: Foliage, seed: number) {
  const ref: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  let a: V3 = [n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]]
  const la = Math.hypot(a[0], a[1], a[2]) || 1
  a = [a[0] / la, a[1] / la, a[2] / la]
  const b: V3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
  const rot = rnd(seed, 1) * Math.PI
  const ca = Math.cos(rot), sa = Math.sin(rot)
  const u: V3 = [a[0] * ca + b[0] * sa, a[1] * ca + b[1] * sa, a[2] * ca + b[2] * sa]
  const w: V3 = [b[0] * ca - a[0] * sa, b[1] * ca - a[1] * sa, b[2] * ca - a[2] * sa]
  const P = (du: number, dv: number, dn = 0): V3 => [p[0] + (u[0] * du + w[0] * dv + n[0] * dn) * s, p[1] + (u[1] * du + w[1] * dv + n[1] * dn) * s, p[2] + (u[2] * du + w[2] * dv + n[2] * dn) * s]
  const t = (Math.max(0, n[1]) * 0.5 + 0.5) * 0.7 + rnd(seed, 2) * 0.4
  const cor = t < 0.4 ? mix(f.dark, f.mid, 0.5) : t < 0.78 ? f.mid : f.hi
  face(g, [P(-1, 0, 0.05), P(0, 0.62, 0.3), P(0, -0.62, 0.3)], mix(cor, f.dark, 0.25), n)
  face(g, [P(1, 0, 0.05), P(0, -0.62, 0.3), P(0, 0.62, 0.3)], cor, n)
}

/**
 * ÁRVORE POR CAMPO: (x, z) pé, `h` altura, `folhagem` paleta da copa, `perto` = junto do caminho (folhas
 * facetadas e raminhos). Põe a caixa do tronco. Devolve as pontas dos galhos no mundo (para lanternas etc.).
 */
export function arvoreCampo(c: Cena, x: number, z: number, h: number, seed: number, lod: number, E: EstiloArvore, folhagem: Foliage, o: { perto?: boolean; geo?: G; caixa?: boolean; y?: number } = {}) {
  const perto = o.perto ?? true
  const nivel: 0 | 1 | 2 = lod > 0 ? 2 : perto ? 0 : 1
  const v = (Math.abs(Math.floor(seed)) % VARIANTES_ARV) + 1
  const M = arvoreMolde(E, v, nivel)
  const s = h / 12
  const rot = rnd(seed, 97) * Math.PI * 2
  const g = o.geo ?? c.geo(x, z)
  const y = o.y ?? 0
  despejar(g, M.casca, x, y, z, s, s, s, rot, (t, py, n) => E.casca(t, py, n))
  const cf = corFolhagem(folhagem)
  despejar(g, M.copa, x, y, z, s, s, s, rot, (t) => cf(t))
  const ca = Math.cos(rot), sa = Math.sin(rot)
  const W = (p: V3): V3 => [x + (p[0] * ca - p[2] * sa) * s, y + p[1] * s, z + (p[0] * sa + p[2] * ca) * s]
  const Wn = (n: V3): V3 => [n[0] * ca - n[2] * sa, n[1], n[0] * sa + n[2] * ca]
  if (E.folhas) M.folhas.forEach((f, k) => folhaFacetada(g, W(f.p), Wn(f.n), E.folhas!.s * s * (0.8 + rnd(seed, k, 5) * 0.4), folhagem, seed * 97 + k))
  for (const [a, b] of M.ramos) tube(g, W(a), W(b), 0.14 * s, 0.05 * s, 3, () => E.casca(0.9, 8, [0, 1, 0]), false)
  if (o.caixa ?? true) c.block(x, z, Math.max(0.3, E.raio[0] * s * 1.1), Math.max(0.3, E.raio[0] * s * 1.1), h)
  return M.pontas.map(W)
}

// ═══════════════ TOCO ═══════════════

const TOCO_CACHE = new Map<string, { partes: [Parte, Parte]; topo: number }>()

/**
 * TOCO POR CAMPO (altura normalizada 1, raio 1): tronco torto que alarga no pé em raízes fundidas e corte
 * reto em cima (o anel do corte é do chamador). Devolve a altura do corte para o anel.
 */
export function tocoCampo(c: Cena, x: number, z: number, r: number, h: number, seed: number, lod: number, cor: (t: number, yN: number, n: V3, topo: boolean) => RGB, geo?: G) {
  const v = (Math.abs(Math.floor(seed)) % 4) + 1
  const key = "toco|" + v
  let M = TOCO_CACHE.get(key)
  if (!M) {
    const rr = (q: number) => rnd(v * 17 + 3, q)
    const raizes: ReturnType<typeof cadeia>[] = []
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rr(1) * 2
      raizes.push(cadeia([[Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3], [Math.cos(a) * 1.2, 0.05, Math.sin(a) * 1.2], [Math.cos(a) * 1.7, -0.35, Math.sin(a) * 1.7]], [0.42, 0.28, 0.16], 0.2))
    }
    const tronco = cadeia([[0, -0.5, 0], [0.05, 0.5, -0.04], [0.08, 1.4, 0]], [0.95, 0.88, 0.82], 0.2)
    const f: Field = (x, y, z) => {
      let d = tronco(x, y, z, Infinity, 0)
      for (const q of raizes) d = smin(d, q(x, y, z, d, 0.5), 0.5)
      d = smax(d, y - 1 - ruido(x * 2, 0, z * 2 + v) * 0.12, 0.06) // corte (um pouco torto)
      return d > 0.3 || d < -0.3 ? d : d + ruido(x * 3.5, y * 0.6, z * 3.5) * 0.08
    }
    const fina = caixa(f, [-2.2, -0.45, -2.2], [2.2, 1.4, 2.2], 0.1)
    const m0 = nivelDe(fina, f, 160, 0.1)
    const m1 = nivelDe(m0, f, 60, 0.1)
    const tudo: Field = (x, y, z) => Math.min(f(x, y, z), y + 0.02)
    const tomDe = (m: Malha) => {
      const t = new Float32Array(m.p.length / 3)
      for (let k = 0; k < t.length; k++) {
        const px = m.p[k * 3], py = m.p[k * 3 + 1], pz = m.p[k * 3 + 2]
        t[k] = ao(tudo, px, py, pz, m.n[k * 3], m.n[k * 3 + 1], m.n[k * 3 + 2], 0.1, 0.8) * (0.66 + 0.34 * clamp01((py + 0.05) / 0.5))
      }
      return t
    }
    M = { partes: [{ m: m0, tom: tomDe(m0) }, { m: m1, tom: tomDe(m1) }], topo: 1 }
    TOCO_CACHE.set(key, M)
  }
  const rot = rnd(seed, 33) * Math.PI * 2
  despejar(geo ?? c.geo(x, z), M.partes[lod > 0 ? 1 : 0], x, 0, z, r, h, r, rot, (t, py, n) => cor(t, py, n, n[1] > 0.8 && py > 0.85))
  return h
}

