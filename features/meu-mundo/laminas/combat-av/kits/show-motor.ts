// features/meu-mundo/laminas/combat-av/kits/show-motor.ts — motor comum do Show na luta (17/12).
//
// Tirado da ficha aprovada do vampiro (kits/vampiro-adulto.ts) para cada linha (Brasa, Rochedo, raposas…)
// usar as mesmas peças: sólidos do Tripo com casca de runas acesas e veio pulsando, eixo do meio que gira,
// espirais de energia, arcos fino→grosso, peças saindo do chão (grow), lascas, fumaça e pressão de ar.
// Cada ficha só traz a coreografia e as cores.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial"
import type { Scene } from "@babylonjs/core/scene"
import { EnergyMaterial } from "../energy-material"
import { Kit, type Ramp } from "../family/fx"
import { quadMesh } from "../geo"
import { loadAvModel } from "../load-model"
import { drawSigil, type SigilId } from "../special/sigils"
import { Burst } from "../parts"

export const SHOW_TRIPO = "/meu-mundo/laminas/av/tripo/"

export const ease = (u: number) => u * u * (3 - 2 * u)
export const clamp01 = (u: number) => Math.max(0, Math.min(1, u))
export const backOut = (u: number) => {
  const c = 1.9
  const x = u - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

// ─────────────────────────── geometria fino → grosso ───────────────────────────

export function make(scene: Scene, name: string, pos: number[], uv: number[], idx: number[]) {
  const m = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = pos
  vd.indices = idx
  vd.uvs = uv
  const nor: number[] = []
  VertexData.ComputeNormals(pos, idx, nor)
  vd.normals = nor
  vd.applyToMesh(m)
  m.isPickable = false
  m.doNotSyncBoundingInfo = true
  m.alwaysSelectAsActiveMesh = true
  m.setEnabled(false)
  return m
}

/** Largura ao longo do golpe: linha no começo, largura cheia no fim, ponta arredondada (estilo dos arcos de espada de anime). */
export const widthAt = (u: number, w0: number, w1: number) => {
  const tip = Math.max(0, (u - 0.86) / 0.14)
  return (w0 + (w1 - w0) * Math.pow(u, 1.35)) * Math.sqrt(Math.max(0, 1 - tip * tip))
}

/** Arco no plano XZ, aberto para +Z, que ENGROSSA de w0 a w1 (u ao longo, v através; a lâmina fica do lado de fora). */
export function taperArc(scene: Scene, name: string, r: number, sweep: number, w0: number, w1: number, segs = 40) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const a = -sweep / 2 + sweep * u
    const w = widthAt(u, w0, w1)
    for (let j = 0; j < 2; j++) {
      const rr = j === 0 ? r - w * 0.8 : r + w * 0.2
      pos.push(Math.sin(a) * rr, 0, Math.cos(a) * rr)
      uv.push(u, j)
    }
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  return make(scene, name, pos, uv, idx)
}

/** Faixa reta ao longo de +Z (comprimento 1) que engrossa de w0 a w1. */
export function taperStrip(scene: Scene, name: string, w0: number, w1: number, segs = 16) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const w = widthAt(u, w0, w1) / 2
    pos.push(-w, 0, u, w, 0, u)
    uv.push(u, 0, u, 1)
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  return make(scene, name, pos, uv, idx)
}

// ─────────────────────────── peças sólidas ───────────────────────────

/** Uma peça no ar: nó que o efeito move; dentro, o eixo do meio (gira) com o sólido, a casca e as espirais. */
export interface Piece {
  node: TransformNode
  /** eixo no MEIO da peça (0,5 m da base): girar aqui roda a peça no lugar */
  inner: TransformNode
  on: boolean
  t: number
  /** quanto tempo fica de pé depois de nascer (s); −1 = até mandarem sair */
  hold: number
  /** 0..1 da saída (afunda e encolhe) */
  out: number
  size: number
  base: Vector3
  yaw: number
  roll: number
  spin: number
  seed: number
}

/**
 * Inscrições (17/12, Alex: "as pontas do Brutamontes têm inscrições que ficam brilhando"): runas e veios
 * brancos no preto. A casca mostra a borda (Fresnel) + estas linhas acesas por cima do sólido. Uma por cena.
 */
const runeCache = new WeakMap<Scene, DynamicTexture>()
export function runeTex(scene: Scene) {
  const old = runeCache.get(scene)
  if (old) return old
  const px = 512
  const t = new DynamicTexture("av-show-runes", { width: px, height: px }, scene, true)
  const g = t.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.strokeStyle = "#fff"
  g.lineCap = "round"
  g.lineJoin = "round"
  let s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  // veios que serpenteiam
  g.lineWidth = 3
  for (let i = 0; i < 16; i++) {
    let x = rnd() * px
    let y = rnd() * px
    g.beginPath()
    g.moveTo(x, y)
    for (let j = 0; j < 9; j++) {
      x += (rnd() - 0.5) * 80
      y += (rnd() - 0.5) * 80
      g.lineTo(x, y)
    }
    g.stroke()
  }
  // runas góticas pequenas
  g.lineWidth = 4
  for (let i = 0; i < 46; i++) {
    const cx = rnd() * px
    const cy = rnd() * px
    const r = 8 + rnd() * 12
    const kind = Math.floor(rnd() * 4)
    g.beginPath()
    if (kind === 0) {
      g.moveTo(cx, cy - r)
      g.lineTo(cx, cy + r)
      g.moveTo(cx - r * 0.6, cy - r * 0.3)
      g.lineTo(cx + r * 0.6, cy + r * 0.3)
    } else if (kind === 1) {
      g.arc(cx, cy, r * 0.7, 0.6, 5.2)
      g.moveTo(cx, cy - r)
      g.lineTo(cx, cy + r)
    } else if (kind === 2) {
      g.moveTo(cx - r, cy + r)
      g.lineTo(cx, cy - r)
      g.lineTo(cx + r, cy + r)
      g.moveTo(cx - r * 0.5, cy + r * 0.1)
      g.lineTo(cx + r * 0.5, cy + r * 0.1)
    } else {
      g.moveTo(cx - r, cy)
      g.lineTo(cx + r, cy)
      g.moveTo(cx, cy - r)
      g.lineTo(cx, cy + r)
      g.moveTo(cx + r * 0.45, cy)
      g.arc(cx, cy, r * 0.45, 0, Math.PI * 2)
    }
    g.stroke()
  }
  t.update(false)
  runeCache.set(scene, t)
  return t
}

/** Espiral chata no plano YZ (a vinha em caracol é fina em X), raio 0,05 → 0,5, fina → grossa. */
export function spiralMesh(scene: Scene, name: string, turns = 2.6, segs = 96) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const a = u * turns * Math.PI * 2
    const r = 0.05 + 0.45 * u
    const w = widthAt(u, 0.008, 0.075)
    for (let j = 0; j < 2; j++) {
      const rr = r + (j === 0 ? -w / 2 : w / 2)
      pos.push(0, Math.sin(a) * rr, Math.cos(a) * rr)
      uv.push(u, j)
    }
    if (i < segs) {
      const k = i * 2
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  return make(scene, name, pos, uv, idx)
}

export interface SolidOpts {
  /** cor da borda e das inscrições (a da linha) */
  rim: Ramp
  /** textura das espirais (grão da linha) */
  grain?: string
  /** pulso do veio aceso do sólido: [mín, máx] de emissiveIntensity */
  vein?: [number, number]
  rimGain?: number
  /** espirais de energia dos dois lados da peça (as vinhas em caracol) */
  spiral?: boolean
  /** opacidade do sólido (a rosa do Poder, meio transparente) */
  ghost?: number
}

/**
 * N cópias de uma peça do Tripo: o sólido (PBR do arquivo, veio vermelho aceso e pulsando) + uma casca
 * levemente maior com a borda e as inscrições acesas na cor do vampiro (entra na camada de brilho).
 */
export class Solids {
  readonly items: Piece[]
  readonly ready: Promise<unknown>
  private readonly insts: InstancedMesh[] = []
  private readonly own: Mesh[] = []
  readonly rim: EnergyMaterial
  private readonly spiralM: EnergyMaterial | null
  private mat: PBRMaterial | null = null
  private dead = false
  /** A idade do show ainda não alcança estas peças (growth.ts): ficam invisíveis. */
  private muted = false
  private readonly vein: [number, number]
  constructor(k: Kit, url: string, n: number, tag: string, o: SolidOpts) {
    k.grow(3, (vis) => {
      this.muted = !vis
      for (const i of this.insts) i.isVisible = vis
    })
    this.vein = o.vein ?? [1.5, 3.2]
    const scene = k.ctx.scene
    this.rim = new EnergyMaterial(scene, `${tag}-rim-m`, { mode: "shell", ramp: o.rim, tex: runeTex(scene), tile: [2, 2], fresnel: 3.4, noise: 0.3, gain: o.rimGain ?? 1.3 })
    this.spiralM = o.spiral ? new EnergyMaterial(scene, `${tag}-spiral-m`, { mode: "ribbon", ramp: o.rim, tex: k.tex(o.grain ?? "fx_blood", true), scroll: [-2.5, 0], tile: [4, 1], noise: 0.3, taper: 0.05, gain: 1.6, twoSided: true }) : null
    this.items = Array.from({ length: n }, (_, i) => {
      const node = new TransformNode(`${tag}-${i}`, scene)
      const inner = new TransformNode(`${tag}-${i}-in`, scene)
      inner.parent = node
      inner.position.set(0, 0.5, 0)
      node.setEnabled(false)
      return { node, inner, on: false, t: 0, hold: 1, out: 0, size: 1, base: new Vector3(), yaw: 0, roll: 0, spin: 0, seed: Math.random() }
    })
    this.ready = loadAvModel(scene, url).then((src) => {
      if (!src || this.dead) return
      if (src.material instanceof PBRMaterial) {
        this.mat = src.material
        if (o.ghost != null) {
          this.mat.alpha = o.ghost
          this.mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
          this.mat.needDepthPrePass = true
        }
      }
      const rim = src.clone(`${tag}-rim`, null, true)
      rim.material = this.rim.mat
      rim.position.y = -200
      rim.setEnabled(true)
      this.own.push(rim)
      let sp: Mesh | null = null
      if (this.spiralM) {
        sp = spiralMesh(scene, `${tag}-spiral`)
        sp.material = this.spiralM.mat
        sp.position.y = -200
        sp.setEnabled(true)
        this.own.push(sp)
      }
      this.items.forEach((p, i) => {
        const a = src.createInstance(`${tag}-solid-${i}`)
        a.parent = p.inner
        a.position.set(0, -0.5, 0)
        a.isPickable = false
        const b = rim.createInstance(`${tag}-shell-${i}`)
        b.parent = p.inner
        b.position.set(0, -0.51, 0)
        b.scaling.setAll(1.045)
        b.isPickable = false
        this.insts.push(a, b)
        if (sp) {
          for (const x of [-0.13, 0.13]) {
            const c = sp.createInstance(`${tag}-spiral-${i}-${x > 0 ? "a" : "b"}`)
            c.parent = p.inner
            c.position.set(x, 0, 0)
            c.rotation.x = x > 0 ? 0 : Math.PI / 3
            c.isPickable = false
            this.insts.push(c)
          }
        }
      })
      for (const i of this.insts) i.isVisible = !this.muted
    })
  }

  /** Um quadro: borda, inscrições e veio do sólido pulsando; espirais correndo. */
  tick(t: number, gain?: number) {
    this.rim.set(t, 1, 1, 0)
    if (gain != null) this.rim.gain(gain)
    if (this.mat) this.mat.emissiveIntensity = this.vein[0] + (this.vein[1] - this.vein[0]) * (0.5 + 0.5 * Math.sin(t * 4.5))
    this.spiralM?.set(t, 1, 1, 0, 1.05, 0)
  }

  /** Acende uma peça livre (ou a mais antiga). */
  take(): Piece {
    return this.use(this.items.find((x) => !x.on) ?? this.items.reduce((a, b) => (a.t > b.t ? a : b)))
  }

  /** Acende ESTA peça. */
  use(p: Piece): Piece {
    p.on = true
    p.t = 0
    p.out = 0
    p.seed = Math.random()
    p.inner.rotation.setAll(0)
    p.node.setEnabled(true)
    return p
  }

  hide(p: Piece) {
    p.on = false
    p.node.setEnabled(false)
  }

  any() {
    return this.items.some((p) => p.on)
  }

  stop() {
    for (const p of this.items) this.hide(p)
  }

  dispose() {
    this.dead = true
    for (const i of this.insts) i.dispose()
    for (const m of this.own) m.dispose()
    this.rim.dispose()
    this.spiralM?.dispose()
    for (const p of this.items) p.node.dispose()
  }
}

/** Cores das lascas e da fumaça de uma linha. */
export interface Tone {
  grain: string
  hi: string
  lo: string
  smokeHi: string
  smokeLo: string
}
export const BLOOD: Tone = { grain: "fx_blood", hi: "#ff4d78", lo: "#5a0214", smokeHi: "#4a0716", smokeLo: "#14020a" }

/** Grãos de sangue (lascas que voam quando uma peça se desfaz) e fumaça escura vermelha do chão. */
export function shards(k: Kit, name: string, cap = 40, tone: Tone = BLOOD) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex(tone.grain), cap, from: tone.hi, to: tone.lo, size: [0.06, 0.2], life: [0.4, 0.9], speed: [2.5, 6.5], gravity: -11, up: true, spin: 4, stretch: true }))
}
export function smoke(k: Kit, name: string, cap = 26, big = 1, tone: Tone = BLOOD) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.smokeTex(), cap, from: tone.smokeHi, to: tone.smokeLo, size: [1.2 * big, 2.8 * big], life: [1.0, 2.0], speed: [0.6, 2.2], gravity: 0.35, smoke: true, up: true, spin: 0.8 }))
}

/**
 * Peça saindo do chão: sobe enterrada → passa um pouco do tamanho → assenta (backOut), fica `hold`
 * segundos e afunda encolhendo. Devolve false quando acabou.
 */
export function grow(p: Piece, dt: number, rise: number, onOut?: (p: Piece) => void) {
  p.t += dt
  const u = clamp01(p.t / rise)
  let s = backOut(u)
  if (p.hold >= 0 && p.t > rise + p.hold) {
    if (p.out === 0) onOut?.(p)
    p.out = clamp01((p.t - rise - p.hold) / 0.55)
    s *= 1 - ease(p.out)
  }
  const k = Math.max(0.001, s) * p.size
  p.node.scaling.set(k, k, k)
  return !(p.out >= 1)
}

/** Selo branco no preto (o shader usa o canal r como máscara). */
export function sigilTex(scene: Scene, name: string, px: number, id: SigilId = "pentagram") {
  const dt = new DynamicTexture(name, { width: px, height: px }, scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.strokeStyle = "#fff"
  g.fillStyle = "#fff"
  g.lineCap = "round"
  g.lineJoin = "round"
  drawSigil(g, px, id)
  dt.update(false)
  return dt
}

/**
 * Pressão de ar (17/12, Alex): anel que corre pelo chão + fumaça indo para fora em roda.
 * `fire(x, z, tamanho)`; `step(t, dt)` devolve true enquanto algum anel corre.
 */
export class Gusts {
  private readonly rings: { p: ReturnType<Kit["part"]>; t: number }[]
  private readonly puff: Burst
  private readonly cyl: ReturnType<Burst["ps"]["createCylinderEmitter"]>
  private readonly tmp = new Vector3()
  private next = 0
  constructor(k: Kit, tag: string, rim: Ramp, tone: Tone = BLOOD, n = 7) {
    const scene = k.ctx.scene
    this.rings = Array.from({ length: n }, (_, i) => ({ p: k.part(quadMesh(scene, `${tag}-gust-${i}`, 1), "radial", rim, { tex: k.tex("fx_ripple"), noise: 0.35, gain: 1.35, ring: 0.09 }, null), t: -1 }))
    this.puff = smoke(k, "rsmoke", 70, 0.75, tone)
    this.cyl = this.puff.ps.createCylinderEmitter(1, 0.15, 0, 0)
    this.puff.ps.minEmitPower = 2.5
    this.puff.ps.maxEmitPower = 5
  }
  fire(x: number, z: number, size: number) {
    const g = this.rings.find((q) => q.t < 0) ?? this.rings[this.next++ % this.rings.length]
    g.t = 0
    g.p.mesh.position.set(x, 0.06, z)
    g.p.mesh.scaling.setAll(size)
    g.p.mesh.rotation.y = Math.random() * 6.28
    g.p.mesh.setEnabled(true)
    this.cyl.radius = size * 0.22
    this.puff.fire(this.tmp.set(x, 0.12, z), Math.round(10 + size * 3))
  }
  step(t: number, dt: number) {
    let alive = false
    for (const g of this.rings) {
      if (g.t < 0) continue
      g.t += dt
      const u = clamp01(g.t / 0.85)
      g.p.m.set(t, 0.15 + 0.85 * ease(u), 1 - u, u * 0.5)
      if (u >= 1) {
        g.p.mesh.setEnabled(false)
        g.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const g of this.rings) {
      g.t = -1
      g.p.mesh.setEnabled(false)
    }
  }
}
