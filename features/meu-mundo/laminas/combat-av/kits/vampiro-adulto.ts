// features/meu-mundo/laminas/combat-av/kits/vampiro-adulto.ts — Vampiro adulto, piloto do refazer do Show na luta (17/12).
//
// Ordem do Alex (17/12): as habilidades no padrão dos "Chifres do Colosso" do Brutamontes — peças
// SÓLIDAS com textura + borda brilhante + proteção atrás; formas diferentes, SAINDO DO CHÃO e se
// MEXENDO; arcos que nascem FINOS como linha e terminam GROSSOS (largura da espada); o efeito fica
// 1–2 s a mais; no Poder a tela escurece um pouco; nada de branco estourado.
// Peças (Tripo nº 55–59, pipeline A): lua crescente de cristal de sangue, asa de morcego de obsidiana,
// vitral ogival com grade de espinhos, rosa de cristal carmim, vinha de espinhos em espiral.
// Corpo, clipes e sons continuam os da família (familyKit): aqui só trocam os efeitos dos 4 slots.
// Versão TOTAL (Poder 10.000) para o Alex aprovar; a escada (minTier) vem depois do OK.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial"
import type { CamKey } from "../../abilities/director"
import type { Scene } from "@babylonjs/core/scene"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh } from "../geo"
import { loadAvModel } from "../load-model"
import { drawSigil } from "../special/sigils"
import { Burst } from "../parts"

const BASE = "/meu-mundo/laminas/av/tripo/"
const URL = {
  moon: `${BASE}vamp-crescente-efb847.glb`,
  wing: `${BASE}vamp-asa-7e7e50.glb`,
  pane: `${BASE}vamp-vitral-f5826b.glb`,
  rose: `${BASE}vamp-rosa-7c39d2.glb`,
  vine: `${BASE}vamp-vinha-6c1602.glb`,
}

// signatures.ts vampiro.pal: #21010d #b80829 #ff386b #b84dff #ffe0ec — o topo fica rosa-vivo, nunca branco
const RAMP: Ramp = ["#21010d", "#c00a2e", "#ff4d78"]
const RIM: Ramp = ["#2a0010", "#e0163f", "#ff7a98"]
const VIOLET: Ramp = ["#12001e", "#8a1fd6", "#d58bff"]

/** Inclinação do arco do Corte: a crescente sai do chão e fica de pé na frente. */
const ARC_PITCH = -1.1
const ease = (u: number) => u * u * (3 - 2 * u)
const clamp01 = (u: number) => Math.max(0, Math.min(1, u))
const backOut = (u: number) => {
  const c = 1.9
  const x = u - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

// ─────────────────────────── geometria fino → grosso ───────────────────────────

function make(scene: Scene, name: string, pos: number[], uv: number[], idx: number[]) {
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
const widthAt = (u: number, w0: number, w1: number) => {
  const tip = Math.max(0, (u - 0.86) / 0.14)
  return (w0 + (w1 - w0) * Math.pow(u, 1.35)) * Math.sqrt(Math.max(0, 1 - tip * tip))
}

/** Arco no plano XZ, aberto para +Z, que ENGROSSA de w0 a w1 (u ao longo, v através; a lâmina fica do lado de fora). */
function taperArc(scene: Scene, name: string, r: number, sweep: number, w0: number, w1: number, segs = 40) {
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
function taperStrip(scene: Scene, name: string, w0: number, w1: number, segs = 16) {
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
interface Piece {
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
function runeTex(scene: Scene) {
  const old = runeCache.get(scene)
  if (old) return old
  const px = 512
  const t = new DynamicTexture("av-vampA-runes", { width: px, height: px }, scene, true)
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
function spiralMesh(scene: Scene, name: string, turns = 2.6, segs = 96) {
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

interface SolidOpts {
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
class Solids {
  readonly items: Piece[]
  readonly ready: Promise<unknown>
  private readonly insts: InstancedMesh[] = []
  private readonly own: Mesh[] = []
  readonly rim: EnergyMaterial
  private readonly spiralM: EnergyMaterial | null
  private mat: PBRMaterial | null = null
  private dead = false
  constructor(k: Kit, url: string, n: number, tag: string, o: SolidOpts = {}) {
    const scene = k.ctx.scene
    this.rim = new EnergyMaterial(scene, `${tag}-rim-m`, { mode: "shell", ramp: RIM, tex: runeTex(scene), tile: [2, 2], fresnel: 3.4, noise: 0.3, gain: o.rimGain ?? 1.3 })
    this.spiralM = o.spiral ? new EnergyMaterial(scene, `${tag}-spiral-m`, { mode: "ribbon", ramp: RIM, tex: k.tex("fx_blood", true), scroll: [-2.5, 0], tile: [4, 1], noise: 0.3, taper: 0.05, gain: 1.6, twoSided: true }) : null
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
    })
  }

  /** Um quadro: borda, inscrições e veio do sólido pulsando; espirais correndo. */
  tick(t: number, gain?: number) {
    this.rim.set(t, 1, 1, 0)
    if (gain != null) this.rim.gain(gain)
    if (this.mat) this.mat.emissiveIntensity = 1.5 + 1.7 * (0.5 + 0.5 * Math.sin(t * 4.5))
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

/** Grãos de sangue (lascas que voam quando uma peça se desfaz) e fumaça escura vermelha do chão. */
function shards(k: Kit, name: string, cap = 40) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("fx_blood"), cap, from: "#ff4d78", to: "#5a0214", size: [0.06, 0.2], life: [0.4, 0.9], speed: [2.5, 6.5], gravity: -11, up: true, spin: 4, stretch: true }))
}
function smoke(k: Kit, name: string, cap = 26, big = 1) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.smokeTex(), cap, from: "#4a0716", to: "#14020a", size: [1.2 * big, 2.8 * big], life: [1.0, 2.0], speed: [0.6, 2.2], gravity: 0.35, smoke: true, up: true, spin: 0.8 }))
}

/**
 * Peça saindo do chão: sobe enterrada → passa um pouco do tamanho → assenta (backOut), fica `hold`
 * segundos e afunda encolhendo. Devolve false quando acabou.
 */
function grow(p: Piece, dt: number, rise: number, onOut?: (p: Piece) => void) {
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

// ─────────────────────────── CORTE: Foice Carmesim ───────────────────────────
// Arco de espada que nasce como uma linha e termina da largura da lâmina (dois arcos: o golpe passa 2×),
// a lua crescente de cristal voa rodando como roda na linha do golpe com duas menores em órbita; no
// fim cravam no chão em volta do alvo, ficam ~1,5 s pulsando e se desfazem em lascas.

function vampSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-slash")
  const { scene } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-vampA-arc-${i}`, 2.0 + i * 0.4, 2.8, 0.03, 0.75 + i * 0.12), "ribbon", i ? VIOLET : RAMP, { tex: k.tex("fx_blood", true), scroll: [-1.5, 0], noise: 0.35, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-vampA-trail", 0.02, 0.9), "ribbon", RAMP, { tex: k.tex("fx_blood", true), scroll: [-3, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.0 }, null)
  const moons = new Solids(k, URL.moon, 8, "av-vampA-moon")
  const chips = shards(k, "chips")
  const fog = smoke(k, "fog", 22)
  const flies: Piece[] = []
  const start = new Vector3()
  const head = new Vector3()
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let flying = false
  const fwd = () => new Vector3(Math.sin(yaw), 0, Math.cos(yaw))

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, 1.0, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: moons.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "spawn") {
        yaw = a.facing
        const f = fwd()
        start.set(a.at.x - f.x * 1.2, 0, a.at.z - f.z * 1.2)
        head.copyFrom(a.at)
        // os dois arcos: diagonal para um lado e para o outro, um logo depois do outro
        arcs.forEach((p, i) => {
          // de pé na frente (o plano do arco de frente para a câmera de trás), em diagonal
          p.mesh.position.set(start.x, a.at.y - 0.55 - i * 0.2, start.z)
          p.mesh.rotation.set(ARC_PITCH, yaw, i ? 0.55 : -0.5)
          p.mesh.setEnabled(true)
        })
        arcT = 0
        trailT = 0
        trail.mesh.setEnabled(true)
        placeTrail()
        // a lua grande roda na linha do golpe; duas menores giram em volta dela
        flies.length = 0
        for (let i = 0; i < 3; i++) {
          const p = moons.take()
          p.hold = -1
          p.size = i === 0 ? H() * 0.62 : H() * 0.34
          p.spin = (i === 0 ? 14 : 18) * (i === 2 ? -1 : 1)
          p.roll = (i * Math.PI * 2) / 3
          p.base.copyFrom(a.at)
          flies.push(p)
        }
        flying = true
        fog.fire(new Vector3(start.x, 0.2, start.z), 5)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        const at = new Vector3(a.at.x, 0, a.at.z)
        // as luas que voavam somem; nascem as que cravam no chão em volta do alvo
        for (const p of flies) moons.hide(p)
        flies.length = 0
        for (let i = 0; i < 3; i++) {
          const p = moons.take()
          const ang = yaw + (i - 1) * 0.9 + Math.PI
          const d = i === 1 ? 0.9 : 1.5
          p.base.set(at.x + Math.sin(ang) * d, -0.25 * H(), at.z + Math.cos(ang) * d)
          p.yaw = ang + Math.PI / 2 + (Math.random() - 0.5) * 0.5
          p.roll = (Math.random() - 0.5) * 0.7
          p.size = H() * (i === 1 ? 0.85 : 0.6)
          p.hold = 1.5 + i * 0.12
          p.t = -i * 0.05
          p.spin = 0
          p.node.position.copyFrom(p.base)
          p.node.rotation.set(p.roll, p.yaw, 0)
        }
        chips.fire(new Vector3(at.x, 0.6, at.z), 30)
        fog.fire(new Vector3(at.x, 0.2, at.z), 8)
        if (m === "impact") ctx.shake(0.28)
      }
    },
    track(_id: number, at: Vector3) {
      if (!flying) return
      head.copyFrom(at)
      placeTrail()
    },
    step(dt: number) {
      t += dt
      let alive = false
      if (arcT >= 0) {
        arcT += dt
        arcs.forEach((p, i) => {
          const u = arcT - i * 0.07
          // cabeça corre do começo ao fim (0,14 s), fica 0,5 s, some por buracos em 1,2 s
          const headU = clamp01(u / 0.14) * 1.05
          const fade = clamp01((u - 0.65) / 1.2)
          p.m.set(t, clamp01(u), u < 0 ? 0 : 0.95 * (1 - fade * 0.4), fade, headU, 1.6)
          p.mesh.rotation.y = yaw + Math.min(0.25, Math.max(0, u) * 0.4)
          if (fade >= 1) p.mesh.setEnabled(false)
        })
        if (arcT > 2.0) arcT = -1
        else alive = true
      }
      if (trailT >= 0) {
        if (!flying) trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.2)
        trail.m.set(t, 1, 0.8 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          trail.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      for (const p of moons.items) {
        if (!p.on) continue
        if (flies.includes(p)) {
          // roda na linha do golpe (a lua em pé, girando no próprio eixo como roda) e as pequenas em órbita
          p.t += dt
          const big = p === flies[0]
          const s = Math.min(1, p.t / 0.08) * p.size
          p.node.scaling.set(s, s, s)
          const f = fwd()
          const side = new Vector3(f.z, 0, -f.x)
          const o = big ? 0 : 0.9
          const ang = p.roll + p.t * 9
          p.node.position.set(head.x + side.x * Math.cos(ang) * o, head.y - p.size * 0.5 + Math.sin(ang) * o, head.z + side.z * Math.cos(ang) * o)
          p.node.rotation.set(0, yaw, 0)
          p.inner.rotation.x = p.t * p.spin
          alive = true
          continue
        }
        // cravada no chão: gira como serra no lugar (17/12, Alex: "os círculos em volta do oponente girando"), borda e runas pulsando
        const on = grow(p, dt, 0.16, (q) => chips.fire(new Vector3(q.base.x, 0.4, q.base.z), 12))
        p.node.position.y = p.base.y + Math.sin(t * 30 + p.seed * 9) * 0.01
        p.inner.rotation.x += dt * (p.seed > 0.5 ? 7 : -7) * (1 - p.out)
        if (!on) moons.hide(p)
        else alive = true
      }
      moons.tick(t, 1.1 + 0.35 * Math.sin(t * 7))
      return alive
    },
    stop() {
      flying = false
      arcT = trailT = -1
      flies.length = 0
      moons.stop()
      k.stop()
    },
    dispose() {
      moons.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Passo de Morcego ───────────────────────────
// Asas de morcego de obsidiana brotam do chão dos dois lados do caminho (abrem para fora e batem uma vez).
// 17/12 (Alex): das asas saem partículas o tempo todo, e cada batida solta PRESSÃO DE AR — um anel que
// corre pelo chão com fumaça indo para fora em roda; no fim da investida, uma pressão maior. Rastro no
// chão fino→grosso. Tudo fica ~1,5 s depois de ele parar e as asas se fecham de volta para a terra.

function vampDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-dash")
  const { scene } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const wings = new Solids(k, URL.wing, 6, "av-vampA-wing", { rimGain: 1.0 })
  const trail = k.part(taperStrip(scene, "av-vampA-dtrail", 0.03, 1.5), "ribbon", RAMP, { tex: k.tex("fx_blood", true), scroll: [-4, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.1 }, null)
  const wake = k.part(taperStrip(scene, "av-vampA-wake", 0.02, 1.1), "ribbon", VIOLET, { tex: k.tex("fx_blood", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  // pressão de ar: anéis no chão (um por batida) — o anel corre para fora dentro do quadrado (modo radial)
  const gusts = Array.from({ length: 7 }, (_, i) => ({ p: k.part(quadMesh(scene, `av-vampA-gust-${i}`, 1), "radial", RIM, { tex: k.tex("fx_ripple"), noise: 0.35, gain: 1.35, ring: 0.09 }, null), t: -1, size: 3 }))
  // fumaça em roda: nasce na borda de um cilindro baixo e vai para fora
  const ringSmoke = smoke(k, "rsmoke", 70, 0.75)
  const cyl = ringSmoke.ps.createCylinderEmitter(1, 0.15, 0, 0)
  ringSmoke.ps.minEmitPower = 2.5
  ringSmoke.ps.maxEmitPower = 5
  // partículas que saem das asas (brasas de sangue subindo e voando para trás)
  const motes = k.burst(new Burst(scene, `${k.root.name}-motes`, ctx.tier, { tex: k.tex("fx_blood"), cap: 90, from: "#ff6a8e", to: "#4a0016", size: [0.07, 0.24], life: [0.6, 1.3], speed: [0.8, 3], gravity: 1.4, up: true, spin: 3, stretch: true }))
  const fog = smoke(k, "fog", 30)
  const chips = shards(k, "chips", 30)
  const start = new Vector3()
  const at = new Vector3()
  const tmp = new Vector3()
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let dropped = 0
  let side = 1
  let puff = 0
  let moteT = 0
  let next = 0

  const gust = (x: number, z: number, size: number) => {
    const g = gusts.find((q) => q.t < 0) ?? gusts[next++ % gusts.length]
    g.t = 0
    g.size = size
    g.p.mesh.position.set(x, 0.06, z)
    g.p.mesh.scaling.setAll(size)
    g.p.mesh.rotation.y = Math.random() * 6.28
    g.p.mesh.setEnabled(true)
    cyl.radius = size * 0.22
    ringSmoke.fire(tmp.set(x, 0.12, z), Math.round(10 + size * 3))
  }

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
    wake.mesh.position.set(start.x, H() * 0.5, start.z)
    wake.mesh.rotation.set(0, yaw, Math.PI / 2)
    wake.mesh.scaling.set(1, 1, len)
    // uma asa a cada ~1,1 m do caminho, lados alternados
    while (dropped < 5 && len > 0.4 + dropped * 1.1) {
      const d = 0.4 + dropped * 1.1
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      const p = wings.take()
      p.base.set(start.x + fx * d + fz * side * 0.75, 0, start.z + fz * d - fx * side * 0.75)
      p.yaw = yaw
      p.roll = side
      p.spin = 0
      p.size = H() * (0.75 + dropped * 0.06)
      p.hold = -1
      p.node.position.copyFrom(p.base)
      side = -side
      dropped++
      fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
    }
  }

  return {
    ready: wings.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        t = 0
        dropped = 0
        side = 1
        yaw = a.facing
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        trail.mesh.setEnabled(true)
        wake.mesh.setEnabled(true)
        gust(a.at.x, a.at.z, 3.2)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        // as asas ficam ~1,5 s e se fecham de volta (a última primeiro a ficar, a primeira a sair)
        wings.items.forEach((p, i) => {
          if (p.on) p.hold = p.t - 0.22 + 1.2 + i * 0.08
        })
        // a pressão grande da chegada
        gust(at.x, at.z, 5.2)
        chips.fire(tmp.set(at.x, 0.8, at.z), 20)
        if (m === "impact") ctx.shake(0.2)
      }
    },
    track(_id: number, p: Vector3) {
      if (!on) return
      at.set(p.x, 0, p.z)
      place()
    },
    step(dt: number) {
      t += dt
      let alive = false
      puff -= dt
      moteT -= dt
      if (on) {
        trail.m.set(t, t, 0.9, 0, 1.05, 0)
        wake.m.set(t, t, 0.55, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          fog.fire(tmp.set(at.x, 0.25, at.z), 2)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.4) / 1.2)
        trail.m.set(t, 1, 0.9 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.55 * (1 - u), u, 1.05, 0)
        if (u >= 1) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      for (const g of gusts) {
        if (g.t < 0) continue
        g.t += dt
        const u = clamp01(g.t / 0.85)
        g.p.m.set(t, 0.15 + 0.85 * ease(u), 1 - u, u * 0.5)
        if (u >= 1) {
          g.p.mesh.setEnabled(false)
          g.t = -1
        } else alive = true
      }
      const live: typeof wings.items = []
      for (const p of wings.items) {
        if (!p.on) continue
        const ok = grow(p, dt, 0.22, (q) => {
          chips.fire(tmp.set(q.base.x, 0.5, q.base.z), 10)
          gust(q.base.x, q.base.z, 2.2)
        })
        // abre para fora (de pé → inclinada para o lado) e bate uma vez; ao sair, fecha
        const open = ease(clamp01(p.t / 0.3)) * (1 - ease(p.out))
        const flap = Math.sin(clamp01((p.t - 0.25) / 0.5) * Math.PI) * 0.35
        p.node.rotation.set(0, p.yaw, p.roll * (0.15 + open * 0.55 + flap))
        // a batida empurra o ar: anel de pressão com fumaça em roda
        if (p.spin === 0 && p.t > 0.45) {
          p.spin = 1
          gust(p.base.x, p.base.z, 3.4)
        }
        if (!ok) wings.hide(p)
        else {
          alive = true
          if (p.out === 0) live.push(p)
        }
      }
      // partículas saindo da ponta de uma asa de cada vez (vai alternando)
      if (live.length && moteT <= 0) {
        moteT = 0.025
        const p = live[Math.floor(Math.random() * live.length)]
        const h = p.size * (0.55 + Math.random() * 0.4)
        const off = p.roll * p.size * 0.35 * Math.random()
        motes.fire(tmp.set(p.base.x + Math.cos(p.yaw) * off, h, p.base.z - Math.sin(p.yaw) * off), 3)
      }
      wings.tick(t)
      return alive
    },
    stop() {
      on = false
      fadeT = -1
      for (const g of gusts) g.t = -1
      wings.stop()
      k.stop()
    },
    dispose() {
      wings.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Vitral de Sangue ───────────────────────────
// Seis vitrais ogivais com grade de espinhos SOBEM do chão em volta do vampiro (um depois do outro),
// dois arcos de proteção atrás dele (finos → grossos, girando devagar), três vinhas de espinhos em
// espiral rodando entre os vitrais e um selo no chão. Golpe recebido: o vitral do lado acende e
// solta lascas. Dura o escudo da regra + ~1 s, depois afunda.

function vampShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-shield")
  const { scene } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const NP = 6
  const panes = new Solids(k, URL.pane, NP, "av-vampA-pane", { rimGain: 1.2 })
  const vines = new Solids(k, URL.vine, 3, "av-vampA-svine", { rimGain: 1.2, spiral: true })
  const guard = [0, 1].map((i) => k.part(taperArc(scene, `av-vampA-guard-${i}`, 1.95 + i * 0.25, 2.4, 0.04, 0.6), "ribbon", i ? VIOLET : RAMP, { tex: k.tex("fx_blood", true), scroll: [-0.8, 0], noise: 0.35, taper: 0.06, gain: 1.0 }, null))
  const floor = k.part(quadMesh(scene, "av-vampA-sfloor", 5.2), "radial", RAMP, { tex: k.tex("fx_ripple"), noise: 0.3, gain: 0.9, ring: 0.06 }, null)
  const chips = shards(k, "chips", 40)
  const fog = smoke(k, "fog", 24)
  const at = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flare = 0
  let flareAt = -1

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.forEach((p, i) => {
      // atrás de quem lança: o arco aberto para trás, em pé
      p.mesh.position.set(at.x, 0.2 + i * 0.15, at.z)
      p.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI + (i ? 0.18 : -0.12), 0)
    })
  }

  return {
    ready: Promise.all([panes.ready, vines.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        panes.items.forEach((p, i) => {
          panes.use(p)
          const ang = facing + (i / NP) * Math.PI * 2 + Math.PI / NP
          p.yaw = ang
          p.base.set(Math.sin(ang) * 1.45, 0, Math.cos(ang) * 1.45)
          p.size = H() * 0.78
          p.hold = -1
          p.t = -i * 0.06
          p.node.scaling.setAll(0.001)
        })
        vines.items.forEach((p, i) => {
          vines.use(p)
          const ang = facing + (i / 3) * Math.PI * 2
          p.yaw = ang
          p.base.set(Math.sin(ang) * 2.05, 0, Math.cos(ang) * 2.05)
          p.size = H() * 0.62
          p.hold = -1
          p.t = -0.2 - i * 0.07
          p.node.scaling.setAll(0.001)
        })
        for (const p of guard) p.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(new Vector3(at.x, 0.2, at.z), 10)
        chips.fire(new Vector3(at.x, 0.3, at.z), 24)
        ctx.shake(0.12)
      } else if (m === "hit") {
        // o vitral virado para o golpe acende
        const ang = Math.atan2(a.at.x - at.x, a.at.z - at.z)
        let best = 9
        panes.items.forEach((p, i) => {
          const d = Math.abs(Math.atan2(Math.sin(p.yaw - ang), Math.cos(p.yaw - ang)))
          if (d < best) {
            best = d
            flareAt = i
          }
        })
        flare = 1
        chips.fire(a.at, 16)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        // fica ~1 s depois do fim da regra e afunda, um vitral depois do outro
        panes.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.06))
        vines.items.forEach((p, i) => (p.hold = p.t - 0.3 + 0.8 + i * 0.05))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      lay()
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flare = Math.max(0, flare - dt * 3)
      let alive = false
      panes.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.3, (q) => chips.fire(new Vector3(at.x + q.base.x, 0.6, at.z + q.base.z), 8))
        // de pé, de frente para fora, girando devagar em volta (Y), com um balanço leve
        const ang = p.yaw + upT * 0.35
        p.node.position.set(at.x + Math.sin(ang) * 1.45, Math.sin(t * 2 + i) * 0.04, at.z + Math.cos(ang) * 1.45)
        p.node.rotation.set(0, ang + Math.PI / 2, Math.sin(t * 1.6 + i) * 0.04)
        if (!live) panes.hide(p)
        else alive = true
      })
      vines.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.4)
        const ang = p.yaw - upT * 0.6
        p.node.position.set(at.x + Math.sin(ang) * 2.05, 0, at.z + Math.cos(ang) * 2.05)
        // o caracol de frente para fora, girando no próprio eixo (as espirais giram junto)
        p.node.rotation.set(0, ang + Math.PI / 2, 0)
        p.inner.rotation.x += dt * 3 * (i % 2 ? -1 : 1)
        if (!live) vines.hide(p)
        else alive = true
      })
      panes.tick(t, 1.1 + flare * 1.2 + 0.2 * Math.sin(t * 5))
      vines.tick(t)
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      guard.forEach((p, i) => {
        const u = upT - 0.12 - i * 0.08
        p.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
        p.mesh.rotation.y += dt * (i ? -0.25 : 0.2)
        if (out >= 1) p.mesh.setEnabled(false)
      })
      floor.m.set(t, clamp01(upT / 0.5), 0.75 * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.3
      if (out >= 1) floor.mesh.setEnabled(false)
      if (flareAt >= 0 && flare <= 0) flareAt = -1
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      panes.stop()
      vines.stop()
      k.stop()
    },
    dispose() {
      panes.dispose()
      vines.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Rosa de Sangue ───────────────────────────
// 17/12 (Alex): o vampiro fica ATRÁS; ele ergue a mão, nasce um PENTAGRAMA na mão e aí, à frente dele,
// surge tudo: selo-pentagrama no chão, três luas descendo em espiral, seis vinhas em caracol que brotam,
// GIRAM e brilham com espirais de energia e chicoteiam no dano (0,85 s da regra), e a ROSA gigante,
// meio transparente, girando no meio. A tela escurece um pouco; câmera atrás e acima mostra tudo.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 32, dist: 2.9, high: 1.05, look: 0.9, lead: 0.4, fov: 0.95 },
  { t: 0.5, yaw: 26, dist: 4.4, high: 1.5, look: 0.75, lead: 2.6, fov: 1.04 },
  { t: 0.9, yaw: 18, dist: 6.2, high: 2.1, look: 0.6, lead: 5.4, fov: 1.12 },
  { t: 1.7, yaw: 12, dist: 6.6, high: 2.3, look: 0.6, lead: 5.4, fov: 1.12 },
  { t: 2.2, yaw: 0, dist: 3.6, high: 0.9, look: 0.5, lead: 2, fov: 0.92 },
]

/** Pentagrama branco no preto (o shader usa o canal r como máscara). */
function pentaTex(scene: Scene, name: string, px: number) {
  const dt = new DynamicTexture(name, { width: px, height: px }, scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.strokeStyle = "#fff"
  g.fillStyle = "#fff"
  g.lineCap = "round"
  g.lineJoin = "round"
  drawSigil(g, px, "pentagram")
  dt.update(false)
  return dt
}

function vampUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-ult")
  const { scene, tier } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const rose = new Solids(k, URL.rose, 1, "av-vampA-rose", { rimGain: 1.3, ghost: 0.62 })
  const vines = new Solids(k, URL.vine, 6, "av-vampA-uvine", { rimGain: 1.35, spiral: true })
  const moons = new Solids(k, URL.moon, 3, "av-vampA-umoon", { rimGain: 1.2 })
  const ptex = pentaTex(scene, "av-vampA-penta", tier === "low" ? 512 : 1024)
  k.texs.push(ptex)
  // pentagrama da mão (em pé, de frente para onde ele olha) e o do chão (grande, na frente)
  const handSigil = k.part(quadMesh(scene, "av-vampA-hsigil", 1, true), "radial", RIM, { tex: ptex, noise: 0.1, gain: 1.7, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-vampA-fsigil", 1), "radial", RIM, { tex: ptex, noise: 0.1, gain: 1.35, ring: 0.04 }, null)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-vampA-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? VIOLET : RAMP, { tex: k.tex("fx_blood", true), scroll: [-1.2, 0], noise: 0.35, taper: 0.06, gain: 1.0 }, null))
  const chips = shards(k, "chips", 60)
  const fog = smoke(k, "fog", 34, 1.3)
  const sparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("fx_blood"), cap: 40, from: "#ff7a98", to: "#5a0214", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let dimK = 1
  let spark = 0

  const ringPos = (i: number, n: number, r: number, spin = 0) => {
    const ang = facing + (i / n) * Math.PI * 2 + spin
    return new Vector3(at.x + Math.sin(ang) * r, 0, at.z + Math.cos(ang) * r)
  }
  const handNow = () => {
    const b = ctx.bone?.("mixamorig:RightHand") ?? ctx.bone?.("mixamorig:LeftHand")
    if (b) hand.copyFrom(b)
    else hand.set(hero.x + Math.sin(facing) * 0.4, H() * 0.85, hero.z + Math.cos(facing) * 0.4)
    // um palmo à frente da mão
    hand.x += Math.sin(facing) * 0.35
    hand.z += Math.cos(facing) * 0.35
    return hand
  }

  const fire = () => {
    boom = true
    const p = rose.take()
    p.base.copyFrom(at)
    p.size = H() * 1.25
    p.hold = 2.1
    p.yaw = facing + Math.PI
    p.node.position.copyFrom(at)
    // as luas descem e cravam em volta da rosa
    moons.items.forEach((m, i) => {
      m.base.copyFrom(ringPos(i, 3, 2.6, 0.5))
      m.base.y = -0.2 * H()
      m.hold = 1.8 + i * 0.1
      m.t = 0.0001
      m.out = 0
      m.size = H() * 0.75
    })
    chips.fire(tmp.set(at.x, 0.8, at.z), 60)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    ctx.shake(0.55)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([rose.ready, vines.ready, moons.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // na FRENTE dele: na linha do olhar, na distância do alvo (4,5–7 m) — ele não fica no meio
        const d = a.aim ? Math.min(7, Math.max(4.5, Math.hypot(a.aim.x - a.at.x, a.aim.z - a.at.z))) : 5.2
        at.set(a.at.x + Math.sin(facing) * d, 0, a.at.z + Math.cos(facing) * d)
        rt = 0
        boom = false
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        floorSigil.mesh.position.set(at.x, 0.06, at.z)
        floorSigil.mesh.setEnabled(false)
        for (const s of spirals) {
          s.mesh.position.set(at.x, 0.1, at.z)
          s.mesh.setEnabled(false)
        }
        vines.items.forEach((p, i) => {
          vines.use(p)
          p.base.copyFrom(ringPos(i, 6, 3.1, 0.26))
          p.size = H() * (0.85 + (i % 2) * 0.25)
          p.hold = 2.9 + i * 0.05
          p.t = -0.45 - i * 0.05
          p.spin = (i % 2 ? -1 : 1) * (2.2 + Math.random())
          p.node.scaling.setAll(0.001)
          p.node.position.copyFrom(p.base)
        })
        moons.items.forEach((p, i) => {
          moons.use(p)
          p.size = H() * 0.55
          p.hold = -1
          p.roll = (i / 3) * Math.PI * 2
          p.node.scaling.setAll(0.001)
        })
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      // o relógio da regra manda: o dano cai no 0,85
      if (rt >= 0 && !boom && tr >= 0.85) fire()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      // escurece um pouco desde o lançamento e volta devagar no fim
      const want = rt < 3.4 ? 0.8 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 6 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      // pentagrama da MÃO: abre girando (0–0,45 s), brilha, solta faíscas e se apaga quando o chão acende
      if (handSigil.mesh.isEnabled()) {
        const hu = clamp01(rt / 0.45)
        const hOut = clamp01((rt - 0.9) / 0.35)
        handSigil.mesh.position.copyFrom(handNow())
        handSigil.mesh.rotation.set(0, facing, rt * 2.5)
        handSigil.mesh.scaling.setAll((0.5 + 1.1 * backOut(hu)) * (1 + hOut * 0.6))
        handSigil.m.set(t, hu, 1 - hOut, hOut * 0.8)
        spark -= dt
        if (spark <= 0 && hOut < 1) {
          spark = 0.04
          sparks.fire(hand, 3)
        }
        if (hOut >= 1) handSigil.mesh.setEnabled(false)
      }
      // pentagrama do CHÃO, na frente: nasce quando a mão já brilha (0,4 s), gira, some no fim
      if (rt > 0.4 && rt < 4.2) {
        if (!floorSigil.mesh.isEnabled()) floorSigil.mesh.setEnabled(true)
        const fu = clamp01((rt - 0.4) / 0.45)
        const out = clamp01((rt - 3.2) / 0.7)
        floorSigil.mesh.scaling.setAll(7.5)
        floorSigil.mesh.rotation.y = rt * 0.6
        floorSigil.m.set(t, fu, 0.9 * (1 - out), out)
        if (out >= 1) floorSigil.mesh.setEnabled(false)
      }
      // luas: antes do dano giram descendo sobre o centro; depois cravam
      moons.items.forEach((p, i) => {
        if (!p.on) return
        if (!boom) {
          p.t += dt
          const ang = p.roll + rt * 3.2
          const r = 2.4 - rt * 0.8
          const s = clamp01((rt - 0.35) / 0.25) * p.size
          p.node.scaling.set(s || 0.001, s || 0.001, s || 0.001)
          p.node.position.set(at.x + Math.sin(ang) * r, 3.0 - rt * 1.8, at.z + Math.cos(ang) * r)
          p.node.rotation.set(0, ang, 0)
          p.inner.rotation.x = rt * 9
          alive = true
          return
        }
        p.inner.rotation.x = 0
        const live = grow(p, dt, 0.14, (q) => chips.fire(tmp.set(q.base.x, 0.4, q.base.z), 10))
        const ang = Math.atan2(p.base.x - at.x, p.base.z - at.z)
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0.35, ang + Math.PI / 2, 0.2 * (i - 1))
        if (!live) moons.hide(p)
        else alive = true
      })
      // vinhas em caracol: brotam de frente para o centro e GIRAM no próprio eixo (as espirais giram junto);
      // no dano chicoteiam para dentro e giram mais rápido
      vines.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.5)
        const lash = boom ? Math.sin(clamp01((rt - 0.85 - i * 0.03) / 0.35) * Math.PI) : 0
        const lean = -0.2 + lash * 0.8 + Math.sin(t * 3 + i) * 0.05
        p.node.position.copyFrom(p.base)
        // a face do caracol (normal em X) de frente para o centro
        p.node.rotation.set(0, Math.atan2(at.x - p.base.x, at.z - p.base.z) + Math.PI / 2, lean)
        p.inner.rotation.x += dt * p.spin * (boom ? 1.8 : 1)
        if (!live) vines.hide(p)
        else alive = true
      })
      // rosa: nasce do chão, abre (passa do tamanho) e GIRA (meio transparente)
      for (const p of rose.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.42, (q) => {
          chips.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        p.node.rotation.set(0, p.yaw + (rt - 0.85) * 1.3, 0)
        p.node.position.y = Math.sin(t * 2.2) * 0.03
        if (!live) rose.hide(p)
        else alive = true
      }
      // arcos em espiral subindo em volta da rosa (finos → grossos)
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.08
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.0 + i * 0.7)
          s.mesh.rotation.set(0.2 * (i ? -1 : 1), facing + v * (i ? -2.4 : 2.8), 0)
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.85 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      rose.tick(t, 1.1 + 0.35 * Math.sin(t * 4))
      vines.tick(t, 1.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * 6)))
      moons.tick(t)
      if (!alive && dimK > 0.995) {
        ctx.dim?.(1)
        rt = -1
        return false
      }
      return true
    },
    stop() {
      if (rt >= 0) ctx.dim?.(1)
      rt = -1
      dimK = 1
      rose.stop()
      vines.stop()
      moons.stop()
      k.stop()
    },
    dispose() {
      rose.dispose()
      vines.dispose()
      moons.dispose()
      k.dispose()
    },
  }
}

/** Ficha do vampiro adulto: corpo e sons da família (sangue) + os 4 efeitos novos. */
export function vampiroAdultoKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: vampSlash }
  if (s.dash) s.dash = { ...s.dash, fx: vampDash }
  if (s.shield) s.shield = { ...s.shield, fx: vampShield }
  // Poder: ergue a mão (RCast da biblioteca dos clãs) e o pentagrama nasce nela; câmera atrás mostrando a frente
  if (s.ult) s.ult = { ...s.ult, fx: vampUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...base.textures, "fx_ripple"] }
}

/** 17/12 (Alex aprovou): o vampiro da classe base, jovem e adulto (as vampiras são a mesma classe). Brasa e Rochedo terão as deles. */
export const VAMPIRO_SHOW_BODIES = ["vampiro", "vampira", "vampiro_adulto", "vampira_adulta"]
