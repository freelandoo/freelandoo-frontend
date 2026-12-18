// features/meu-mundo/laminas/combat-av/kits/aeryn.ts — Show na luta do deus AERYN (jovem e adulto).
//
// Identidade (signatures.ts aeryn: família engrenagem, penas nas costas, golpe em chuva, sobem lâminas, selo de
// engrenagem; nomes "Asa de Bronze", "Pena Cortante", "Voo Rasante", "Asas Fechadas"): peças próprias do Tripo
// (nº 118–122) de bronze de corda com veios âmbar — a pena-lâmina, o par de asas mecânicas, a engrenagem de
// dentes-lâmina, o falcão-deus e a chave de corda. Âmbar contido: bronze e âmbar, nada soma em branco.
//
// Deuses diferentes (18/12, Alex: "cada um com uma particularidade"): o Aeryn é o deus do VOO e do VENTO — nada dele
// pousa. Poder: uma TURBINA grande gira de pé na frente do peito e chama o falcão, que chega de longe, dá DUAS voltas
// rasantes em volta do alvo (cada passada corta), sobe, mergulha ATRAVESSANDO o alvo e vai embora para o alto (não
// pousa); a câmera acompanha o falcão em volta. Corte: TORNADO de penas subindo em espiral em volta do alvo. Investida:
// rastro de vento atrás e penas que ficam no ar e caem devagar, como pegadas. Escudo: asas saem das COSTAS dele e se
// fecham em casulo. (O Morkhan sai do próprio corpo; o Aurion cai do céu; o Kragor rompe debaixo; a Maru passa em arco;
// a Iris se monta no ar; o Noctis sai da sombra do adversário.) Motor em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh, tubeMesh } from "../geo"
import { Burst } from "../parts"
import type { SigilId } from "../special/sigils"
import { Gusts, SHOW_TRIPO, Solids, backOut, clamp01, ease, grow, sigilTex, smoke, taperArc, taperStrip, type Tone } from "./show-motor"

const URL = {
  feather: `${SHOW_TRIPO}aeryn-pena-ab7bfd.glb`,
  wing: `${SHOW_TRIPO}aeryn-asa-d4cfcf.glb`,
  gear: `${SHOW_TRIPO}aeryn-engrenagem-d1928b.glb`,
  falcon: `${SHOW_TRIPO}aeryn-falcao-3f730a.glb`,
}

// aeryn.pal: #1a0e04 #9a5a1c #ffb24d #ffe0a0 #fff8e8 — o topo de cada rampa fica no âmbar, abaixo do branco
const AMBER: Ramp = ["#140a02", "#9a5a1c", "#e8983a"]
const BRONZE: Ramp = ["#120a04", "#6e4a26", "#c99a5e"]
const RIM: Ramp = ["#160c02", "#b8641a", "#f0a040"]
/** o vento: quase transparente, só o miolo âmbar acende */
const WIND: Ramp = ["#080402", "#4a2a0c", "#c8803a"]
const MIST: Tone = { grain: "zp_spark", hi: "#f0a040", lo: "#1a0e04", smokeHi: "#2a1c10", smokeLo: "#0a0603" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: a pena é um crescente no plano Y-Z (com 0 o plano contém o yaw: ela corta para a frente no
 * próprio plano); a engrenagem é um disco Y-Z com a gema em +X (+π/2 = disco de frente para o yaw, gira no `inner.x`);
 * o falcão tem o bico em +X (+π/2); o par de asas tem a frente em +Z (π = a frente para dentro, para ele).
 */
const FACE = { gear: Math.PI / 2, falcon: Math.PI / 2, wing: Math.PI }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas de corda: âmbar e bronze (uma Burst por cor; `fire` reparte, `one` escolhe). */
class Sparks {
  private readonly b: Burst[]
  constructor(k: Kit, name: string, cap = 60, big = 1) {
    const cols: [string, string][] = [["#f0a040", "#2a1404"], ["#c99a5e", "#1a1006"]]
    this.b = cols.map(([from, to], i) => k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}-${i}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from, to, size: [0.05 * big, 0.15 * big], life: [0.45, 1.0], speed: [2.0, 5.5], gravity: -6, up: true, spin: 4, stretch: true })))
  }
  fire(at: Vector3, n: number) {
    const each = Math.max(1, Math.round(n / 2))
    for (const b of this.b) b.fire(at, each)
  }
  one(at: Vector3, n: number, i: number) {
    this.b[i % 2].fire(at, n)
  }
}
/** Plumas de bronze caindo devagar, balançando. */
function plumes(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#e8983a", to: "#140a02", size: [0.05, 0.13], life: [1.0, 2.0], speed: [0.4, 1.2], gravity: -0.6, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = AMBER, id: SigilId = "gear") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 0.95, ring: 0.04 }, null)
}
const outCubic = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u)

/**
 * Cortes de vento: duas fitas cruzadas (se veem de qualquer lado) que riscam um ponto numa direção e se apagam em
 * 0,4 s — o "corte" de cada passada do falcão e das penas do tornado.
 */
class Cuts {
  private readonly sets: { s: ReturnType<Kit["part"]>[]; t: number }[]
  private i = 0
  constructor(k: Kit, tag: string, n: number, w1 = 0.26) {
    this.sets = Array.from({ length: n }, (_, j) => ({
      s: [0, 1].map((c) => {
        const p = k.part(taperStrip(k.ctx.scene, `${tag}-cut-${j}-${c}`, 0.02, w1), "ribbon", c ? WIND : AMBER, { tex: k.tex("fx_rays", true), scroll: [-4, 0], tile: [2, 1], noise: 0.45, taper: 0.06, gain: 0.95 }, null)
        p.mesh.setEnabled(false)
        return p
      }),
      t: -1,
    }))
  }
  /** risca de `len` metros centrado em (cx, cy, cz), na direção yaw/pitch, tombado `roll` */
  fire(cx: number, cy: number, cz: number, yaw: number, len: number, pitch = 0, roll = 0) {
    const set = this.sets[this.i++ % this.sets.length]
    const dx = Math.sin(yaw) * Math.cos(pitch)
    const dy = -Math.sin(pitch)
    const dz = Math.cos(yaw) * Math.cos(pitch)
    set.s.forEach((m, c) => {
      m.mesh.position.set(cx - dx * len * 0.5, cy - dy * len * 0.5, cz - dz * len * 0.5)
      m.mesh.rotation.set(pitch, yaw, roll + (c ? Math.PI / 2 : 0))
      m.mesh.scaling.set(1, 1, len)
      m.mesh.setEnabled(true)
    })
    set.t = 0
  }
  step(t: number, dt: number) {
    let alive = false
    for (const set of this.sets) {
      if (set.t < 0) continue
      set.t += dt
      const head = clamp01(set.t / 0.09)
      const out = clamp01((set.t - 0.12) / 0.3)
      for (const m of set.s) m.m.set(t, head, 0.9 * (1 - out), out, head * 1.05, 1.6)
      if (out >= 1) {
        for (const m of set.s) m.mesh.setEnabled(false)
        set.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const set of this.sets) {
      set.t = -1
      for (const m of set.s) m.mesh.setEnabled(false)
    }
  }
}

// ─────────────────────────── CORTE: Pena Cortante ───────────────────────────
// Da mão saem dois arcos (âmbar e bronze) e a ENGRENAGEM de dentes-lâmina voa na linha do golpe ROLANDO como roda, com
// rastro. No alvo nasce um TORNADO: um funil de vento torcido (duas paredes girando em sentidos opostos) e nove
// PENAS-LÂMINA que sobem em espiral em volta dele, duas voltas e meia, de pé e de lado como pás de turbina; a cada
// volta um corte de vento risca o alvo; no alto as penas se abrem para fora e somem em plumas.

const NT = 9
/** quanto o tornado dura subindo (s) e quantas voltas dá */
const TW = 1.15
const TURNS = 2.5

function aerynSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-aer-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? BRONZE : AMBER, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = [AMBER, BRONZE].map((ramp, i) => k.part(taperStrip(scene, `av-aer-trail-${i}`, 0.015, 0.45), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.gear, 1, "av-aer-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const tornado = new Solids(k, URL.feather, NT, "av-aer-storn", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.4] })
  // o funil: duas paredes torcidas (cone que abre para cima), girando em sentidos opostos
  const funnels = [AMBER, WIND].map((ramp, i) => k.part(tubeMesh(scene, `av-aer-sfunnel-${i}`, 0.55 + i * 0.15, 1.35 + i * 0.25, 1, 28, 4, 2.6 * (i ? -1 : 1)), "shell", ramp, { tex: k.tex("fx_rays", true), scroll: [i ? -1.2 : 1.2, -2.2], fresnel: 0.7, noise: 0.5, gain: 0.85 }, null))
  const floor = sigilFloor(k, "sfloor", 512, AMBER, "feathers")
  const cuts = new Cuts(k, "av-aer-scut", 4)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const sparks = new Sparks(k, "sparks", 70)
  const fall = plumes(k, "plumes", 60)
  const gusts = new Gusts(k, "av-aer-sgust", RIM, MIST, 5)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  let fly: (typeof flyer.items)[number] | null = null
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let twT = -1
  let flying = false
  let puff = 0
  let cutN = 0
  let burst = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 0.5) * 0.14, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }

  return {
    ready: Promise.all([flyer.ready, tornado.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        if (a.hand) {
          castHand.copyFrom(a.hand)
          castAt = t
        }
        return
      }
      if (m === "spawn") {
        yaw = a.facing
        if (t - castAt < 1.2) start.copyFrom(castHand)
        else handOf(ctx, a.at, yaw, start)
        head.copyFrom(a.at)
        arcs.forEach((p, i) => {
          p.mesh.position.set(start.x - Math.sin(yaw) * 0.6, start.y - 1.2 - i * 0.2, start.z - Math.cos(yaw) * 0.6)
          p.mesh.rotation.set(-1.1, yaw, i ? 0.35 : -0.25)
          p.mesh.setEnabled(true)
        })
        arcT = 0
        trailT = 0
        for (const p of trails) p.mesh.setEnabled(true)
        placeTrail()
        const p = flyer.take()
        p.hold = -1
        p.size = H() * 0.55
        fly = p
        flying = true
        sparks.fire(start, 12)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          flyer.hide(fly)
          fly = null
        }
        // o tornado: as penas nascem rentes ao chão em roda e sobem girando, uma pouco atrás da outra
        tornado.items.forEach((p, i) => {
          tornado.use(p)
          p.roll = (i / NT) * Math.PI * 2
          p.size = H() * (0.72 + (i % 3) * 0.08)
          p.hold = TW + 0.05
          p.t = -i * 0.035
          p.node.scaling.setAll(0.001)
        })
        twT = 0
        cutN = 0
        burst = false
        for (const f of funnels) {
          f.mesh.setEnabled(true)
          f.mesh.position.set(hit.x, 0.02, hit.z)
        }
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        sparks.fire(tmp.set(hit.x, 0.8, hit.z), 30)
        fog.fire(tmp.set(hit.x, 0.2, hit.z), 6)
        gusts.fire(hit.x, hit.z, 4.0)
        ctx.shake(0.18)
        ctx.hitStop(0.05)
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
          const u = arcT - i * 0.08
          const headU = clamp01(u / 0.15) * 1.05
          const fade = clamp01((u - 0.7) / 1.3)
          p.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - fade * 0.4), fade, headU, 1.6)
          if (fade >= 1) p.mesh.setEnabled(false)
        })
        if (arcT > 2.2) arcT = -1
        else alive = true
      }
      if (trailT >= 0) {
        if (!flying) trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.3)
        for (const p of trails) p.m.set(t, 1, 0.7 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          for (const p of trails) p.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      // a engrenagem voa de pé ROLANDO como roda (o disco Y-Z do arquivo contém o yaw; gira no inner.x)
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.7, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.set(p.t * 20, 0, 0)
        puff -= dt
        if (puff <= 0) {
          puff = 0.04
          sparks.fire(tmp.copyFrom(head), 3)
        }
        alive = true
      }
      if (twT >= 0) {
        twT += dt
        const out = clamp01((twT - TW - 0.1) / 0.45)
        // o funil cresce de baixo para cima e gira; no fim se abre e some
        funnels.forEach((f, i) => {
          const up = ease(clamp01(twT / 0.35))
          f.mesh.scaling.set(1 + out * 0.6, H() * (0.25 + 1.75 * up), 1 + out * 0.6)
          f.mesh.rotation.y += dt * (i ? -9 : 7)
          f.m.set(t, clamp01(twT / 0.25), 0.55 * (1 - out), out)
          if (out >= 1) f.mesh.setEnabled(false)
        })
        // um corte de vento risca o alvo a cada volta (alturas subindo, tombos diferentes)
        while (cutN < 3 && twT >= 0.18 + cutN * (TW / TURNS)) {
          const cy = H() * (0.45 + cutN * 0.25)
          cuts.fire(hit.x, cy, hit.z, yaw + 1.2 + cutN * 1.9, 2.6, 0, cutN % 2 ? 0.5 : -0.5)
          sparks.fire(tmp.set(hit.x, cy, hit.z), 26)
          fall.fire(tmp.set(hit.x, cy + 0.3, hit.z), 6)
          ctx.shake(0.14)
          cutN++
        }
        if (!burst && twT > TW) {
          burst = true
          fall.fire(tmp.set(hit.x, H() * 1.9, hit.z), 26)
          sparks.fire(tmp.set(hit.x, H() * 1.8, hit.z), 30)
          gusts.fire(hit.x, hit.z, 3.4)
        }
        puff -= dt
        if (puff <= 0 && twT < TW) {
          puff = 0.05
          const a = Math.random() * Math.PI * 2
          fall.fire(tmp.set(hit.x + Math.sin(a) * 1.1, H() * (0.3 + Math.random() * 1.4), hit.z + Math.cos(a) * 1.1), 1)
        }
        const fu = clamp01(twT / 0.3)
        const fOut = clamp01((twT - TW - 0.2) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.0 * ease(fu)))
        floor.mesh.rotation.y += dt * 2.2
        floor.m.set(t, fu, 0.55 * (1 - fOut), fOut)
        if (fOut >= 1) floor.mesh.setEnabled(false)
        if (fOut >= 1 && out >= 1 && !tornado.any()) twT = -1
        else alive = true
      }
      // as penas do tornado: hélice que sobe e fecha um pouco; no alto (saída) se abrem para fora
      tornado.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.1, (q) => sparks.one(tmp.set(q.node.position.x, q.node.position.y + q.size * 0.5, q.node.position.z), 6, i))
        const tt = Math.max(0, p.t)
        const u = clamp01(tt / TW)
        const ang = p.roll + yaw + tt * ((TURNS * Math.PI * 2) / TW)
        const r = 1.35 - 0.4 * ease(u) + 2.2 * ease(p.out) + 0.08 * Math.sin(tt * 9 + i)
        const y = 0.1 + H() * 1.7 * ease(u) + p.out * 0.8
        p.node.position.set(hit.x + Math.sin(ang) * r, y, hit.z + Math.cos(ang) * r)
        // de pé, o plano na tangente (corta para a frente), o topo um pouco para dentro do funil
        p.node.rotation.set(0.3, ang + Math.PI / 2, -0.35)
        p.inner.rotation.set(0, 0, 0)
        if (!live) tornado.hide(p)
        else alive = true
      })
      if (cuts.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      tornado.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = twT = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      for (const f of funnels) f.mesh.setEnabled(false)
      flyer.stop()
      tornado.stop()
      cuts.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      tornado.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Voo Rasante ───────────────────────────
// Ele arranca e o VENTO fica atrás dele: uma fita rente ao chão e outra de pé na altura do peito, do ponto de partida
// até onde ele está. A cada passo uma PENA de bronze fica parada no ar atrás dele (lados alternados), como pegada, e
// cai devagar balançando. Na chegada cinco cortes de vento em crescente riscam o adversário no ritmo do dano em
// parcelas.

const NV = 12
const NC = 5

function aerynDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const steps = new Solids(k, URL.feather, NV, "av-aer-dstep", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const trails = [WIND, AMBER].map((ramp, i) => k.part(taperStrip(scene, `av-aer-dtrail-${i}`, 0.03, i ? 0.55 : 1.2), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: i ? 0.85 : 0.9 }, null))
  const crescents = Array.from({ length: NC }, (_, i) => {
    const p = k.part(taperArc(scene, `av-aer-dcres-${i}`, 0.85, 2.6, 0.02, 0.32), "ribbon", i % 2 ? BRONZE : AMBER, { tex: k.tex("fx_rays", true), scroll: [-3, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null)
    p.mesh.setEnabled(false)
    return { p, t: -1 }
  })
  const gusts = new Gusts(k, "av-aer-dgust", RIM, MIST, 8)
  const sparks = new Sparks(k, "sparks", 80)
  const fog = smoke(k, "fog", 26, 1, MIST)
  const fall = plumes(k, "plumes", 50)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const tmp = new Vector3()
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let dropped = 0
  let side = 1
  let puff = 0
  let volley = -1
  let volleyN = 0

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, i ? H() * 0.55 : 0.04, start.z)
      // a de cima fica DE PÉ (se vê de trás, da câmera do jogo, como um risco de vento)
      p.mesh.rotation.set(0, yaw, i ? Math.PI / 2 : 0)
      p.mesh.scaling.set(1, 1, len)
    })
    // uma pena a cada 0,55 m percorrido, um pouco atrás dele (a pegada no ar)
    while (len > 0.4 + dropped * 0.55) {
      const d = Math.max(0, 0.4 + dropped * 0.55 - 0.3)
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      plant(start.x + fx * d + fz * side * 0.42, start.z + fz * d - fx * side * 0.42, side)
      side = -side
    }
  }

  const plant = (x: number, z: number, s: number) => {
    const p = steps.take()
    p.base.set(x, H() * (1.0 + (dropped % 3) * 0.14), z)
    p.size = H() * 0.58
    p.hold = 1.5
    p.t = 0
    p.roll = s
    p.yaw = yaw + s * 0.5
    p.node.scaling.setAll(0.001)
    sparks.one(tmp.set(x, p.base.y + p.size * 0.5, z), 4, dropped)
    dropped++
  }

  return {
    ready: steps.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        dropped = 0
        side = 1
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        for (const p of trails) p.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.2)
        sparks.fire(tmp.set(a.at.x, 0.6, a.at.z), 15)
        fog.fire(tmp.set(a.at.x, 0.2, a.at.z), 4)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.0)
        fog.fire(tmp.set(at.x, 0.3, at.z), 8)
        fall.fire(tmp.set(at.x, 1.8, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        sparks.fire(tmp.set(at.x, 0.9, at.z), 18)
        if (m === "impact") ctx.shake(0.18)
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
        for (const p of trails) p.m.set(t, t, 0.8, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          sparks.fire(tmp.set(at.x, 0.4, at.z), 3)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        for (const p of trails) p.m.set(t, 1, 0.8 * (1 - u * 0.5), u, 1.05, 0)
        if (u >= 1 && !steps.any() && volley < 0) {
          for (const p of trails) p.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // os cortes em crescente no adversário: no ritmo do drip (espera 0,75 s, um a cada 0,12 s)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NC && volley >= 0.72 + volleyN * 0.12) {
          const c = crescents[volleyN]
          const n = volleyN++
          c.t = 0
          c.p.mesh.setEnabled(true)
          c.p.mesh.position.set(foe.x, H() * (0.55 + (n % 3) * 0.15), foe.z)
          // de pé, cada um num tombo e numa direção (risca em X, em diagonal, de cima para baixo...)
          c.p.mesh.rotation.set(Math.PI / 2, yaw + Math.PI + (n % 2 ? 0.5 : -0.5), [0.6, -0.9, 1.6, -0.3, 2.4][n])
          c.p.mesh.scaling.setAll(H() * (0.7 + (n % 2) * 0.15))
          sparks.one(tmp.set(foe.x, H() * 0.7, foe.z), 16, n)
          fall.fire(tmp.set(foe.x, H() * 1.0, foe.z), 4)
          gusts.fire(foe.x, foe.z, 1.8)
          ctx.shake(0.1)
        }
        let any = volleyN < NC
        for (const c of crescents) {
          if (c.t < 0) continue
          c.t += dt
          const head = clamp01(c.t / 0.1)
          const out = clamp01((c.t - 0.14) / 0.3)
          c.p.m.set(t, head, 0.95 * (1 - out), out, head * 1.05, 1.6)
          if (out >= 1) {
            c.p.mesh.setEnabled(false)
            c.t = -1
          } else any = true
        }
        if (!any) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      // as penas-pegada: aparecem paradas no ar e caem devagar, balançando de um lado para o outro como folha
      steps.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.12)
        const sway = Math.sin(p.t * 3.2 + p.seed * 6)
        const y = Math.max(0.05, p.base.y - p.t * 0.42)
        p.node.position.set(p.base.x + Math.cos(p.yaw) * sway * 0.18, y, p.base.z - Math.sin(p.yaw) * sway * 0.18)
        p.node.rotation.set(0.25 * Math.cos(p.t * 3.2 + p.seed * 6), p.yaw + p.t * 0.6 * p.roll, sway * 0.55)
        if (!live) steps.hide(p)
        else alive = true
        if (p.out === 0 && Math.random() < dt * 1.2) fall.fire(tmp.set(p.base.x, y + p.size * 0.5, p.base.z), 1)
        void i
      })
      steps.tick(t, 0.9 + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      for (const c of crescents) {
        c.t = -1
        c.p.mesh.setEnabled(false)
      }
      gusts.stop()
      steps.stop()
      k.stop()
    },
    dispose() {
      steps.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Asas Fechadas ───────────────────────────
// As ASAS saem das COSTAS dele: quatro pares de asas de bronze brotam juntos atrás dele, batem uma vez, e se abrem em
// leque dando a volta por fora — dois pares vão para a frente e dois ficam atrás dos lados — e se FECHAM por cima dele
// (o topo se curva para dentro): um casulo de penas de metal. Selo de engrenagem no chão, plumas caindo. Golpe recebido:
// os veios acendem e o casulo treme. No fim as asas se abrem de uma vez (um bater) e somem em plumas.

const NS = 4
/** onde cada par fica no casulo (radianos a partir da frente dele) */
const WRAP = [0.8, -0.8, 2.25, -2.25]

function aerynShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-shield")
  const H = () => heightOf(ctx)
  const wings = new Solids(k, URL.wing, NS, "av-aer-hwing", { rim: RIM, rimGain: 0.85, grain: "zp_spark", vein: [1.0, 1.9] })
  const floor = sigilFloor(k, "hfloor", 512, AMBER, "gear")
  const fog = smoke(k, "fog", 20, 1, MIST)
  const sparks = new Sparks(k, "sparks", 50)
  const fall = plumes(k, "plumes", 70)
  const gusts = new Gusts(k, "av-aer-hgust", RIM, MIST, 3)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let moteT = 0
  let wrapped = false
  let opened = false

  return {
    ready: wings.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        wrapped = false
        opened = false
        wings.items.forEach((p, i) => {
          wings.use(p)
          p.roll = WRAP[i] >= 0 ? 1 : -1
          p.size = H() * (i < 2 ? 1.1 : 1.2)
          p.hold = -1
          p.t = -i * 0.03
          p.node.scaling.setAll(0.001)
        })
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(at.x, 0.05, at.z)
        sparks.fire(tmp.set(at.x - Math.sin(facing) * 0.3, H() * 0.7, at.z - Math.cos(facing) * 0.3), 22)
        fall.fire(tmp.set(at.x - Math.sin(facing) * 0.3, H() * 0.9, at.z - Math.cos(facing) * 0.3), 10)
      } else if (m === "hit") {
        flash = 1
        sparks.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        wings.items.forEach((p, i) => (p.hold = p.t - 0.25 + 0.5 + i * 0.04))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      floor.mesh.position.set(at.x, 0.05, at.z)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      wings.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.25, (q) => fall.fire(tmp.set(q.node.position.x, H() * 0.9, q.node.position.z), 8))
        const tt = Math.max(0, p.t)
        // 1) brotam nas costas (0–0,3 s); 2) dão a volta por fora até o lugar no casulo (0,3–0,8 s); 3) fecham por cima
        const go = ease(clamp01((tt - 0.3) / 0.5))
        const ang = facing + Math.PI + (WRAP[i] - Math.PI * Math.sign(WRAP[i])) * go
        const r = 0.22 + 0.68 * go
        const open = endT < 0 ? 0 : ease(clamp01(endT / 0.3))
        // o bater ao brotar (abre e volta), o fechar por cima e o abrir de uma vez no fim
        const flap = 0.5 * Math.sin(Math.PI * clamp01(tt / 0.3))
        const close = -0.5 * ease(clamp01((tt - 0.65) / 0.35))
        const lean = flap + close * (1 - open) + 0.45 * open
        const shiver = Math.sin(t * 31 + p.seed * 7) * 0.05 * flash
        p.node.position.set(at.x + Math.sin(ang) * (r + open * 0.5), 0.04 + H() * 0.12 * (1 - go), at.z + Math.cos(ang) * (r + open * 0.5))
        // o nó olha para FORA (a frente das asas, FACE π, fica para ele); respira devagar
        p.node.rotation.set(lean + Math.sin(t * 2.4 + p.seed * 5) * 0.03 + shiver, ang, shiver * 0.6)
        p.inner.rotation.set(0, FACE.wing, 0)
        if (!live) wings.hide(p)
        else alive = true
      })
      if (!wrapped && upT > 0.85) {
        wrapped = true
        sparks.fire(tmp.set(at.x, H() * 1.0, at.z), 24)
        gusts.fire(at.x, at.z, 3.6)
        fog.fire(tmp.set(at.x, 0.2, at.z), 5)
        ctx.shake(0.1)
      }
      if (endT >= 0 && !opened) {
        opened = true
        fall.fire(tmp.set(at.x, H() * 1.3, at.z), 28)
        gusts.fire(at.x, at.z, 4.4)
      }
      if (moteT <= 0 && endT < 0.6) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        fall.fire(tmp.set(at.x + Math.sin(a) * 0.9, H() * 1.35, at.z + Math.cos(a) * 0.9), 1)
        if (Math.random() < 0.3) sparks.one(tmp.set(at.x + Math.sin(a) * 0.9, 0.3, at.z + Math.cos(a) * 0.9), 1, Math.floor(Math.random() * 2))
      }
      wings.tick(t, 0.8 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.5) / 0.6)
      floor.mesh.scaling.setAll(H() * 1.7 * (0.3 + 0.7 * ease(clamp01(upT / 0.5))))
      floor.m.set(t, clamp01(upT / 0.5), (0.5 + flash * 0.2) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.6
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      floor.mesh.setEnabled(false)
      wings.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wings.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Asa de Bronze ───────────────────────────
// Ergue a mão (RCast) e uma TURBINA grande se arma DE PÉ na frente do peito: a engrenagem de dentes-lâmina girando cada
// vez mais rápido com o selo de engrenagem atrás, soprando um jato de vento até o alvo (câmera de frente para ele). O
// vento chama o FALCÃO-deus: ele chega de longe, por trás do alvo, entra rasante na roda e dá DUAS voltas em volta do
// alvo (a câmera acompanha girando); cada passada risca o alvo com um corte de vento; o rastro do voo fica como um anel
// de vento. No fim da segunda volta ele sobe, mergulha ATRAVESSANDO o alvo (o golpe grande) e vai embora subindo do
// outro lado — não pousa. Faíscas explodem no alvo no ritmo do dano em parcelas; tela um pouco escura.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 152, dist: 3.0, high: 0.95, look: 0.7, lead: 0.3, fov: 0.92 },
  { t: 0.62, yaw: 144, dist: 3.5, high: 1.0, look: 0.75, lead: 0.5, fov: 0.95 },
  { t: 0.92, yaw: 110, dist: 7.6, high: 2.0, look: 0.7, lead: 6.0, fov: 1.06 },
  { t: 1.85, yaw: -30, dist: 7.6, high: 2.2, look: 0.8, lead: 6.0, fov: 1.08 },
  { t: 2.25, yaw: -50, dist: 8.2, high: 1.1, look: 1.5, lead: 6.0, fov: 1.1 },
  { t: 3.0, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

const BOOM = 0.85
/** o falcão aparece longe; entra na roda; cada volta (s); a roda (m); fim do mergulho (atravessa o alvo); some */
const ARRIVE = 0.55
const CIRCLE = 0.95
const LAP = 0.43
const R = 2.5
const CROSS = 2.0
const AWAY = 2.75

function aerynUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const falcons = new Solids(k, URL.falcon, 1, "av-aer-falcon", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  const turbines = new Solids(k, URL.gear, 1, "av-aer-turb", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.6, 2.8] })
  const tTex = sigilTex(scene, "av-aer-tsig", tier === "low" ? 256 : 512, "gear")
  k.texs.push(tTex)
  const disc = k.part(quadMesh(scene, "av-aer-tdisc", 1, true), "radial", AMBER, { tex: tTex, noise: 0.15, gain: 1.1, ring: 0.06 }, null)
  // o jato de vento da turbina até o alvo (deitado e de pé)
  const jets = [0, 1].map((i) => k.part(taperStrip(scene, `av-aer-ujet-${i}`, 0.5, 0.12), "ribbon", i ? WIND : AMBER, { tex: k.tex("fx_rays", true), scroll: [-5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  // o anel de vento que fica atrás do falcão na roda (a cabeça grossa segue o falcão)
  const wakes = [0, 1].map((i) => k.part(taperArc(scene, `av-aer-uwake-${i}`, R, 4.4, 0.02, 0.5 - i * 0.15), "ribbon", i ? WIND : AMBER, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null))
  const cuts = new Cuts(k, "av-aer-ucut", 5, 0.34)
  const fog = smoke(k, "fog", 30, 1.3, MIST)
  const sparks = new Sparks(k, "sparks", 120, 1.4)
  const fall = plumes(k, "plumes", 90)
  const gusts = new Gusts(k, "av-aer-ugust", RIM, MIST, 4)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  const pos = new Vector3()
  const nxt = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let clk = -1
  let clkRt = 0
  let boom = false
  let falconOn = false
  let crossed = false
  let cutN = 0
  let dimK = 1
  let spark = 0
  let puff = 0
  let burstN = 0

  const fwdX = () => Math.sin(facing)
  const fwdZ = () => Math.cos(facing)
  /** ângulo (em volta do alvo) onde o falcão entra na roda: o lado direito do alvo */
  const a0 = () => facing + Math.PI / 2

  /** Bézier cúbica num eixo */
  const bez = (p0: number, p1: number, p2: number, p3: number, u: number) => {
    const v = 1 - u
    return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3
  }

  /** onde o MEIO do falcão está na fase `ph` da regra */
  const pathAt = (ph: number, out: Vector3) => {
    const a = a0()
    const cx = at.x + Math.sin(a) * R
    const cz = at.z + Math.cos(a) * R
    const cy = 1.25
    // tangente da roda em a0 (o ângulo cresce: horário visto de cima)
    const tx = Math.cos(a)
    const tz = -Math.sin(a)
    if (ph < CIRCLE) {
      // chega de longe pela tangente (de trás do alvo), descendo
      const u = outCubic(clamp01((ph - ARRIVE) / (CIRCLE - ARRIVE)))
      return out.set(
        bez(cx - tx * 16, cx - tx * 9, cx - tx * 3.5, cx, u),
        bez(7, 5, 2.2, cy, u),
        bez(cz - tz * 16, cz - tz * 9, cz - tz * 3.5, cz, u),
      )
    }
    const laps = (CROSS - 0.2 - CIRCLE) / LAP
    const lu = (ph - CIRCLE) / LAP
    if (lu < laps) {
      const ang = a + lu * Math.PI * 2
      return out.set(at.x + Math.sin(ang) * R, cy + 0.22 * Math.sin(lu * Math.PI * 4), at.z + Math.cos(ang) * R)
    }
    const d0 = CIRCLE + laps * LAP
    const ex = Math.sin(a + laps * Math.PI * 2)
    const ez = Math.cos(a + laps * Math.PI * 2)
    const sx = at.x + ex * R
    const sz = at.z + ez * R
    const top = H() * 0.55
    if (ph < CROSS) {
      // sobe pela tangente e despenca por cima do alvo, vindo do lado de quem lançou
      const u = clamp01((ph - d0) / (CROSS - d0))
      const e = u * u
      return out.set(
        bez(sx, sx + ez * 2.2, at.x - fwdX() * 1.4, at.x, e),
        bez(cy, cy + 3.6, 3.8, top, e),
        bez(sz, sz - ex * 2.2, at.z - fwdZ() * 1.4, at.z, e),
      )
    }
    // atravessou: segue para longe dele (para trás do alvo) e sobe cada vez mais
    const s = ph - CROSS
    return out.set(at.x + fwdX() * s * 13, top + s * s * 9 + s * 1.5, at.z + fwdZ() * s * 13)
  }

  const fire = () => {
    boom = true
    burstN = 0
    sparks.fire(tmp.set(at.x, 0.8, at.z), 30)
    fog.fire(tmp.set(at.x, 0.3, at.z), 6)
    gusts.fire(at.x, at.z, 5)
    ctx.shake(0.25)
  }

  const chest = (out: Vector3) => out.set(hero.x + fwdX() * 0.62, H() * 0.6, hero.z + fwdZ() * 0.62)

  return {
    ready: Promise.all([falcons.ready, turbines.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        facing = Math.atan2(at.x - hero.x, at.z - hero.z) || facing
        rt = 0
        clk = -1
        boom = false
        falconOn = false
        crossed = false
        cutN = 0
        const tb = turbines.take()
        tb.size = H() * 0.78
        tb.hold = 0.95
        tb.node.scaling.setAll(0.001)
        disc.mesh.setEnabled(true)
        for (const j of jets) j.mesh.setEnabled(false)
        for (const w of wakes) w.mesh.setEnabled(false)
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt < 0) return
      clk = tr
      clkRt = rt
      if (!boom && tr >= BOOM) fire()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      // fase pelo relógio da regra quando ele chega; momentos por flag (um tranco de quadro não pula nenhum)
      const ph = clk >= 0 ? clk + (rt - clkRt) : rt
      const want = rt < 0.2 ? 1 : rt < 3.2 ? 0.74 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 5 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.0
      chest(tmp)
      const cx = tmp.x
      const cy = tmp.y
      const cz = tmp.z
      // a turbina: de pé na frente do peito, o disco de frente para o alvo, girando cada vez mais rápido
      for (const p of turbines.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.35, (q) => fall.fire(tmp.set(cx, cy, cz), 10))
        p.node.position.set(cx, cy - p.node.scaling.y * 0.5, cz)
        p.node.rotation.set(0, facing, 0)
        p.inner.rotation.set(rt * (8 + rt * 22), FACE.gear, 0)
        spark -= dt
        if (spark <= 0 && p.out === 0) {
          spark = 0.035
          const a = Math.random() * Math.PI * 2
          const r = p.size * 0.48
          sparks.one(pos.set(cx + Math.cos(facing) * Math.cos(a) * r, cy + Math.sin(a) * r, cz - Math.sin(facing) * Math.cos(a) * r), 2, Math.floor(t * 9))
        }
        if (!live) turbines.hide(p)
        else alive = true
      }
      if (disc.mesh.isEnabled()) {
        const du = clamp01(rt / 0.4)
        const dOut = clamp01((rt - 1.0) / 0.35)
        disc.mesh.position.set(cx + fwdX() * 0.12, cy, cz + fwdZ() * 0.12)
        disc.mesh.rotation.set(0, facing, -rt * (5 + rt * 10))
        disc.mesh.scaling.setAll(H() * 1.15 * (0.3 + 0.7 * backOut(du)) * (1 + dOut * 0.4))
        disc.m.set(t, du, 0.95 * (1 - dOut), dOut * 0.8)
        if (dOut >= 1) disc.mesh.setEnabled(false)
      }
      // o jato de vento: da turbina até o alvo, de 0,45 a 1,2 s
      if (rt > 0.45 && rt < 1.6) {
        const len = Math.max(0.5, Math.hypot(at.x - cx, at.z - cz))
        const ju = clamp01((rt - 0.45) / 0.25)
        const jOut = clamp01((rt - 1.05) / 0.4)
        jets.forEach((j, i) => {
          if (!j.mesh.isEnabled()) j.mesh.setEnabled(true)
          j.mesh.position.set(cx, cy, cz)
          j.mesh.rotation.set(Math.atan2(cy - H() * 0.6, len), facing, i ? Math.PI / 2 : 0)
          j.mesh.scaling.set(H() * 0.9, 1, len)
          j.m.set(t, ju, 0.7 * (1 - jOut), jOut, ju * 1.05, 0)
          if (jOut >= 1) j.mesh.setEnabled(false)
        })
        puff -= dt
        if (puff <= 0 && jOut < 1) {
          puff = 0.05
          const u = Math.random()
          fall.fire(pos.set(cx + (at.x - cx) * u, cy, cz + (at.z - cz) * u), 1)
        }
      } else for (const j of jets) j.mesh.setEnabled(false)
      // o falcão
      if (!falconOn && ph >= ARRIVE) {
        falconOn = true
        const g = falcons.take()
        g.size = H() * 1.55
        g.hold = AWAY - ARRIVE - 0.12
        g.node.scaling.setAll(0.001)
      }
      for (const p of falcons.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.12)
        pathAt(ph, pos)
        pathAt(ph + 0.012, nxt)
        const vx = nxt.x - pos.x
        const vy = nxt.y - pos.y
        const vz = nxt.z - pos.z
        const hor = Math.max(1e-4, Math.hypot(vx, vz))
        const inLaps = ph >= CIRCLE && ph < CROSS - 0.2
        p.node.position.set(pos.x, pos.y - p.node.scaling.y * 0.5, pos.z)
        // o bico na direção do voo; mergulho inclina; na roda tomba de lado para dentro
        p.node.rotation.set(Math.atan2(-vy, hor) * 0.85, Math.atan2(vx, vz), inLaps ? 0.6 : 0)
        p.inner.rotation.set(0, FACE.falcon, 0)
        puff -= dt
        if (puff <= 0 && p.out === 0) {
          puff = 0.03
          fall.fire(tmp.set(pos.x, pos.y + 0.2, pos.z), 1)
          if (inLaps) sparks.one(tmp.set(pos.x, pos.y, pos.z), 1, Math.floor(t * 7))
        }
        if (!live) falcons.hide(p)
        else alive = true
      }
      // o anel de vento da roda: a ponta grossa segue o falcão
      if (ph >= CIRCLE && ph < CROSS + 0.6) {
        const lu = Math.min((ph - CIRCLE) / LAP, (CROSS - 0.2 - CIRCLE) / LAP)
        const ang = a0() + lu * Math.PI * 2
        const wu = clamp01((ph - CIRCLE) / 0.3)
        const wOut = clamp01((ph - CROSS + 0.1) / 0.5)
        wakes.forEach((w, i) => {
          if (!w.mesh.isEnabled()) w.mesh.setEnabled(true)
          w.mesh.position.set(at.x, 1.0 + i * 0.35, at.z)
          w.mesh.rotation.set(0, ang - 2.2, 0)
          w.m.set(t, wu, 0.75 * (1 - wOut), wOut, wu * 1.05, 1.6)
          if (wOut >= 1) w.mesh.setEnabled(false)
        })
        alive = true
      } else for (const w of wakes) w.mesh.setEnabled(false)
      // cada passada corta: a cada meia volta um corte de vento risca o alvo na direção do voo
      while (cutN < 4 && ph >= CIRCLE + LAP * (0.5 + cutN * 0.5)) {
        const ang = a0() + (0.5 + cutN * 0.5) * Math.PI * 2
        const cy2 = H() * (0.5 + (cutN % 2) * 0.3)
        cuts.fire(at.x, cy2, at.z, ang + Math.PI / 2, 2.8, 0, cutN % 2 ? 0.45 : -0.45)
        sparks.fire(tmp.set(at.x, cy2, at.z), 24)
        fall.fire(tmp.set(at.x, cy2 + 0.3, at.z), 5)
        ctx.shake(0.12)
        cutN++
      }
      // o mergulho atravessa o alvo: o golpe grande
      if (!crossed && ph >= CROSS) {
        crossed = true
        cuts.fire(at.x, H() * 0.6, at.z, facing, 4.2, -0.6, 0)
        sparks.fire(tmp.set(at.x, H() * 0.6, at.z), 70)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        fall.fire(tmp.set(at.x, H() * 1.0, at.z), 30)
        gusts.fire(at.x, at.z, 7)
        ctx.shake(0.42)
        ctx.hitStop(0.08)
      }
      // faíscas explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = ph - BOOM
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const a = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(a) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(a) * r)
          sparks.one(tmp, 12, burstN)
          sparks.one(tmp, 5, burstN + 1)
          burstN++
        }
      }
      if (cuts.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      falcons.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      turbines.tick(t, 1.2 + 0.4 * Math.sin(t * 9))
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
      disc.mesh.setEnabled(false)
      for (const j of jets) j.mesh.setEnabled(false)
      for (const w of wakes) w.mesh.setEnabled(false)
      falcons.stop()
      turbines.stop()
      cuts.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      falcons.dispose()
      turbines.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Aeryn: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function aerynKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: aerynSlash }
  if (s.dash) s.dash = { ...s.dash, fx: aerynDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: aerynShield }
  if (s.ult) s.ult = { ...s.ult, fx: aerynUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_rays", "zp_spark", "fx_ripple"])] }
}

/** O deus Aeryn (registry.ts tira o "_jovem"): jovem e adulto. */
export const AERYN_SHOW_BODIES = ["aeryn"]
