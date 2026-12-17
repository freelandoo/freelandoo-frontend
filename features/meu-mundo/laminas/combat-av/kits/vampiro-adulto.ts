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
import type { Scene } from "@babylonjs/core/scene"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh } from "../geo"
import { loadAvModel } from "../load-model"
import { MAX_CAMERA } from "../max"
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

/** Uma peça no ar: nó que o efeito move; dentro, o sólido e a casca da borda. */
interface Piece {
  node: TransformNode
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

/** Textura preta 4×4: a casca só mostra o Fresnel (a borda), sem pintar a peça inteira. */
function blackTex(scene: Scene, name: string) {
  const t = new DynamicTexture(name, { width: 4, height: 4 }, scene, false)
  const g = t.getContext()
  g.fillStyle = "#000"
  g.fillRect(0, 0, 4, 4)
  t.update(false)
  return t
}

/**
 * N cópias de uma peça do Tripo: o sólido (PBR do arquivo, veio vermelho aceso) + uma casca levemente
 * maior com Fresnel na cor do vampiro (a borda brilhante, que entra na camada de brilho da luta).
 */
class Solids {
  readonly items: Piece[]
  readonly ready: Promise<unknown>
  private readonly insts: InstancedMesh[] = []
  private rimMesh: Mesh | null = null
  readonly rim: EnergyMaterial
  private dead = false
  constructor(
    k: Kit,
    url: string,
    n: number,
    tag: string,
    rimGain = 1.3,
  ) {
    const scene = k.ctx.scene
    const bt = blackTex(scene, `${tag}-black`)
    k.texs.push(bt)
    this.rim = new EnergyMaterial(scene, `${tag}-rim-m`, { mode: "shell", ramp: RIM, tex: bt, fresnel: 3.4, noise: 0.25, gain: rimGain })
    this.items = Array.from({ length: n }, (_, i) => {
      const node = new TransformNode(`${tag}-${i}`, scene)
      node.setEnabled(false)
      return { node, on: false, t: 0, hold: 1, out: 0, size: 1, base: new Vector3(), yaw: 0, roll: 0, spin: 0, seed: Math.random() }
    })
    this.ready = loadAvModel(scene, url).then((src) => {
      if (!src || this.dead) return
      const rim = src.clone(`${tag}-rim`, null, true)
      rim.material = this.rim.mat
      rim.position.y = -200
      rim.setEnabled(true)
      this.rimMesh = rim
      this.items.forEach((p, i) => {
        const a = src.createInstance(`${tag}-solid-${i}`)
        a.parent = p.node
        a.position.setAll(0)
        a.isPickable = false
        const b = rim.createInstance(`${tag}-shell-${i}`)
        b.parent = p.node
        b.position.set(0, -0.01, 0)
        b.scaling.setAll(1.045)
        b.isPickable = false
        this.insts.push(a, b)
      })
    })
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
    this.rimMesh?.dispose()
    this.rim.dispose()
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
          p.node.rotation.set(p.t * p.spin, yaw, 0)
          alive = true
          continue
        }
        // cravada no chão: pulsa a borda e treme de leve
        const on = grow(p, dt, 0.16, (q) => chips.fire(new Vector3(q.base.x, 0.4, q.base.z), 12))
        p.node.position.y = p.base.y + Math.sin(t * 30 + p.seed * 9) * 0.01
        if (!on) moons.hide(p)
        else alive = true
      }
      moons.rim.set(t, 1, 1, 0)
      moons.rim.gain(1.1 + 0.35 * Math.sin(t * 7))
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
// Asas de morcego de obsidiana brotam do chão dos dois lados do caminho (abrem para fora, batem uma
// vez e ficam), rastro no chão fino→grosso até onde o vampiro chega, fumaça vermelha nos pés. Tudo
// fica ~1,5 s depois de ele parar e as asas se fecham de volta para dentro da terra.

function vampDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-dash")
  const { scene } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const wings = new Solids(k, URL.wing, 6, "av-vampA-wing", 0.9)
  const trail = k.part(taperStrip(scene, "av-vampA-dtrail", 0.03, 1.5), "ribbon", RAMP, { tex: k.tex("fx_blood", true), scroll: [-4, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.1 }, null)
  const wake = k.part(taperStrip(scene, "av-vampA-wake", 0.02, 1.1), "ribbon", VIOLET, { tex: k.tex("fx_blood", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const fog = smoke(k, "fog", 30)
  const chips = shards(k, "chips", 30)
  const start = new Vector3()
  const at = new Vector3()
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let dropped = 0
  let side = 1
  let puff = 0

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
      p.size = H() * (0.75 + dropped * 0.06)
      p.hold = -1
      p.node.position.copyFrom(p.base)
      side = -side
      dropped++
      fog.fire(new Vector3(p.base.x, 0.2, p.base.z), 3)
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
        fog.fire(new Vector3(a.at.x, 0.2, a.at.z), 8)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        // as asas ficam ~1,5 s e se fecham de volta (a última primeiro a ficar, a primeira a sair)
        wings.items.forEach((p, i) => {
          if (p.on) p.hold = p.t - 0.22 + 1.2 + i * 0.08
        })
        fog.fire(new Vector3(at.x, 0.2, at.z), 8)
        chips.fire(new Vector3(at.x, 0.8, at.z), 20)
        if (m === "impact") ctx.shake(0.16)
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
      if (on) {
        trail.m.set(t, t, 0.9, 0, 1.05, 0)
        wake.m.set(t, t, 0.55, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          fog.fire(new Vector3(at.x, 0.25, at.z), 2)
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
      for (const p of wings.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.22, (q) => chips.fire(new Vector3(q.base.x, 0.5, q.base.z), 10))
        // abre para fora (de pé → inclinada para o lado) e bate uma vez; ao sair, fecha
        const open = ease(clamp01(p.t / 0.3)) * (1 - ease(p.out))
        const flap = Math.sin(clamp01((p.t - 0.25) / 0.5) * Math.PI) * 0.35
        p.node.rotation.set(0, p.yaw, p.roll * (0.15 + open * 0.55 + flap))
        if (!live) wings.hide(p)
        else alive = true
      }
      wings.rim.set(t, 1, 1, 0)
      return alive
    },
    stop() {
      on = false
      fadeT = -1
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
  const panes = new Solids(k, URL.pane, NP, "av-vampA-pane", 1.2)
  const vines = new Solids(k, URL.vine, 3, "av-vampA-svine", 1.0)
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
        p.node.rotation.set(0, upT * 2.4 + i, 0)
        if (!live) vines.hide(p)
        else alive = true
      })
      panes.rim.set(t, 1, 1, 0)
      panes.rim.gain(1.1 + flare * 1.2 + 0.2 * Math.sin(t * 5))
      vines.rim.set(t, 1, 1, 0)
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
// A tela escurece um pouco; sobre o alvo abre um selo no chão e três luas crescentes giram descendo;
// seis vinhas de espinhos brotam em volta e se curvam; no dano (0,85 s da regra) a ROSA GIGANTE de
// cristal nasce do chão e abre, as vinhas chicoteiam para dentro, as luas cravam em volta e dois arcos
// sobem em espiral. Fica ~2 s depois do Poder e afunda. GlowLayer baixa (o jogo já corta no Poder).

function vampUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vampA-ult")
  const { scene } = ctx
  const H = () => Math.max(1.6, ctx.bodyHeight())
  const rose = new Solids(k, URL.rose, 1, "av-vampA-rose", 1.25)
  const vines = new Solids(k, URL.vine, 6, "av-vampA-uvine", 1.1)
  const moons = new Solids(k, URL.moon, 3, "av-vampA-umoon", 1.2)
  const sigil = k.part(quadMesh(scene, "av-vampA-usigil", 7), "radial", RAMP, { tex: k.tex("fx_ripple"), noise: 0.25, gain: 0.95, ring: 0.05 }, null)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-vampA-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? VIOLET : RAMP, { tex: k.tex("fx_blood", true), scroll: [-1.2, 0], noise: 0.35, taper: 0.06, gain: 1.0 }, null))
  const chips = shards(k, "chips", 60)
  const fog = smoke(k, "fog", 34, 1.3)
  const at = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let dimK = 1

  const ringPos = (i: number, n: number, r: number, spin = 0) => {
    const ang = facing + (i / n) * Math.PI * 2 + spin
    return new Vector3(at.x + Math.sin(ang) * r, 0, at.z + Math.cos(ang) * r)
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
    chips.fire(new Vector3(at.x, 0.8, at.z), 60)
    fog.fire(new Vector3(at.x, 0.3, at.z), 14)
    ctx.shake(0.55)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([rose.ready, vines.ready, moons.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        const aim = a.aim ?? new Vector3(a.at.x + Math.sin(a.facing) * 4, 0, a.at.z + Math.cos(a.facing) * 4)
        at.set(aim.x, 0, aim.z)
        rt = 0
        boom = false
        sigil.mesh.position.set(at.x, 0.06, at.z)
        sigil.mesh.setEnabled(true)
        for (const s of spirals) {
          s.mesh.position.set(at.x, 0.1, at.z)
          s.mesh.setEnabled(false)
        }
        vines.items.forEach((p, i) => {
          vines.use(p)
          p.base.copyFrom(ringPos(i, 6, 3.1, 0.26))
          p.yaw = facing + (i / 6) * Math.PI * 2 + 0.26
          p.size = H() * (0.85 + (i % 2) * 0.25)
          p.hold = 2.9 + i * 0.05
          p.t = -0.1 - i * 0.05
          p.node.scaling.setAll(0.001)
          p.node.position.copyFrom(p.base)
        })
        moons.items.forEach((p, i) => {
          moons.use(p)
          p.size = H() * 0.55
          p.hold = -1
          p.roll = (i / 3) * Math.PI * 2
        })
        fog.fire(new Vector3(at.x, 0.2, at.z), 8)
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
      // selo: abre na carga, gira, some no fim
      const out = clamp01((rt - 3.2) / 0.7)
      sigil.m.set(t, clamp01(rt / 0.6), 0.85 * (1 - out), out)
      sigil.mesh.rotation.y = rt * 0.5
      if (out >= 1) sigil.mesh.setEnabled(false)
      // luas: antes do dano giram descendo sobre o alvo; depois cravam
      moons.items.forEach((p, i) => {
        if (!p.on) return
        if (!boom) {
          p.t += dt
          const ang = p.roll + rt * 3.2
          const r = 2.2 - rt * 0.8
          const s = Math.min(1, rt / 0.25) * p.size
          p.node.scaling.set(s, s, s)
          p.node.position.set(at.x + Math.sin(ang) * r, 2.6 - rt * 1.6, at.z + Math.cos(ang) * r)
          p.node.rotation.set(rt * 9, ang, 0)
          alive = true
          return
        }
        const live = grow(p, dt, 0.14, (q) => chips.fire(new Vector3(q.base.x, 0.4, q.base.z), 10))
        const ang = Math.atan2(p.base.x - at.x, p.base.z - at.z)
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0.35, ang + Math.PI / 2, 0.2 * (i - 1))
        if (!live) moons.hide(p)
        else alive = true
      })
      // vinhas: brotam na carga curvadas para fora; no dano chicoteiam para dentro (em cima da rosa) e voltam
      vines.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.5)
        const lash = boom ? Math.sin(clamp01((rt - 0.85 - i * 0.03) / 0.35) * Math.PI) : 0
        const lean = -0.25 + lash * 0.95 + Math.sin(t * 3 + i) * 0.05
        p.node.position.copyFrom(p.base)
        // de frente para o alvo e inclinada em volta do eixo lateral: + = para dentro (em cima da rosa)
        p.node.rotation.set(lean, Math.atan2(at.x - p.base.x, at.z - p.base.z), 0)
        if (!live) vines.hide(p)
        else alive = true
      })
      // rosa: nasce do chão, abre (cresce passando do tamanho) e gira devagar
      for (const p of rose.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.42, (q) => {
          chips.fire(new Vector3(q.base.x, 1, q.base.z), 40)
          fog.fire(new Vector3(q.base.x, 0.3, q.base.z), 8)
        })
        p.node.rotation.set(0, p.yaw + (rt - 0.85) * 0.35, 0)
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
      rose.rim.set(t, 1, 1, 0)
      rose.rim.gain(1.0 + 0.3 * Math.sin(t * 4))
      vines.rim.set(t, 1, 1, 0)
      moons.rim.set(t, 1, 1, 0)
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
export function vampiroAdultoKit(arch: AvArch): AvKit {
  const base = familyKit("vampiro_adulto", arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: vampSlash }
  if (s.dash) s.dash = { ...s.dash, fx: vampDash }
  if (s.shield) s.shield = { ...s.shield, fx: vampShield }
  if (s.ult) s.ult = { ...s.ult, fx: vampUlt, own: { camera: MAX_CAMERA } }
  return { ...base, id: `vampiro_adulto-show:${arch}`, textures: [...base.textures, "fx_ripple"] }
}

export const VAMPIRO_ADULTO_BODIES = ["vampiro_adulto"]
