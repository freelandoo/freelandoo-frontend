// features/meu-mundo/engine/cena-codigo/kit-cena.ts — CENÁRIO inteiro em código (skill `meu-mundo-cenario-codigo`).
//
// Uma `Cena` é só geometria (sem Babylon): um `Geo` por BLOCO de 32 m (o mesmo tamanho dos blocos
// do bairro, `QUALITY.propCell`), um `Geo` de pano de fundo, as caixas de colisão e os caminhos de
// andar. Tudo usa UM material de cor por vértice → cada bloco é UMA chamada de desenho.
// `finishCena` vira malhas do Babylon (no harness e, depois, no jogo).
//
// Regra do jogo (02/12): o chão de andar pode ter RELEVO (`morros` → `ground({ height })`), com
// rampa suave no caminho (`RAMPA_CAMINHO`) e os pontos do jogo em chão nivelado; o objeto posto
// em cima do morro passa por `c.assentar(x, z, fn)`. A colisão é por caixas (`Box2`); a caixa
// `pisa` (pedra de subir) é um topo onde se fica em pé (dominio/engine/domain-motion.ts).

import type { Scene } from "@babylonjs/core/scene"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { aplicarChaoDetalhe } from "./chao-detalhe"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Geo, noise, type RGB, type V3 } from "./kit"
import { block as blocoRocha, mul, smooth, type Strata } from "./kit-natureza"
import { JUMP, JUMP_APEX } from "../jump"
import { fuseGlow } from "../steampunk/glow-fuse"

/** A caixa de colisão do jogo (`engine/collision.ts`). */
export interface Box2 {
  x: number
  z: number
  hx: number
  hz: number
  rot: number
  h: number
  /** Dá para ficar em pé em cima (pedra de subir): o topo é `y0 + h`. */
  pisa?: boolean
  /** Onde a base está (o chão do morro embaixo); sem ele, 0. */
  y0?: number
}
export type XZ = readonly [number, number]

export class Cena {
  readonly cells = new Map<string, Geo>()
  /** Luz ACESA de cada bloco (outdoor, letreiro, janela à noite, lava): junta no bloco pelo `fuseGlow` (continua 1 chamada). */
  readonly glows = new Map<string, Geo>()
  /** Pano de fundo (fora da área jogável): 1 malha, nunca colide. */
  readonly fundo = new Geo()
  /**
   * HORIZONTE (o que fica além da névoa: o vulcão das refs): malha SEM névoa — a névoa do jogo acaba em
   * 115–150 m e apagaria tudo; quem desenha aqui pinta a bruma na própria cor. `horizonteLuz` = a parte acesa.
   */
  readonly horizonte = new Geo()
  readonly horizonteLuz = new Geo()
  /**
   * Domínio, cena 3: a FOLHA da porta do castelo (2026-11-22) numa malha própria (`cena-<nome>-porta`): o jogo
   * a esconde quando o guardião cai. O arco em volta fica nos blocos (`pecas/porta-castelo.ts`).
   */
  readonly portaGeo = new Geo()
  readonly portaLuz = new Geo()
  /** A caixa que fecha o vão da porta enquanto o guardião não cai (NÃO entra em `blockers`: o jogo liga e desliga). */
  portaCaixa: Box2 | null = null
  readonly blockers: Box2[] = []
  /** Caminhos de andar (polilinhas): o harness confere que estão livres e planos. */
  readonly walk: XZ[][] = []
  /** Pontos que o JOGO lê (Domínios: `entrada`, `saida`, `chefe`, `guardiao`, `deus`, lugares da lore). `ang` = para onde olha. */
  readonly pontos: Record<string, { x: number; z: number; ang: number }> = {}
  /** Zonas de monstro: polígono no chão, uma por setor do Domínio (os monstros soltos daquele setor andam dentro). */
  readonly zonas: { setor: number; poly: XZ[] }[] = []
  /** Água desenhada em fita (rio, lago, lava): só o MAPA lê (mapa dos Domínios). */
  readonly aguas: { pts: readonly XZ[]; width: number }[] = []
  /** Domínio, cena 3: pegada do castelo e o pátio-salão (`dominio.ts` grava): só o MAPA lê. */
  castelo: { x: number; z: number; w: number; d: number; patio: { x0: number; z0: number; x1: number; z1: number } } | null = null
  /** Altura do chão desenhado (a `ground` registra; `morros` faz o relevo). Defina ANTES de assentar objetos. */
  height: (x: number, z: number) => number = () => 0
  /**
   * GRAMA em tufos (02/12, `grama.ts`): onde nasce e de que cor. `peso` 0–1 (0 = trilha, arena, água, pedra);
   * `cor` = a cor do chão naquele ponto (o tufo tem essa cor; sem ponta clara). `tinta` multiplica tudo (tirar o azul de
   * uma luz de luar, p. ex.). null = cena sem grama.
   */
  grama: { peso: (x: number, z: number) => number; cor: (x: number, z: number) => RGB; altura?: number; ponta?: number; tinta?: RGB } | null = null
  /** Dentro de um `assentar` (o de fora é quem sobe a peça). */
  private assentando = false
  constructor(
    readonly name: string,
    /** 0 = perto (tudo); 1 = longe (sem capim, árvore de 1 bolha, mesa sem prateleira). */
    readonly lod = 0,
    readonly cell = 32,
    /** Origem da grade de blocos (área de 5 blocos centrada: −16, para os blocos caírem em ±80). */
    readonly off = 0,
  ) {}
  /** Chave do bloco de (x, z). */
  key(x: number, z: number) {
    return `${Math.floor((x - this.off) / this.cell)},${Math.floor((z - this.off) / this.cell)}`
  }
  /** O `Geo` do bloco que contém (x, z). Cada objeto entra no bloco do PÉ dele. */
  geo(x: number, z: number): Geo {
    const k = this.key(x, z)
    let g = this.cells.get(k)
    if (!g) this.cells.set(k, (g = new Geo()))
    return g
  }
  /** O `Geo` de luz acesa do bloco de (x, z). Tudo aqui fica 2–15 cm À FRENTE da face do corpo. */
  glow(x: number, z: number): Geo {
    this.geo(x, z)
    const k = this.key(x, z)
    let g = this.glows.get(k)
    if (!g) this.glows.set(k, (g = new Geo()))
    return g
  }
  block(x: number, z: number, hx: number, hz: number, h = 4, rot = 0, pisa = false) {
    this.blockers.push(pisa ? { x, z, hx, hz, rot, h, pisa } : { x, z, hx, hz, rot, h })
  }
  /**
   * ASSENTA no relevo (02/12): tudo o que `fn` desenhar (blocos, luz, porta) e as caixas que puser
   * sobem até o chão do PÉ do objeto em (x, z). `r` = raio do pé: no declive vale o ponto mais
   * baixo dele (a base enterra do lado de cima em vez de flutuar do lado de baixo).
   */
  assentar<T>(x: number, z: number, fn: () => T, r = 0.9): T {
    // dentro de outro assentar: quem está por fora já sobe tudo (não sobe duas vezes)
    if (this.assentando) return fn()
    const H = this.height
    const y = Math.min(H(x, z), H(x + r, z), H(x - r, z), H(x, z + r), H(x, z - r))
    if (Math.abs(y) < 1e-4) return fn()
    const geos = [...this.cells.values(), ...this.glows.values(), this.portaGeo, this.portaLuz]
    const marks = new Map(geos.map((g) => [g, g.p.length]))
    const nb = this.blockers.length
    const porta = this.portaCaixa
    this.assentando = true
    let out: T
    try {
      out = fn()
    } finally {
      this.assentando = false
    }
    // a peça que devolve um ponto (o topo do poste, onde a corda/cabo prende) devolve-o já no chão do morro
    if (Array.isArray(out) && out.length === 3 && out.every((v) => typeof v === "number")) out = [out[0], out[1] + y, out[2]] as T
    for (const g of [...this.cells.values(), ...this.glows.values(), this.portaGeo, this.portaLuz]) {
      if (g.fixa) continue
      for (let k = (marks.get(g) ?? 0) + 1; k < g.p.length; k += 3) g.p[k] += y
    }
    for (let i = nb; i < this.blockers.length; i++) this.blockers[i].y0 = (this.blockers[i].y0 ?? 0) + y
    if (this.portaCaixa && this.portaCaixa !== porta) this.portaCaixa.y0 = (this.portaCaixa.y0 ?? 0) + y
    return out
  }
  ponto(nome: string, x: number, z: number, ang = 0) {
    this.pontos[nome] = { x, z, ang }
  }
  zona(setor: number, poly: XZ[]) {
    this.zonas.push({ setor, poly })
  }
  /** Planta oval → duas caixas (reta e a 45°): aproxima o octógono. */
  blockOval(x: number, z: number, rx: number, rz: number, h: number) {
    this.block(x, z, rx * 0.8, rz * 0.8, h, 0)
    const r = (rx + rz) / 2
    this.block(x, z, r * 0.78, r * 0.78, h, Math.PI / 4)
  }
  get tris() {
    let n = (this.fundo.i.length + this.horizonte.i.length + this.horizonteLuz.i.length + this.portaGeo.i.length + this.portaLuz.i.length) / 3
    for (const g of this.cells.values()) n += g.i.length / 3
    for (const g of this.glows.values()) n += g.i.length / 3
    return n
  }
}

/** Distância de (x, z) à polilinha. */
export function distPath(x: number, z: number, pts: readonly XZ[]) {
  let best = Infinity
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1]
    const dx = bx - ax, dz = bz - az
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}

/**
 * Chão: grade de `step` m sobre o retângulo, um pedaço por bloco (as bordas batem: mesma função).
 * `color(x, z)` pinta (misture máscaras: trilha, capim, terra perto da rocha, margem). `height`
 * pode ter relevo (`morros`): rampa até `RAMPA_CAMINHO` no caminho e chão nivelado nos pontos. Em `fundo: true` vai para o pano de fundo (grade larga).
 */
export function ground(c: Cena, o: { x0: number; z0: number; x1: number; z1: number; step: number; color: (x: number, z: number) => RGB; height?: (x: number, z: number) => number; fundo?: boolean; y?: number; hole?: readonly [number, number, number, number] }) {
  const H = o.height ?? (() => 0)
  if (!o.fundo) c.height = H
  const { step, y = 0 } = o
  const put = (g: Geo, xa: number, za: number, xb: number, zb: number) => {
    const nx = Math.max(1, Math.round((xb - xa) / step)), nz = Math.max(1, Math.round((zb - za) / step))
    const base = g.count
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = xa + ((xb - xa) * i) / nx, z = za + ((zb - za) * j) / nz
        const e = 0.5
        const n: V3 = [H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)]
        const l = Math.hypot(n[0], n[1], n[2])
        g.v([x, y + H(x, z), z], [n[0] / l, n[1] / l, n[2] / l], o.color(x, z))
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e2 = d + 1
        g.i.push(a, b, d, b, e2, d)
      }
  }
  if (o.fundo) {
    // saia do pano de fundo: com `hole` = [x0, z0, x1, z1] da área jogável, contorna a área (não cobre o rio nem o relevo)
    if (!o.hole) return put(c.fundo, o.x0, o.z0, o.x1, o.z1)
    const [hx0, hz0, hx1, hz1] = o.hole
    put(c.fundo, o.x0, o.z0, o.x1, hz0)
    put(c.fundo, o.x0, hz1, o.x1, o.z1)
    put(c.fundo, o.x0, hz0, hx0, hz1)
    put(c.fundo, hx1, hz0, o.x1, hz1)
    return
  }
  const S = c.cell, O = c.off
  for (let cz = Math.floor((o.z0 - O) / S); cz * S + O < o.z1; cz++)
    for (let cx = Math.floor((o.x0 - O) / S); cx * S + O < o.x1; cx++) put(c.geo(cx * S + O + 1, cz * S + O + 1), Math.max(o.x0, cx * S + O), Math.max(o.z0, cz * S + O), Math.min(o.x1, (cx + 1) * S + O), Math.min(o.z1, (cz + 1) * S + O))
}

/**
 * Rio/canal: fita de `width` m ao longo da polilinha, em y = `y` (abaixo do chão), funda no meio e
 * clara na margem, com fio de espuma. Põe caixas de colisão (rio não se atravessa).
 */
export function river(c: Cena, pts: readonly XZ[], width: number, o: { y?: number; deep: RGB; shallow: RGB; foam: RGB; block?: boolean }) {
  const { y = -0.3, block = true } = o
  c.aguas.push({ pts, width })
  const across: [number, RGB][] = [[-0.5, o.foam], [-0.42, o.shallow], [0, o.deep], [0.42, o.shallow], [0.5, o.foam]]
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1]
    const L = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.round(L / 4))
    // normal de cada ponta = média com o trecho vizinho (a fita não abre na curva)
    const side = (i: number): XZ => {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)]
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1
      return [-dz / l, dx / l]
    }
    const sa = side(k), sb = side(k + 1)
    for (let s = 0; s < n; s++) {
      const t0 = s / n, t1 = (s + 1) / n
      const g = c.geo(ax + (bx - ax) * (t0 + t1) * 0.5, az + (bz - az) * (t0 + t1) * 0.5)
      const base = g.count
      for (const t of [t0, t1]) {
        const px = ax + (bx - ax) * t, pz = az + (bz - az) * t
        const sx = sa[0] + (sb[0] - sa[0]) * t, sz = sa[1] + (sb[1] - sa[1]) * t
        const wob = 0.92 + 0.16 * Math.sin((k + t) * 2.7)
        for (const [u, col] of across) g.v([px + sx * u * width, y, pz + sz * u * width], [0, 1, 0], mul(col, wob))
      }
      for (let j = 0; j < across.length - 1; j++) {
        const a = base + j, b = a + 1, d = a + across.length, e = d + 1
        g.i.push(a, d, b, b, d, e, a, b, d, b, e, d) // duas faces (a fita é fina; evita depender do sentido)
      }
    }
    if (block) c.block((ax + bx) / 2, (az + bz) / 2, L / 2 + width * 0.2, width * 0.5, 2, Math.atan2(bx - ax, bz - az) - Math.PI / 2)
  }
}

/** Espalha pontos numa grade com tremor: chama `fn(x, z, r)`; `r(n)` = número 0–1 estável do ponto. */
export function scatter(x0: number, z0: number, x1: number, z1: number, step: number, seed: number, fn: (x: number, z: number, r: (n: number) => number) => void) {
  const h = (a: number, b: number, n: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + (seed + n) * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  for (let j = 0; z0 + j * step < z1; j++)
    for (let i = 0; x0 + i * step < x1; i++) {
      const x = x0 + (i + 0.15 + 0.7 * h(i, j, 1)) * step, z = z0 + (j + 0.15 + 0.7 * h(i, j, 2)) * step
      if (x < x1 && z < z1) fn(x, z, (n) => h(i, j, 10 + n))
    }
}

/** O ponto (x, z) está dentro de alguma caixa (com folga `pad`)? */
export function blocked(c: Cena, x: number, z: number, pad = 0.4) {
  for (const b of c.blockers) {
    const cs = Math.cos(-b.rot), sn = Math.sin(-b.rot)
    const dx = x - b.x, dz = z - b.z
    const lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs
    if (Math.abs(lx) < b.hx + pad && Math.abs(lz) < b.hz + pad) return true
  }
  return false
}

/** Rampa máxima do CAMINHO (subida ÷ distância, 0,45 ≈ 24°): sobe-se sem esforço, nada de parede. */
export const RAMPA_CAMINHO = 0.45
/** Desnível máximo em 1 m em volta de um ponto do jogo (portal, chefe, lugar): chão nivelado. */
const NIVEL_PONTO = 0.08

/** Maior subida em 1 m em volta de (x, z) (as 4 direções). */
export function rampa(c: Cena, x: number, z: number) {
  const h = c.height(x, z)
  return Math.max(Math.abs(c.height(x + 1, z) - h), Math.abs(c.height(x - 1, z) - h), Math.abs(c.height(x, z + 1) - h), Math.abs(c.height(x, z - 1) - h))
}

/** Confere os caminhos: de 1 em 1 m, sem caixa em cima e com a rampa até `RAMPA_CAMINHO`. Devolve os pontos ruins. */
export function checkWalk(c: Cena) {
  const bad: string[] = []
  for (const path of c.walk)
    for (let k = 0; k < path.length - 1; k++) {
      const [ax, az] = path[k], [bx, bz] = path[k + 1]
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)))
      for (let s = 0; s <= n; s++) {
        const x = ax + ((bx - ax) * s) / n, z = az + ((bz - az) * s) / n
        if (blocked(c, x, z)) bad.push(`caixa em (${x.toFixed(1)}, ${z.toFixed(1)})`)
        else if (rampa(c, x, z) > RAMPA_CAMINHO) bad.push(`rampa forte no caminho em (${x.toFixed(1)}, ${z.toFixed(1)}): ${rampa(c, x, z).toFixed(2)}`)
      }
    }
  return bad
}

/** (x, z) está dentro do polígono? */
export function inPoly(x: number, z: number, poly: readonly XZ[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

/**
 * Confere os pontos e as zonas do jogo. Ponto: dentro da área, chão nivelado, sem caixa a 0,8 m.
 * Zona: toda dentro da área, ≥ 120 m² de chão livre e ≥ 70% livre (o monstro precisa de onde andar).
 * `exige` = o que a cena TEM que ter (cena inteira de Domínio: `meta.pontos` e `meta.setores`).
 */
export function checkMarcas(c: Cena, exige: { pontos?: readonly string[]; setores?: readonly number[] } = {}) {
  const bad: string[] = []
  const dentro = (x: number, z: number) => c.cells.has(c.key(x, z))
  // ponto: nivelado; zona: o monstro anda em rampa que se anda (`JUMP.MAX_SLOPE`)
  const livre = (x: number, z: number, pad: number, nivel = JUMP.MAX_SLOPE) => dentro(x, z) && !blocked(c, x, z, pad) && rampa(c, x, z) <= nivel
  for (const n of exige.pontos ?? []) if (!c.pontos[n]) bad.push(`falta o ponto "${n}"`)
  for (const s of exige.setores ?? []) if (!c.zonas.some((q) => q.setor === s)) bad.push(`falta a zona do setor ${s}`)
  for (const [n, p] of Object.entries(c.pontos)) {
    if (!dentro(p.x, p.z)) bad.push(`ponto "${n}" fora da área`)
    else if (!livre(p.x, p.z, 0.8, NIVEL_PONTO)) bad.push(`ponto "${n}" em cima de caixa ou de chão desnivelado`)
  }
  for (const q of c.zonas) {
    let tot = 0, ok = 0, fora = 0
    const xs = q.poly.map((p) => p[0]), zs = q.poly.map((p) => p[1])
    for (let z = Math.min(...zs) + 1; z < Math.max(...zs); z += 2)
      for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 2) {
        if (!inPoly(x, z, q.poly)) continue
        tot++
        if (!dentro(x, z)) fora++
        else if (livre(x, z, 0.5)) ok++
      }
    if (fora) bad.push(`zona do setor ${q.setor} sai da área`)
    else if (ok * 4 < 120) bad.push(`zona do setor ${q.setor} com só ${ok * 4} m² livres (mínimo 120)`)
    else if (ok < tot * 0.7) bad.push(`zona do setor ${q.setor} só ${Math.round((ok / tot) * 100)}% livre (mínimo 70%)`)
  }
  return bad
}

/**
 * Vira malhas: uma por bloco + o pano de fundo, todas com o MESMO material (cor por vértice,
 * quase sem reflexo). `grime` = variação de tom em mancha larga (0 desliga).
 */
/**
 * Chão embaixo do HORIZONTE em malha (sem névoa): as cenas têm saia de chão até 200 m, e o horizonte fica a
 * 175–300 m; esta saia de 200 a 300 m (na névoa, sai na cor dela) tira o céu que aparecia por baixo das
 * mesas/montanhas. O pé das malhas NÃO vai para a névoa: na câmera do jogo (baixa) o chão verde/branco chega
 * até o horizonte e um pé esbranquiçado vira fantasma (testado em 14/11, visual premium C8).
 */
export function chaoDoHorizonte(c: Cena, nevoa: RGB) {
  if (!c.horizonte.count && !c.horizonteLuz.count) return
  ground(c, { x0: -300, z0: -300, x1: 300, z1: 300, step: 100, color: () => nevoa, fundo: true, y: -0.08, hole: [-200, -200, 200, 200] })
}

/** O desgaste dos blocos no `finishCena` (uma vez só: a geometria fixa já tem). */
function desgastar(g: Geo, o: { grime?: number; bare?: RGB }) {
  if (g.fixa || (o.grime ?? 0.25) <= 0) return
  g.weather({ grime: o.grime ?? 0.25, rustAmt: 0, bare: o.bare ?? [0.95, 0.82, 0.62] })
}

/**
 * Deixa a cena PRONTA para guardar na memória e montar de novo sem refazer nada (Domínios,
 * 2026-11-15): o mesmo desgaste do `finishCena` (com as mesmas opções) e os arrays compactos.
 * Só os blocos, o fundo e o horizonte (o que o `finishCena` desenha); o brilho não leva desgaste.
 */
export function fixarCena(c: Cena, o: { grime?: number; bare?: RGB } = {}) {
  for (const g of c.cells.values()) {
    if (!g.count) continue
    desgastar(g, o)
    g.fixar()
  }
  if (c.fundo.count) {
    desgastar(c.fundo, o)
    c.fundo.fixar()
  }
  if (c.portaGeo.count) {
    desgastar(c.portaGeo, o)
    c.portaGeo.fixar()
  }
  for (const g of [...c.glows.values(), c.horizonte, c.horizonteLuz, c.portaLuz]) if (g.count) g.fixar()
}

export function finishCena(scene: Scene, c: Cena, o: { grime?: number; spec?: RGB; bare?: RGB; chaoUma?: boolean } = {}) {
  const mat = new StandardMaterial(`cena-${c.name}`, scene)
  mat.diffuseColor = new Color3(1, 1, 1)
  const sp = o.spec ?? [0.04, 0.04, 0.04]
  mat.specularColor = new Color3(sp[0], sp[1], sp[2])
  mat.specularPower = 8
  const meshes: Mesh[] = []
  const glowMat = new StandardMaterial(`cena-${c.name}-luz`, scene)
  glowMat.disableLighting = true
  glowMat.emissiveColor = new Color3(1, 1, 1)
  glowMat.diffuseColor = new Color3(0, 0, 0)
  glowMat.specularColor = new Color3(0, 0, 0)
  const add = (g: Geo, name: string, glow?: Geo) => {
    if (!g.count) return
    desgastar(g, o)
    let m = g.build(name, scene, mat)
    if (glow && glow.count) m = fuseGlow(m, glow.build(name + "-luz", scene, glowMat))
    m.isPickable = false
    meshes.push(m)
  }
  for (const [k, g] of c.cells) add(g, `cena-${c.name}-${k}`, c.glows.get(k))
  add(c.fundo, `cena-${c.name}-fundo`)
  // a porta do castelo: corpo + luz numa malha só (a luz sozinha quando a folha é só vitral)
  if (c.portaGeo.count) add(c.portaGeo, `cena-${c.name}-porta`, c.portaLuz)
  else if (c.portaLuz.count) {
    const m = c.portaLuz.build(`cena-${c.name}-porta`, scene, glowMat)
    m.isPickable = false
    meshes.push(m)
  }
  if (c.horizonte.count || c.horizonteLuz.count) {
    // sem névoa na malha (a bruma já vem pintada) e sem a sujeira por ruído (a escala é de montanha)
    let m = c.horizonte.count ? c.horizonte.build(`cena-${c.name}-horizonte`, scene, mat) : null
    if (c.horizonteLuz.count) {
      const l = c.horizonteLuz.build(`cena-${c.name}-horizonte-luz`, scene, glowMat)
      m = m ? fuseGlow(m, l) : l
    }
    if (m) {
      m.name = `cena-${c.name}-horizonte`
      m.applyFog = false
      m.isPickable = false
      meshes.push(m)
    }
  }
  // detalhe no chão do Domínio (chao-detalhe.ts): no material da cena e nas cópias que o fuseGlow fez
  aplicarChaoDetalhe(scene, mat, c.name, o.chaoUma)
  for (const m of meshes) if (m.material && m.material !== glowMat && m.material.getClassName() === "StandardMaterial") aplicarChaoDetalhe(scene, m.material as StandardMaterial, c.name, o.chaoUma)
  return { meshes, material: mat, glowMaterial: glowMat }
}

/** Uma colina: centro, raio (m) e altura (m). A rampa mais forte dela é ~0,86·h/r. */
export interface Morro {
  x: number
  z: number
  r: number
  h: number
}

/**
 * RELEVO de morrinhos (02/12, pedido do Alex: "colinas, aclives e declives, para não ficar tudo
 * plano"): soma de colinas suaves (gaussianas) + ondulação baixa, nunca abaixo de 0, e ACHATADO onde
 * o jogo precisa de chão nivelado (`planos`: raio cheio + borda de transição — portais, chefe,
 * lugares). Colina com r ≥ 2·h deixa o caminho abaixo de `RAMPA_CAMINHO`. `fora(x, z)` (0–1)
 * apaga onde não pode ter relevo (água, castelo).
 */
export function morros(o: { morros: readonly Morro[]; onda?: number; ondaEscala?: number; planos?: readonly { x: number; z: number; r: number; borda: number }[]; fora?: (x: number, z: number) => number }) {
  const k = o.ondaEscala ?? 0.06
  return (x: number, z: number) => {
    let h = 0
    for (const m of o.morros) {
      const d2 = ((x - m.x) * (x - m.x) + (z - m.z) * (z - m.z)) / (m.r * m.r)
      if (d2 < 9) h += m.h * Math.exp(-d2)
    }
    if (o.onda) h += o.onda * noise(x * k, 4.4, z * k)
    for (const p of o.planos ?? []) {
      const d = Math.hypot(x - p.x, z - p.z)
      if (d < p.r + p.borda) h *= smooth(p.r, p.r + p.borda, d)
    }
    if (o.fora) h *= o.fora(x, z)
    return Math.max(0, h)
  }
}

/** Quanto uma pedra de subir pode ficar acima do chão (ou da pedra de antes) e ainda se alcançar com um pulo (m). */
export const PULO_DEGRAU = JUMP_APEX + JUMP.STEP - 0.12

/**
 * PEDRA DE SUBIR (02/12, pedido do Alex: "pedras que dá pra pular e subir"): bloco de rocha de topo
 * quase plano com caixa `pisa` (o jogo deixa ficar em pé em cima). Até `PULO_DEGRAU` acima do chão
 * se alcança com um pulo; mais alto, faça escada (cada pedra até `PULO_DEGRAU` acima da anterior,
 * `y0` = a base, para empilhar). Assenta no relevo sozinha. `rot` = giro da pedra (rad).
 */
export function pedraDeSubir(c: Cena, x: number, z: number, o: { w: number; d: number; h: number; strata: Strata; rot?: number; top?: RGB; seed?: number; y0?: number }) {
  const { rot = 0, y0 = 0 } = o
  return c.assentar(
    x,
    z,
    () => {
      blocoRocha(c.geo(x, z), x, z, y0 - 0.3, y0 + o.h, o.w, o.d, { strata: o.strata, seed: o.seed, rot, taper: 0.9, tilt: 0.015, top: o.top })
      // a caixa do jogo gira ao contrário da malha (collision.ts usa a mão esquerda do Babylon)
      c.block(x, z, o.w * 0.44, o.d * 0.44, o.h, -rot, true)
      if (y0) c.blockers[c.blockers.length - 1].y0 = y0
      return y0 + o.h
    },
    Math.max(o.w, o.d) * 0.45,
  )
}

export { smooth }
