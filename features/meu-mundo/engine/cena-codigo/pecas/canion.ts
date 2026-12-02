// features/meu-mundo/engine/cena-codigo/pecas/canion.ts — PEÇAS COPIADAS do CÂNION DAS TEMPESTADES (Zéphyra) pela
// cópia minuciosa (skill meu-mundo-cenario-codigo, `copia.md`). Inventário:
// `MEU MUNDO 3D/pipeline/pecas-codigo/copia/inventario/canion.json` (recortes das refs canion-1..3).
//
// A linguagem das refs: ARENITO vermelho em BLOCOS de faces planas e quinas chanfradas (tampa mais clara, o lado
// à sombra quase vinho), faixas CREME finas nos paredões, folhagem amarela e laranja feita de FOLHAS facetadas
// (losangos, não bolas lisas), tronco de bétula BRANCO com riscos escuros, capim verde-amarelado em lâminas,
// pedra creme lavrada nas ruínas e cristal CIANO aceso. Contrato: (c, x, z, ang, …, lod).

import { type RGB, type V3 } from "../kit"
import type { Cena } from "../kit-cena"
import { blob, face, LAJE_ESP, lajeEspessa, mix, mul, rnd, tube, type Foliage, type MesaOut } from "../kit-natureza"
import { arvoreCampo, rochaCampo, type EstiloArvore, type EstiloRocha } from "../sdf-pecas"
import { quadro } from "./orbital"
import { arco, bloq, cx, poli, tronco } from "./fabrica"

// ── paleta (recortes do inventário; luz de dia — a tempestade escurece pela luz da cena) ──
export const VERM: RGB = [0.82, 0.37, 0.3]
export const VERM_CL: RGB = [0.94, 0.54, 0.44]
export const VERM_ESC: RGB = [0.56, 0.22, 0.2]
export const CREME: RGB = [0.95, 0.84, 0.7]
export const CREME_ESC: RGB = [0.78, 0.66, 0.54]
export const PEDRA: RGB = [0.9, 0.84, 0.76] // pedra creme lavrada (ruínas, lajes)
export const PEDRA_ESC: RGB = [0.7, 0.62, 0.56]
export const MADEIRA: RGB = [0.5, 0.32, 0.2]
export const MADEIRA_ESC: RGB = [0.34, 0.2, 0.13]
export const BETULA: RGB = [0.94, 0.92, 0.88]
export const CAPIM: RGB = [0.7, 0.82, 0.22]
export const CAPIM_ESC: RGB = [0.44, 0.6, 0.16]
export const PLUMA: RGB = [1, 0.97, 0.88]
export const CIANO: RGB = [0.4, 0.95, 1]
export const CIANO_CL: RGB = [0.86, 1, 1]
export const CIANO_ESC: RGB = [0.16, 0.6, 0.86]
export const AMARELO: Foliage = { dark: [0.86, 0.6, 0.06], mid: [1, 0.82, 0.14], hi: [1, 0.96, 0.46] }
export const LARANJA: Foliage = { dark: [0.86, 0.32, 0.04], mid: [1, 0.52, 0.08], hi: [1, 0.74, 0.26] }
export const OCRE: Foliage = { dark: [0.62, 0.36, 0.06], mid: [0.94, 0.62, 0.12], hi: [1, 0.84, 0.3] }

type G = ReturnType<Cena["geo"]>

/** Área jogável (±80 m): a chave do bloco nunca sai dela (a geometria fica onde está). */
const LIM = 79.5
const dentro = (v: number) => Math.max(-LIM, Math.min(LIM, v))
const geoEm = (c: Cena, x: number, z: number) => c.geo(dentro(x), dentro(z))
const luzEm = (c: Cena, x: number, z: number) => c.glow(dentro(x), dentro(z))

/** Folha facetada: losango de 2 triângulos (frente clara, quebra no meio) virado para fora do centro `ctr`. */
function folha(g: G, p: V3, ctr: V3, s: number, f: Foliage, seed: number) {
  const nx = p[0] - ctr[0], ny = p[1] - ctr[1], nz = p[2] - ctr[2]
  const L = Math.hypot(nx, ny, nz) || 1
  const n: V3 = [nx / L, ny / L, nz / L]
  // base perpendicular à normal
  const ref: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  let a: V3 = [n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]]
  const la = Math.hypot(...a)
  a = [a[0] / la, a[1] / la, a[2] / la]
  const b: V3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
  const rot = rnd(seed, 1) * Math.PI
  const ca = Math.cos(rot), sa = Math.sin(rot)
  const u: V3 = [a[0] * ca + b[0] * sa, a[1] * ca + b[1] * sa, a[2] * ca + b[2] * sa]
  const v: V3 = [b[0] * ca - a[0] * sa, b[1] * ca - a[1] * sa, b[2] * ca - a[2] * sa]
  const P = (du: number, dv: number, dn = 0): V3 => [p[0] + u[0] * du * s + v[0] * dv * s + n[0] * dn * s, p[1] + u[1] * du * s + v[1] * dv * s + n[1] * dn * s, p[2] + u[2] * du * s + v[2] * dv * s + n[2] * dn * s]
  const up = Math.max(0, n[1]) * 0.5 + 0.5
  const t = up * 0.7 + rnd(seed, 2) * 0.4
  const cor = t < 0.4 ? mix(f.dark, f.mid, 0.5) : t < 0.78 ? f.mid : f.hi
  face(g, [P(-1, 0), P(0, 0.62, 0.25), P(0, -0.62, 0.25)], mix(cor, f.dark, 0.25), n)
  face(g, [P(1, 0), P(0, -0.62, 0.25), P(0, 0.62, 0.25)], cor, n)
}

/** COPA de folhas facetadas: casca de folhas em volta de uma bolha (o miolo escuro tampa os buracos). */
function copa(g: G, ctr: V3, r: V3, f: Foliage, seed: number, lod: number, dens = 1) {
  blob(g, ctr, [r[0] * 0.9, r[1] * 0.9, r[2] * 0.9], { dark: f.dark, mid: f.mid, hi: f.hi }, seed)
  if (lod) return
  const n = Math.round((10 + (r[0] + r[1] + r[2]) * 5) * dens)
  for (let k = 0; k < n; k++) {
    // pontos espalhados na superfície (Fibonacci) com tremor
    const t = (k + 0.5) / n
    const yy = 1 - 2 * t, rr = Math.sqrt(1 - yy * yy), th = k * 2.39996 + rnd(seed, k)
    const p: V3 = [ctr[0] + Math.cos(th) * rr * r[0], ctr[1] + yy * r[1] * (yy < -0.3 ? 0.7 : 1), ctr[2] + Math.sin(th) * rr * r[2]]
    folha(g, p, ctr, Math.min(r[0], r[1]) * (0.5 + rnd(seed, k, 2) * 0.22), f, seed * 97 + k)
  }
}

// ═══════════════ ROCHA ═══════════════

/**
 * ROCHA VERMELHA (inventário `rocha-vermelha`; refeita no polimento 14/11 — a antiga saía um "disco" baixo).
 * O bloco de arenito das refs: ANGULOSO, em 3 anéis tortos — pé largo, barriga que salta e ombro recuado —
 * com o TOPO inclinado e claro (a face que pega o sol, quase creme) e as laterais em 3 tons (clara, vermelha,
 * vinho à sombra); cada triângulo num tom. `s` = meia largura; `rot` = giro. Devolve a altura.
 */
export function rochaVermelha(c: Cena, x: number, z: number, s: number, rot: number, seed: number, lod = 0, caixaOn = true) {
  const h = s * (0.75 + rnd(seed, 2) * 0.5)
  const ax = 1 + rnd(seed, 3) * 0.35 // alongada
  rochaCampo(c, x, z, s, h, seed, lod, ROCHA_CANION, { rot, ax, geo: geoEm(c, x, z) })
  if (caixaOn && s > 0.6) c.block(x, z, s * 0.85 * ax, s * 0.85, h, -rot)
  return h
}

/**
 * Família da rocha vermelha POR CAMPO (`../sdf-pecas`, 02/12): poliedro de 7 lados com o chanfro macio do arenito
 * rolado, sulcos finos de camada e o topo caído. A cor segue a luz da ref (vem de −x/−z): face ao sol VERM_CL,
 * meio VERM, à sombra vinho; o que olha para cima puxa ao creme.
 */
const ROCHA_CANION: EstiloRocha = {
  chave: "canion",
  forma: { lados: 7, chanfro: 0.13, lombo: 0.07, afina: 0.3, topos: 2, queda: 0.32, sulco: 0.03, camadas: 5, tri: [110, 46] },
  cor: (t, _yN, n, _nv, k) => {
    const luz = -n[0] * 0.5 - n[2] * 0.7 + n[1] * 0.35
    const b = luz > 0.15 ? mix(VERM, VERM_CL, Math.min(1, (luz - 0.15) * 2.2)) : mix(VERM_ESC, VERM, Math.max(0, (luz + 0.55) / 0.7))
    let cor: RGB = [b[0] * 0.96, b[1] * 0.8, b[2] * 0.78]
    if (n[1] > 0.6) cor = mix(cor, mix(VERM_CL, CREME, 0.12), Math.min(1, (n[1] - 0.6) * 3))
    return mul(cor, (0.7 + 0.42 * t) * (0.95 + rnd(k, 7) * 0.08))
  },
}

// ═══════════════ VEGETAÇÃO ═══════════════

/** ARBUSTO AMARELO (ref 1): 3–5 tufos de folhas facetadas amarelas, baixo e largo. `r` = raio. */
export function arbustoAmarelo(c: Cena, x: number, z: number, r: number, seed: number, lod = 0, f: Foliage = AMARELO) {
  const g = geoEm(c, x, z)
  const n = lod ? 1 : 3 + Math.floor(rnd(seed, 1) * 3)
  for (let k = 0; k < n; k++) {
    const a = rnd(seed, k, 2) * Math.PI * 2, d = k ? r * (0.45 + rnd(seed, k, 3) * 0.35) : 0
    const rr = r * (k ? 0.55 + rnd(seed, k, 4) * 0.25 : 0.7)
    copa(g, [x + Math.cos(a) * d, rr * 0.8, z + Math.sin(a) * d], [rr, rr * 0.82, rr], f, seed * 13 + k, lod, 0.9)
  }
}

/** CAPIM: tufo de lâminas finas (triângulos altos e inclinados para fora), 2 tons. */
export function capim(c: Cena, x: number, z: number, h: number, seed: number, n = 7) {
  const g = geoEm(c, x, z)
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd(seed, k) * 0.8
    const hh = h * (0.6 + rnd(seed, k, 2) * 0.5), incl = 0.25 + rnd(seed, k, 3) * 0.35
    const bx = x + Math.cos(a) * h * 0.08, bz = z + Math.sin(a) * h * 0.08
    const px = -Math.sin(a) * h * 0.06, pz = Math.cos(a) * h * 0.06
    face(g, [[bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [bx + Math.cos(a) * hh * incl, hh, bz + Math.sin(a) * hh * incl]], [CAPIM_ESC, CAPIM_ESC, k % 2 ? CAPIM : mix(CAPIM, [0.86, 0.86, 0.3], 0.4)], [Math.cos(a), 0.3, Math.sin(a)])
  }
}

/** CAPIM-DOS-PAMPAS (ref 1, beira do caminho): o tufo de lâminas e 3–5 hastes com a PLUMA creme em gomos. */
export function pampa(c: Cena, x: number, z: number, h: number, seed: number, lod = 0) {
  capim(c, x, z, h * 0.55, seed, lod ? 4 : 8)
  if (lod) return
  const g = geoEm(c, x, z)
  const n = 3 + Math.floor(rnd(seed, 9) * 3)
  for (let k = 0; k < n; k++) {
    const a = rnd(seed, k, 10) * Math.PI * 2, incl = 0.08 + rnd(seed, k, 11) * 0.14
    const hh = h * (0.8 + rnd(seed, k, 12) * 0.35)
    const top: V3 = [x + Math.cos(a) * hh * incl, hh, z + Math.sin(a) * hh * incl]
    tube(g, [x, 0, z], [top[0], top[1] - h * 0.22, top[2]], 0.012 * h + 0.008, 0.008, 3, () => CAPIM_ESC, false)
    // pluma: 3 gomos em losango empilhados
    for (let q = 0; q < 3; q++) {
      const yy = top[1] - h * 0.22 + q * h * 0.08
      const r = h * (0.085 - q * 0.015)
      tube(g, [top[0], yy, top[2]], [top[0], yy + h * 0.09, top[2]], r, r * 0.5, 4, (j) => (j % 2 ? PLUMA : mix(PLUMA, CREME_ESC, 0.4)), q === 2)
    }
  }
}

/**
 * ÁRVORE DE OUTONO (refs 1 e 2). `tipo`: "redonda" (tronco marrom, copa redonda em 3–4 cachos — a maioria),
 * "betula" (tronco BRANCO com riscos, galhos que abrem, copa laranja grande), "vento" (tronco curvo e a copa
 * varrida para o lado, ref 2). `h` = altura.
 */
export function arvore(c: Cena, x: number, z: number, h: number, seed: number, lod = 0, tipo: "redonda" | "betula" | "vento" = "redonda", f?: Foliage) {
  const fol = f ?? (rnd(seed, 1) < 0.55 ? AMARELO : rnd(seed, 2) < 0.5 ? LARANJA : OCRE)
  const E = tipo === "betula" ? ARV_BETULA : tipo === "vento" ? ARV_VENTO : ARV_REDONDA
  const g = geoEm(c, x, z)
  arvoreCampo(c, x, z, h, seed, lod, E, fol, { geo: g, caixa: false })
  if (tipo === "betula" && !lod) {
    // os riscos escuros da bétula: anéis finos em volta do tronco reto (raio do campo na altura do anel)
    const s = h / 12, [ra, rb] = E.raio, fy = E.forquilha
    const pts = [-0.6, fy * 0.3, fy * 0.65, fy], rs = [ra, ra * 0.78 + rb * 0.22, ra * 0.4 + rb * 0.6, rb]
    const raioEm = (y: number) => { for (let i = 0; i < 3; i++) if (y <= pts[i + 1]) return rs[i] + ((rs[i + 1] - rs[i]) * (y - pts[i])) / (pts[i + 1] - pts[i]); return rb }
    for (const y of [2.1, 3.3, 4.6, 5.6]) {
      const rr = (raioEm(y) * 1.07 + 0.05) * s
      tube(g, [x, y * s - 0.05, z], [x, y * s + 0.05, z], rr, rr, 7, (j) => (j % 2 ? [0.3, 0.26, 0.24] : BETULA), false)
    }
  }
  const r0 = h * (tipo === "betula" ? 0.07 : 0.06)
  c.block(x, z, Math.max(0.25, r0 * 1.4), Math.max(0.25, r0 * 1.4), 3)
}

/**
 * Árvores do Cânion POR CAMPO (`../sdf-pecas`, 02/12): tronco e galhos num campo só (forquilha sem emenda),
 * copa de cachos fundidos com o tom de cada cacho, e por cima as FOLHAS FACETADAS da ref (losangos), só perto.
 * Casca marrom (redonda) ou bétula branca com os riscos escuros (betula, vento).
 */
const cascaMadeira = (t: number, y: number): RGB => mul(mix(MADEIRA_ESC, MADEIRA, 0.3 + 0.7 * t), 0.7 + 0.3 * t + (y > 6 ? 0.05 : 0))
const cascaBetula = (t: number, y: number, n: V3): RGB => {
  // riscos escuros: anéis finos e desencontrados (pela altura e pelo lado)
  const q = y * 1.7 + Math.sin(n[0] * 3 + n[2] * 2) * 0.35
  const risco = q - Math.floor(q) < 0.13 && y > 0.4 && y < 7.5
  return mul(risco ? ([0.3, 0.26, 0.24] as RGB) : BETULA, 0.62 + 0.38 * t)
}
const ARV_REDONDA: EstiloArvore = {
  chave: "canion-redonda",
  forquilha: 6.2, inclina: 0.35, raio: [0.78, 0.5], raizes: 4,
  galhos: { n: 3, alcance: 0.2, alto: 0.6, raio: 0.36 },
  guia: 8.4,
  copa: { r: 2.9, achata: 0.82, extra: 1, topo: 1.05, miolo: true, corteFundo: 0 },
  casca: cascaMadeira,
  folhas: { n: 72, s: 0.85 },
  ramos: false,
  tri: [[150, 170], [110, 140], [64, 72]],
}
const ARV_BETULA: EstiloArvore = {
  ...ARV_REDONDA,
  chave: "canion-betula",
  forquilha: 6.6, inclina: 0, raio: [0.84, 0.48],
  galhos: { n: 3, alcance: 0.22, alto: 0.64, raio: 0.34 },
  copa: { r: 3.1, achata: 0.8, extra: 1, topo: 1.0, miolo: true, corteFundo: 0 },
  casca: cascaBetula,
}
const ARV_VENTO: EstiloArvore = {
  ...ARV_BETULA,
  chave: "canion-vento",
  forquilha: 6.2, vento: 2.8, raio: [0.8, 0.46],
  galhos: { n: 3, alcance: 0.22, alto: 0.6, raio: 0.32 },
  copa: { r: 2.8, achata: 0.62, extra: 2, topo: 0.8, miolo: false, corteFundo: 0 },
}

// ═══════════════ PAREDÕES ═══════════════

// ═══════════════ PAREDÕES ═══════════════

/**
 * PENHASCO EM ANDARES (refs 1 e 2): paredão de arenito feito de COLUNAS verticais de faces planas (cada uma um
 * pouco para dentro ou para fora), duas FAIXAS CREME perto do alto, a tampa de capim com a borda e um segundo
 * andar recuado. Planta oval rx × rz; `h` = altura do 1º andar.
 */
export function penhasco(c: Cena, x: number, z: number, rx: number, rz: number, h: number, seed: number, lod = 0, andar2 = true, caixaOn = true, y0 = 0) {
  const g = geoEm(c, x, z)
  const faixas: [number, number, RGB][] = [[0, 0.6, VERM], [0.6, 0.65, CREME], [0.65, 0.76, VERM], [0.76, 0.84, CREME], [0.84, 1, VERM]]
  const parede = (cx0: number, cz0: number, ax: number, az: number, y0: number, hh: number, sd: number) => {
    // a borda em COLUNAS: cada coluna é um prisma de 4 lados (face de fora + 2 laterais + tampa) com o seu
    // recuo e o seu topo — a ref nunca tem um anel liso; o miolo é um prisma escondido
    const n = lod ? 7 : Math.max(9, Math.round((ax + az) * 0.85))
    const ang = Array.from({ length: n + 1 }, (_, k) => (k / n) * Math.PI * 2 + rnd(sd, 1) * 0.3 + (k > 0 && k < n ? (rnd(sd, k, 7) - 0.5) * (Math.PI * 2 / n) * 0.35 : 0))
    const P = (a: number, r: number, y: number): V3 => [cx0 + Math.cos(a) * ax * r, y, cz0 + Math.sin(a) * az * r]
    // miolo (para não ver através entre colunas)
    const mio = 0.8
    for (let k = 0; k < n; k++) face(g, [P(ang[k], mio, y0), P(ang[k + 1], mio, y0), P(ang[k + 1], mio, y0 + hh * 0.97), P(ang[k], mio, y0 + hh * 0.97)], VERM_ESC, [Math.cos((ang[k] + ang[k + 1]) / 2), 0, Math.sin((ang[k] + ang[k + 1]) / 2)])
    face(g, [P(0, 0, y0 + hh * 0.97), ...Array.from({ length: n }, (_, k) => P(ang[k], mio, y0 + hh * 0.97))].map((p, i) => (i === 0 ? [cx0, y0 + hh * 0.97, cz0] : p) as V3), CAPIM, [0, 1, 0])
    for (let k = 0; k < n; k++) {
      const a0 = ang[k], a1 = ang[k + 1], am = (a0 + a1) / 2
      const r = 0.92 + rnd(sd, k, 2) * 0.22 // recuo da coluna
      const ht = hh * (0.9 + rnd(sd, k, 3) * 0.14) // topo desencontrado
      const nx = Math.cos(am) * az, nz = Math.sin(am) * ax
      const luz = (-nx * 0.45 - nz * 0.7) / Math.max(ax, az) / Math.max(ax, az) * Math.max(ax, az)
      const tom = luz > 0.25 ? 1.1 : luz > -0.3 ? 1 : 0.72
      // face de fora em faixas (a creme acompanha o topo desta coluna)
      for (const [f0, f1, cor0] of lod ? [[0, 1, VERM] as [number, number, RGB]] : faixas) {
        const cor = mul(cor0, tom * (0.94 + rnd(sd, k, 4) * 0.1))
        const y_0 = y0 + ht * f0, y_1 = y0 + ht * f1
        face(g, [P(a0, r, y_0), P(a1, r, y_0), P(a1, r, y_1), P(a0, r, y_1)], [mul(cor, f0 === 0 ? 0.78 : 1), mul(cor, f0 === 0 ? 0.78 : 1), cor, cor], [nx, 0, nz])
      }
      // laterais (do recuo até o miolo) — as quinas que dão as colunas
      for (const [aa, sg] of [[a0, -1], [a1, 1]] as const) {
        const tn: V3 = [-Math.sin(aa) * sg * ax, 0, Math.cos(aa) * sg * az]
        face(g, [P(aa, mio, y0), P(aa, r, y0), P(aa, r, y0 + ht), P(aa, mio, y0 + ht)], mul(VERM, tom * 0.86), tn)
      }
      // tampa da coluna: chanfro claro e capim
      const ch = 0.94
      face(g, [P(a0, r, y0 + ht), P(a1, r, y0 + ht), P(a1, r * ch, y0 + ht + 0.3), P(a0, r * ch, y0 + ht + 0.3)], mix(VERM_CL, CREME, 0.15), [nx, 1.2, nz])
      face(g, [P(a0, r * ch, y0 + ht + 0.3), P(a1, r * ch, y0 + ht + 0.3), P(a1, mio, y0 + ht + 0.3), P(a0, mio, y0 + ht + 0.3)], CAPIM, [0, 1, 0])
    }
  }
  parede(x, z, rx, rz, y0, h, seed)
  if (andar2) parede(x - rx * 0.12, z + rz * 0.15, rx * 0.55, rz * 0.5, y0 + h + 0.25, h * 0.6, seed + 5)
  if (caixaOn) c.blockOval(x, z, rx * 1.02, rz * 1.02, y0 + h * (andar2 ? 1.6 : 1))
  const topY = y0 + h + (andar2 ? h * 0.6 : 0)
  const out: MesaOut = {
    x, z, rx, rz, topY,
    top: (u, v) => [x + u * rx * 0.6, y0 + h + 0.3, z + v * rz * 0.6],
    inside: (px, pz, k = 1) => ((px - x) / (rx * 1.14 * k)) ** 2 + ((pz - z) / (rz * 1.14 * k)) ** 2 < 1,
  }
  return out
}

/** AGULHA DE ARENITO (refs 2 e 3): 3 blocos empilhados que afinam, cada um com faixa creme e tampa de capim; `cristais` = a crista ciana da ref 2. */
export function agulhaBlocos(c: Cena, x: number, z: number, h: number, seed: number, lod = 0, cristais = false) {
  let y = 0, w = h * 0.24
  const alturas = [0.42, 0.34, 0.24]
  for (let k = 0; k < 3; k++) {
    const hh = h * alturas[k]
    penhasco(c, x + (rnd(seed, k) - 0.5) * w * 0.2, z + (rnd(seed, k, 2) - 0.5) * w * 0.2, w, w * 0.85, hh, seed + k * 3, lod, false, false, y)
    y += hh
    w *= 0.68
  }
  c.block(x, z, h * 0.12, h * 0.11, h)
  if (cristais && !lod) for (let k = 0; k < 5; k++) cristalCiano(c, x + (rnd(seed, k, 9) - 0.5) * h * 0.1, z - h * 0.1, h * (0.08 + rnd(seed, k, 8) * 0.05), seed + k, lod, h * (0.45 + k * 0.08))
}

/** CRISTAL CIANO (refs 2 e 3): 3–5 prismas de 6 faces com ponta, facetas alternando fundo e reflexo. `y` = pé. */
export function cristalCiano(c: Cena, x: number, z: number, s: number, seed: number, lod = 0, y = 0) {
  const GL = luzEm(c, x, z)
  const n = lod ? 2 : 3 + Math.floor(rnd(seed, 1) * 3)
  for (let k = 0; k < n; k++) {
    const a = rnd(seed, k, 2) * Math.PI * 2, tilt = k ? 0.3 + rnd(seed, k, 3) * 0.35 : 0.06
    const hh = s * (k ? 0.55 + rnd(seed, k, 4) * 0.35 : 1), r = s * 0.2 * (k ? 0.72 : 1)
    const bx = x + Math.cos(a) * r * (k ? 1.4 : 0), bz = z + Math.sin(a) * r * (k ? 1.4 : 0)
    const sh: V3 = [bx + Math.cos(a) * hh * tilt * 0.8, y + hh * 0.78, bz + Math.sin(a) * hh * tilt * 0.8]
    const tip: V3 = [bx + Math.cos(a) * hh * tilt, y + hh, bz + Math.sin(a) * hh * tilt]
    const m = 6
    for (let j = 0; j < m; j++) {
      const t0 = (j / m) * Math.PI * 2, t1 = ((j + 1) / m) * Math.PI * 2
      const p0: V3 = [bx + Math.cos(t0) * r, y - 0.05, bz + Math.sin(t0) * r], p1: V3 = [bx + Math.cos(t1) * r, y - 0.05, bz + Math.sin(t1) * r]
      const q0: V3 = [sh[0] + Math.cos(t0) * r, sh[1], sh[2] + Math.sin(t0) * r], q1: V3 = [sh[0] + Math.cos(t1) * r, sh[1], sh[2] + Math.sin(t1) * r]
      const N: V3 = [Math.cos((t0 + t1) / 2), 0.2, Math.sin((t0 + t1) / 2)]
      const cor = j % 3 === 0 ? CIANO_CL : j % 3 === 1 ? CIANO : CIANO_ESC
      face(GL, [p0, p1, q1, q0], [mul(cor, 0.7), mul(cor, 0.7), cor, cor], N)
      face(GL, [q0, q1, tip], [cor, cor, CIANO_CL], [N[0], 0.7, N[2]])
    }
  }
  if (s > 0.9 && y === 0) c.block(x, z, s * 0.3, s * 0.3, s)
}

/**
 * ARCO NATURAL (ref 1, o marco ao fundo): duas pernas de BLOCOS empilhados (penhascos) e o LINTEL grosso de faces
 * planas com a faixa creme, tampa de capim. Vão `vao` (m), altura `h` do vão; atravessado na direção `ang`.
 */
export function arcoNatural(c: Cena, x: number, z: number, ang: number, vao: number, h: number, lod = 0) {
  const Q = quadro(x, z, ang)
  const pw = vao * 0.62, D = vao * 0.6
  for (const s of [-1, 1]) {
    const p = Q.P(s * (vao / 2 + pw / 2), 0, 0)
    penhasco(c, p[0], p[2], pw * 0.62, D * 0.55, h + vao * 0.35, Math.round(x + z) + s * 7, lod, false)
  }
  // o lintel: uma "ponte" de faces planas, com a barriga em arco por baixo (6 gomos)
  const g = geoEm(c, x, z)
  const yb = h, R = vao / 2, esp = vao * 0.5
  const seg = lod ? 4 : 8
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI, a1 = ((k + 1) / seg) * Math.PI
    const P = (a: number, r: number, v: number) => Q.P(Math.cos(a) * r, v, yb - R * 0.25 + Math.sin(a) * r * 0.55)
    const cor = k % 2 ? VERM : mix(VERM, VERM_ESC, 0.3)
    for (const sv of [-1, 1]) face(g, [P(a0, R, (sv * D) / 2), P(a1, R, (sv * D) / 2), [P(a1, R, (sv * D) / 2)[0], yb + esp, P(a1, R, (sv * D) / 2)[2]], [P(a0, R, (sv * D) / 2)[0], yb + esp, P(a0, R, (sv * D) / 2)[2]]], sv > 0 ? cor : mul(cor, 0.8), Q.N(0, sv))
    face(g, [P(a0, R, -D / 2), P(a1, R, -D / 2), P(a1, R, D / 2), P(a0, R, D / 2)], VERM_ESC, Q.N(-Math.cos((a0 + a1) / 2), 0, -1))
  }
  tronco(g, Q, 0, 0, yb + esp - 0.6, yb + esp - 0.3, vao + pw * 0.8, D, vao + pw * 0.8, D, CREME, undefined, CREME)
  tronco(g, Q, 0, 0, yb + esp - 0.3, yb + esp + 0.5, vao + pw * 0.8, D, vao + pw * 0.6, D * 0.85, VERM, CAPIM, VERM_CL)
}

// ═══════════════ RUÍNAS (cena 3) ═══════════════

/**
 * MOINHO EM RUÍNA (ref 3): torre redonda de PEDRA CREME em fiadas (8 faces, alternando tons), porta em arco escura,
 * a coroa QUEBRADA (ameias desiguais), o CUBO de madeira com o aro de raios e as 4 PÁS: viga de madeira e a
 * VELA de pano creme rasgada (com furos). Frente para `ang`; as pás no lado da frente.
 */
export function moinhoRuina(c: Cena, x: number, z: number, h: number, ang: number, seed: number, lod = 0) {
  const Q = quadro(x, z, ang)
  const g = geoEm(c, x, z)
  const R = h * 0.2, n = lod ? 6 : 8
  // fiadas de pedra (5) com tom alternado e o leve afunilar
  const nf = lod ? 2 : 6
  for (let f = 0; f < nf; f++) {
    const y0 = (h * f) / nf, y1 = (h * (f + 1)) / nf
    const r0 = R * (1 - (f / nf) * 0.12), r1 = R * (1 - ((f + 1) / nf) * 0.12)
    tube(g, [x, y0, z], [x, y1, z], r0, r1, n, (k) => ((k + f) % 2 ? PEDRA : mix(PEDRA, PEDRA_ESC, 0.35)), false)
  }
  // coroa quebrada: ameias de alturas diferentes (umas faltando)
  for (let k = 0; k < n; k++) {
    if (rnd(seed, k, 3) < 0.3) continue
    const a = (k / n) * Math.PI * 2
    const hh = 0.4 + rnd(seed, k, 4) * 0.9
    const px = x + Math.cos(a) * R * 0.86, pz = z + Math.sin(a) * R * 0.86
    tube(g, [px, h, pz], [px, h + hh, pz], R * 0.26, R * 0.24, 4, (j) => (j % 2 ? PEDRA : PEDRA_ESC), true)
  }
  // porta em arco (escura) e o batente de pedra
  poli(g, Q, arco(0, 0, h * 0.24, R * 0.32, lod ? 3 : 6), R * 0.98, [0.24, 0.2, 0.2])
  if (!lod) {
    const am = arco(0, 0, h * 0.24, R * 0.42, 6).slice(2)
    for (let k = 0; k < am.length - 1; k++) tube(g, Q.P(am[k][0], R * 0.97, am[k][1]), Q.P(am[k + 1][0], R * 0.97, am[k + 1][1]), 0.12, 0.12, 4, (j) => (j % 2 ? PEDRA : PEDRA_ESC), false)
  }
  // cubo, aro e pás
  const hub = Q.P(0, R + 0.35, h * 0.78)
  tube(g, Q.P(0, R * 0.7, h * 0.78), hub, 0.28, 0.24, 6, () => MADEIRA_ESC, true)
  const giro = rnd(seed, 5) * Math.PI
  const PR = (a: number, r: number, dv = 0): V3 => Q.P(Math.cos(a) * r, R + 0.4 + dv, h * 0.78 + Math.sin(a) * r)
  // aro de raios (perto do cubo)
  const ra = h * 0.16, na = lod ? 6 : 12
  for (let k = 0; k < na; k++) tube(g, PR((k / na) * Math.PI * 2, ra), PR(((k + 1) / na) * Math.PI * 2, ra), 0.06, 0.06, 4, () => MADEIRA, false)
  for (let k = 0; k < 4; k++) {
    const a = giro + (k / 4) * Math.PI * 2
    const L = h * 0.62
    tube(g, PR(a, 0), PR(a, L), 0.09, 0.07, 4, (j) => (j % 2 ? MADEIRA : MADEIRA_ESC), false)
    // vela de pano (do lado do giro), rasgada: 2 triângulos + recortes
    const pa = a + 0.18
    const A = PR(a, L * 0.3, 0.05), B = PR(a, L * 0.98, 0.05), C = PR(pa + 0.06, L * 0.95, 0.05), D = PR(pa, L * 0.32, 0.05)
    face(g, [A, B, C, D], [PLUMA, PLUMA, CREME_ESC, CREME], Q.N(0, 1))
    face(g, [A, B, C, D], CREME_ESC, Q.N(0, -1))
    if (!lod) {
      // furos: losangos escuros "por cima" (o pano rasgado)
      for (let q = 0; q < 2; q++) {
        const t = 0.45 + q * 0.28 + rnd(seed, k, q) * 0.06
        const m = PR(a + 0.1, L * t, 0.07)
        const s = h * 0.03
        face(g, [[m[0], m[1] - s, m[2]], [m[0] + s * Q.sx, m[1], m[2] + s * Q.sz], [m[0], m[1] + s, m[2]], [m[0] - s * Q.sx, m[1], m[2] - s * Q.sz]], [0.4, 0.36, 0.4], Q.N(0, 1))
      }
    }
  }
  c.block(x, z, R, R, h)
}

/**
 * PEDESTAL DE CRISTAL (ref 3, a fila do caminho): base de pedra creme em degrau, o corpo com os 4 MONTANTES de
 * madeira nas quinas e o CHEVRON lavrado na frente, a COROA de pedra (4 dentes) segurando o cristal ciano.
 */
export function pedestalCristal(c: Cena, x: number, z: number, ang: number, lod = 0) {
  const Q = quadro(x, z, ang)
  const g = geoEm(c, x, z)
  tronco(g, Q, 0, 0, 0, 0.25, 1.2, 1.2, 1.1, 1.1, PEDRA, PEDRA)
  tronco(g, Q, 0, 0, 0.25, 0.42, 1.05, 1.05, 0.98, 0.98, MADEIRA, MADEIRA_ESC)
  cx(g, Q, 0, 0, 0.85, 0.85, 0.42, 1.35, CREME, CREME, CREME)
  for (const [su, sv] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) cx(g, Q, su * 0.4, sv * 0.4, 0.16, 0.16, 0.25, 1.4, MADEIRA, MADEIRA_ESC)
  cx(g, Q, 0, 0, 1, 1, 1.35, 1.5, MADEIRA, MADEIRA_ESC)
  if (!lod) for (const sv of [1, -1]) poli(g, Q, [[-0.32, 1.05], [0, 0.72], [0.32, 1.05], [0.32, 0.88], [0, 0.55], [-0.32, 0.88]].map(([u, y]) => [sv > 0 ? u : -u, y]) as [number, number][], sv * 0.435, CREME_ESC, sv < 0)
  // coroa com 4 dentes
  tronco(g, Q, 0, 0, 1.5, 1.72, 0.75, 0.75, 0.82, 0.82, PEDRA, PEDRA_ESC)
  if (!lod) for (const [su, sv] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) tronco(g, Q, su * 0.3, sv * 0.3, 1.72, 2, 0.2, 0.2, 0.06, 0.06, PEDRA)
  cristalCiano(c, x, z, 0.75, Math.round(x * 3 + z), lod, 1.6)
  bloq(c, Q, 0, 0, 1.1, 1.1, 2)
}

/** BLOQUETE de pedra creme (ref 3, a beira das lajes): bloco lavrado chanfrado, às vezes dois empilhados. */
export function bloquete(c: Cena, x: number, z: number, w: number, ang: number, seed: number, lod = 0) {
  const Q = quadro(x, z, ang)
  const g = geoEm(c, x, z)
  const h = 0.42 + rnd(seed, 1) * 0.2, d = 0.7
  tronco(g, Q, 0, 0, 0, h, w, d, w * 0.93, d * 0.86, PEDRA, mix(PEDRA, CREME, 0.5), CREME)
  if (!lod && rnd(seed, 2) < 0.3) tronco(g, Q, (rnd(seed, 3) - 0.5) * w * 0.3, 0, h, h * 1.9, w * 0.6, d * 0.8, w * 0.55, d * 0.72, PEDRA, mix(PEDRA, CREME, 0.5), CREME)
  bloq(c, Q, 0, 0, w, d, h)
}

/** ARCO EM RUÍNA (ref 3, direita): dois pilares de pedra creme em fiadas e o arco redondo de aduelas, um lado mais baixo. */
export function arcoRuina(c: Cena, x: number, z: number, ang: number, lod = 0) {
  const Q = quadro(x, z, ang)
  const g = geoEm(c, x, z)
  const hw = 1.3, pw = 0.9, H = 3.2, D = 1.1
  for (const s of [-1, 1]) {
    const nf = lod ? 1 : 5
    for (let f = 0; f < nf; f++) cx(g, Q, s * (hw + pw / 2) + (f % 2 ? 0.03 : -0.03), 0, pw, D, (H * f) / nf, (H * (f + 1)) / nf, f % 2 ? PEDRA : mix(PEDRA, PEDRA_ESC, 0.3), PEDRA)
    bloq(c, Q, s * (hw + pw / 2), 0, pw, D, H)
  }
  const seg = lod ? 4 : 7
  for (let k = 0; k < seg; k++) {
    if (k === seg - 1 && rnd(Math.round(x), 4) < 0.5) continue // uma aduela caída
    const a0 = (k / seg) * Math.PI, a1 = ((k + 1) / seg) * Math.PI
    const P = (a: number, r: number, v: number) => Q.P(Math.cos(a) * r, v, H + Math.sin(a) * r)
    for (const sv of [-1, 1]) face(g, [P(a0, hw, (sv * D) / 2), P(a1, hw, (sv * D) / 2), P(a1, hw + pw, (sv * D) / 2), P(a0, hw + pw, (sv * D) / 2)], k % 2 ? PEDRA : mix(PEDRA, PEDRA_ESC, 0.3), Q.N(0, sv))
    face(g, [P(a0, hw + pw, -D / 2), P(a1, hw + pw, -D / 2), P(a1, hw + pw, D / 2), P(a0, hw + pw, D / 2)], PEDRA, Q.N(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)))
    face(g, [P(a0, hw, -D / 2), P(a1, hw, -D / 2), P(a1, hw, D / 2), P(a0, hw, D / 2)], PEDRA_ESC, Q.N(-Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)))
  }
}

/**
 * HORIZONTE DO CÂNION (malha SEM névoa): o mar de MESAS em andares e as AGULHAS das refs, em dois anéis
 * (170–200 m e 230–270 m), azulados pela distância (perspectiva aérea das refs). `tempestade` = as torres com a
 * crista de cristal e os raios fixos.
 */
export function horizonteCanion(c: Cena, seed: number, nevoa: RGB, tempestade = false) {
  const g = c.horizonte, GL = c.horizonteLuz
  const i0 = g.count, j0 = GL.count
  const lod = 1
  const mesaH = (x: number, z: number, rx: number, rz: number, h: number, sd: number) => {
    const gg = c.horizonte
    const n = 9
    const pts = Array.from({ length: n }, (_, k): [number, number] => {
      const a = (k / n) * Math.PI * 2 + rnd(sd, k) * 0.3
      const r = 0.85 + rnd(sd, k, 2) * 0.25
      return [x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r]
    })
    const faixas: [number, number, RGB][] = [[0, 0.62, VERM], [0.62, 0.68, CREME], [0.68, 1, VERM]]
    for (let k = 0; k < n; k++) {
      const A = pts[k], B = pts[(k + 1) % n]
      const mx = (A[0] + B[0]) / 2 - x, mz = (A[1] + B[1]) / 2 - z
      const tom = (-mx * 0.45 - mz * 0.7) / Math.max(rx, rz) > 0 ? 1.05 : 0.78
      for (const [f0, f1, cc] of faixas) face(gg, [[A[0], h * f0 - 2, A[1]], [B[0], h * f0 - 2, B[1]], [B[0], h * f1, B[1]], [A[0], h * f1, A[1]]], mul(cc, tom), [mx, 0, mz])
    }
    face(gg, pts.map(([px, pz]): V3 => [px, h, pz]), mix(CAPIM, VERM, 0.3), [0, 1, 0])
  }
  for (const [d0, dd, nK] of [[175, 25, 9], [235, 35, 12]] as const)
    for (let k = 0; k < nK; k++) {
      const a = (k / nK) * Math.PI * 2 + rnd(seed, k, d0) * 0.4
      const d = d0 + rnd(seed, k, d0 + 1) * dd
      const x = Math.cos(a) * d, z = Math.sin(a) * d
      const rx = 12 + rnd(seed, k, d0 + 2) * 18, h = 14 + rnd(seed, k, d0 + 3) * 22
      mesaH(x, z, rx, rx * (0.6 + rnd(seed, k, d0 + 4) * 0.4), h, seed + k + d0)
      if (k % 2 === 0) mesaH(x + rx * 0.15, z, rx * 0.5, rx * 0.4, h + 8 + rnd(seed, k, 9) * 10, seed + k + d0 + 50)
      if (k % 3 === 1) {
        // agulha alta ao lado (3 andares)
        const ax = x + Math.cos(a + 1.6) * rx * 1.1, az = z + Math.sin(a + 1.6) * rx * 1.1
        let w = 5 + rnd(seed, k, 11) * 3, y = 0
        const H = 30 + rnd(seed, k, 12) * 30
        for (let q = 0; q < 3; q++) {
          const hh = H * [0.42, 0.34, 0.24][q]
          tube(g, [ax, y - 2, az], [ax, y + hh, az], w, w * 0.9, 6, (j) => (j % 3 === 0 ? VERM_CL : j % 3 === 1 ? VERM : VERM_ESC), true)
          tube(g, [ax, y + hh * 0.7, az], [ax, y + hh * 0.76, az], w * 0.97, w * 0.95, 6, () => CREME, false)
          y += hh
          w *= 0.68
        }
        if (tempestade)
          for (let q = 0; q < 4; q++) {
            const by = H * (0.42 + q * 0.09), bx = ax + Math.cos(a + 3.1) * 5.5, bz = az + Math.sin(a + 3.1) * 5.5
            tube(GL, [bx + (q - 1.5) * 1.6, by, bz], [bx + (q - 1.5) * 2.2, by + 6 + q, bz], 0.9, 0.05, 5, (j) => (j % 2 ? CIANO : CIANO_CL), true)
          }
      }
    }
  void lod
  // bruma pintada (azulada) pela distância
  for (const [geo, ini] of [[g, i0], [GL, j0]] as const)
    for (let v = ini; v < geo.count; v++) {
      const t = Math.min(1, Math.max(0, (Math.hypot(geo.p[v * 3], geo.p[v * 3 + 2]) - 120) / 180)) * 0.62
      for (let q = 0; q < 3; q++) geo.c[v * 4 + q] = geo.c[v * 4 + q] * (1 - t) + nevoa[q] * t
    }
}

/**
 * ESTRADA DE LAJES (ref 3): lajes retangulares de pedra creme em fiadas atravessadas (2–3 por fiada, larguras
 * desencontradas), junta escura (o chão aparece entre elas), uma ou outra mais escura/rachada. 2 cm de
 * espessura (lateral escura), só onde `dentro(x, z)`. Ao longo da polilinha `path`, largura `w`.
 */
export function estradaLajes(c: Cena, path: readonly (readonly [number, number])[], w: number, seed: number, dentroOk: (x: number, z: number) => boolean, lod = 0) {
  if (lod) return
  let fi = 0
  for (let k = 0; k < path.length - 1; k++) {
    const [ax, az] = path[k], [bx, bz] = path[k + 1]
    const L = Math.hypot(bx - ax, bz - az)
    if (L < 0.5) continue
    const dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx
    const fy = 1.2
    for (let t = 0; t < L; t += fy, fi++) {
      // fiada: corta a largura em 2–3 lajes
      const cortes = [-w / 2]
      let u = -w / 2
      while (u < w / 2 - 0.6) {
        u += 1.2 + rnd(seed, fi, cortes.length) * 1.4
        cortes.push(Math.min(w / 2, u))
      }
      cortes[cortes.length - 1] = w / 2
      for (let q = 0; q < cortes.length - 1; q++) {
        const u0 = cortes[q] + 0.05, u1 = cortes[q + 1] - 0.05, t0 = t + 0.05, t1 = Math.min(L, t + fy) - 0.05
        if (u1 - u0 < 0.3 || t1 - t0 < 0.3) continue
        const cxp = ax + dx * (t0 + t1) / 2 + nx * (u0 + u1) / 2, czp = az + dz * (t0 + t1) / 2 + nz * (u0 + u1) / 2
        if (!dentroOk(cxp, czp)) continue
        const r = rnd(seed, fi, q + 10)
        const cor = r < 0.15 ? PEDRA_ESC : r < 0.6 ? PEDRA : mix(PEDRA, CREME, 0.6)
        // cada canto na altura do chão (relevo, 02/12)
        const Pt = (tt: number, uu: number): V3 => {
          const px = ax + dx * tt + nx * uu, pz = az + dz * tt + nz * uu
          return [px, c.height(px, pz) + LAJE_ESP, pz]
        }
        const g = geoEm(c, cxp, czp)
        lajeEspessa(g, [Pt(t0, u0), Pt(t1, u0), Pt(t1, u1), Pt(t0, u1)], [cor, mix(cor, CREME, 0.25), cor, mul(cor, 0.94)], mul(cor, 0.6))
      }
    }
  }
}
