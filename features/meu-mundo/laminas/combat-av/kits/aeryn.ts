// features/meu-mundo/laminas/combat-av/kits/aeryn.ts — Show na luta do deus AERYN (jovem e adulto).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → Maru → Iris → Noctis → Aeryn →
// Varkos (a Zephyra tem ficha à mão e fica para o fim). Identidade (signatures.ts aeryn: família engrenagem, penas
// nas costas, golpe em chuva, sobem lâminas, selo de engrenagem; nomes "Asa de Bronze", "Pena Cortante", "Voo
// Rasante", "Asas Fechadas"): peças próprias do Tripo (nº 118–122) de bronze de corda com veios âmbar — a pena-lâmina,
// o par de asas mecânicas, a engrenagem de dentes-lâmina, o falcão-deus e a chave de corda. Movimento próprio: a peça
// chega VOANDO em MERGULHO RASANTE — desce do céu por trás, inclinada e de lado como uma ave, nivela rente ao chão e
// FREIA (o topo bate para trás e volta, como asa pousando) — com um rastro de vento fino → grosso que a segue (o Noctis
// se levanta da sombra; a Iris se materializa no ar; a Maru sobe da água; o Kragor sobe da fenda; o Aurion cai reto do
// céu e crava; o Morkhan rompe do chão). Âmbar contido: bronze e âmbar, nada soma em branco. Motor em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh } from "../geo"
import { Burst } from "../parts"
import type { SigilId } from "../special/sigils"
import { Gusts, SHOW_TRIPO, Solids, backOut, clamp01, ease, grow, sigilTex, smoke, taperArc, taperStrip, type Piece, type Tone } from "./show-motor"

const URL = {
  feather: `${SHOW_TRIPO}aeryn-pena-ab7bfd.glb`,
  wing: `${SHOW_TRIPO}aeryn-asa-d4cfcf.glb`,
  gear: `${SHOW_TRIPO}aeryn-engrenagem-d1928b.glb`,
  falcon: `${SHOW_TRIPO}aeryn-falcao-3f730a.glb`,
  key: `${SHOW_TRIPO}aeryn-chave-8abc0d.glb`,
}

// aeryn.pal: #1a0e04 #9a5a1c #ffb24d #ffe0a0 #fff8e8 — o topo de cada rampa fica no âmbar, abaixo do branco
const AMBER: Ramp = ["#140a02", "#9a5a1c", "#e8983a"]
const BRONZE: Ramp = ["#120a04", "#6e4a26", "#c99a5e"]
const RIM: Ramp = ["#160c02", "#b8641a", "#f0a040"]
/** o rastro de vento do mergulho: quase transparente, só o miolo âmbar acende */
const WIND: Ramp = ["#080402", "#4a2a0c", "#c8803a"]
const MIST: Tone = { grain: "zp_spark", hi: "#f0a040", lo: "#1a0e04", smokeHi: "#2a1c10", smokeLo: "#0a0603" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: a pena é um crescente no plano Y-Z (com FACE 0 o plano contém o yaw: ela corta para a
 * frente no próprio plano); a engrenagem é um disco Y-Z com a gema em +X (+π/2 = gema para o yaw; com 0 ela rola
 * como roda na direção do yaw, girando no `inner.x`); o falcão tem o bico em +X (+π/2); a chave é uma chapa Y-Z com a
 * gema em +X (+π/2), cabo para cima; o par de asas tem a frente em +Z — no Escudo fica π de propósito (a câmera do
 * escudo fica ATRÁS dele e vê a frente das asas).
 */
const FACE = { gear: Math.PI / 2, falcon: Math.PI / 2, key: Math.PI / 2, wing: Math.PI }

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
/** Pulso que vai e volta: 0 → amt → 0 entre `at` e `at + dur`. */
const pulse = (t: number, at: number, dur: number, amt: number) => amt * Math.sin(Math.PI * clamp01((t - at) / dur))
const outCubic = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u)

/** De onde a peça vem no mergulho: por trás dela (oposto ao yaw), meio de lado (`roll` = lado), alto. */
function diveFrom(p: Piece, out: Vector3) {
  const a = p.yaw + Math.PI + (p.roll >= 0 ? 0.75 : -0.75)
  const d = 2.8 + p.size * 0.8
  return out.set(p.base.x + Math.sin(a) * d, 1.4 + p.size * 0.75, p.base.z + Math.cos(a) * d)
}

/**
 * O mergulho rasante (o movimento do Aeryn): a peça desce do céu por trás e de lado, inclinada para a frente e
 * tombada de lado como uma ave, nivela rente ao chão e FREIA no lugar — o topo bate para trás e volta, amortecendo
 * (asa pousando). `dur` = tempo do mergulho; `lean` = inclinação final do topo para o yaw; `face` = giro do arquivo no
 * inner (eixo vertical); `flip` = giro do arquivo no inner.x; `y` = altura final da base. Devolve true no quadro em que
 * pousa.
 */
const _from = new Vector3()
function swoop(p: Piece, dt: number, dur: number, face: number, lean = 0, flip = 0, y = 0) {
  const was = p.t - dt
  const u = clamp01(p.t / dur)
  const e = outCubic(u)
  diveFrom(p, _from)
  // na horizontal chega desacelerando; na vertical despenca antes (rasante: nivela rente ao chão no fim)
  const k = 1 - e
  const fy = 1 - ease(clamp01(u * 1.35))
  p.node.position.set(p.base.x + (_from.x - p.base.x) * k, y + (_from.y - y) * fy, p.base.z + (_from.z - p.base.z) * k)
  const side = p.roll >= 0 ? 1 : -1
  // depois de pousar: o freio (o topo bate para trás e volta, amortecendo) + um balanço leve
  const after = Math.max(0, p.t - dur)
  const brake = u >= 1 ? -0.32 * Math.sin(after * 11) * Math.exp(-after * 5.5) : 0
  const bob = Math.sin(p.t * 2.2 + p.seed * 6) * 0.025 * p.size * clamp01(after / 0.3)
  if (u >= 1) p.node.position.y = y + bob
  p.node.rotation.set(lean + 0.75 * k + brake, p.yaw, side * 0.85 * k)
  p.inner.rotation.set(flip, face, 0)
  return was < dur && p.t >= dur
}

/**
 * Rastro de vento do mergulho: duas fitas cruzadas (se veem de qualquer lado), finas onde a peça começou e grossas
 * onde pousa, que se desenham atrás dela e se apagam. `fire(peça, dur)`; `step` devolve true enquanto alguma está acesa.
 */
class Dives {
  private readonly sets: { s: ReturnType<Kit["part"]>[]; t: number; dur: number }[]
  private i = 0
  private readonly tmp = new Vector3()
  constructor(k: Kit, tag: string, n: number) {
    this.sets = Array.from({ length: n }, (_, j) => ({
      s: [0, 1].map((c) => {
        const p = k.part(taperStrip(k.ctx.scene, `${tag}-dive-${j}-${c}`, 0.015, 0.5), "ribbon", c ? WIND : BRONZE, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [2, 1], noise: 0.5, taper: 0.06, gain: 0.7 }, null)
        p.mesh.setEnabled(false)
        return p
      }),
      t: -1,
      dur: 0.5,
    }))
  }
  fire(p: Piece, dur: number, y = 0) {
    const set = this.sets[this.i++ % this.sets.length]
    const a = diveFrom(p, this.tmp)
    const dx = p.base.x - a.x
    const dz = p.base.z - a.z
    const hor = Math.max(0.05, Math.hypot(dx, dz))
    const drop = a.y - (y + p.size * 0.4)
    const len = Math.hypot(hor, drop)
    const yaw = Math.atan2(dx, dz)
    const pitch = Math.atan2(drop, hor)
    set.s.forEach((m, c) => {
      m.mesh.position.copyFrom(a)
      m.mesh.rotation.set(pitch, yaw, c ? Math.PI / 2 : 0)
      m.mesh.scaling.set(p.size * 0.7, 1, len)
      m.mesh.setEnabled(true)
    })
    set.t = 0
    set.dur = dur
  }
  step(t: number, dt: number) {
    let alive = false
    for (const set of this.sets) {
      if (set.t < 0) continue
      set.t += dt
      const head = clamp01(set.t / set.dur)
      const out = clamp01((set.t - set.dur - 0.25) / 0.6)
      for (const m of set.s) m.m.set(t, head, 0.75 * (1 - out), out, head * 1.05, 1.6)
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
// Da mão saem dois arcos (âmbar e bronze) finos→grossos e a ENGRENAGEM de dentes-lâmina voa na linha do golpe
// ROLANDO como roda, com rastro. No alvo: duas PENAS-LÂMINA grandes descem em mergulho rasante por trás DOS LADOS dele,
// freiam e a 0,55 s cortam em X no próprio plano; seis penas menores chovem em mergulho em volta dele e cravam
// inclinadas (a chuva da assinatura); selo de penas no chão. Fica ~2 s e se apaga em plumas.

function aerynSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NB = 6
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-aer-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? BRONZE : AMBER, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = [AMBER, BRONZE].map((ramp, i) => k.part(taperStrip(scene, `av-aer-trail-${i}`, 0.015, 0.45), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.gear, 1, "av-aer-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const blades = new Solids(k, URL.feather, 2, "av-aer-sblade", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const rain = new Solids(k, URL.feather, NB, "av-aer-srain", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const floor = sigilFloor(k, "sfloor", 512, AMBER, "feathers")
  const dives = new Dives(k, "av-aer-sdive", 8)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const sparks = new Sparks(k, "sparks", 60)
  const fall = plumes(k, "plumes", 40)
  const gusts = new Gusts(k, "av-aer-sgust", RIM, MIST, 5)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  let fly: Piece | null = null
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let floorT = -1
  let flying = false
  let puff = 0
  let cutDone = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 0.5) * 0.14, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }

  return {
    ready: Promise.all([flyer.ready, blades.ready, rain.ready]),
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
        cutDone = false
        // as duas penas-lâmina: DOS LADOS do alvo, o plano delas aponta para ele (cortam para dentro)
        blades.items.forEach((p, i) => {
          blades.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.2, 0, hit.z + Math.cos(ang) * 2.2)
          p.size = H() * 2.1
          p.hold = 1.9 + i * 0.05
          p.t = -0.04 - i * 0.07
          p.roll = i ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
        })
        // seis penas chovem em mergulho em volta dele (atrás e dos lados), uma a uma
        rain.items.forEach((p, i) => {
          rain.use(p)
          const ang = yaw + [0.3, -0.3, 0.85, -0.85, 1.35, -1.35][i]
          const r = 1.5 + (i % 2) * 0.4
          p.base.set(hit.x + Math.sin(ang) * r, 0, hit.z + Math.cos(ang) * r)
          p.size = H() * (1.05 + (i % 3) * 0.12)
          p.hold = 1.3 + i * 0.05
          p.t = -0.15 - i * 0.09
          p.roll = i % 2 ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        sparks.fire(tmp.set(hit.x, 0.8, hit.z), 30)
        fall.fire(tmp.set(hit.x, 1.6, hit.z), 12)
        fog.fire(tmp.set(hit.x, 0.2, hit.z), 5)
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
      // penas-lâmina: mergulham em 0,45 s e freiam; a 0,55 s cortam em X (o topo desce sobre ele, no plano delas)
      for (const p of blades.items) {
        if (!p.on) continue
        const first = p.t <= 0
        const live = grow(p, dt, 0.08, (q) => sparks.fire(tmp.set(q.node.position.x, H() * 0.8, q.node.position.z), 12))
        if (first && p.t > 0) dives.fire(p, 0.45)
        const lean = pulse(p.t, 0.55, 0.45, 0.8) + ease(clamp01((p.t - 0.55) / 0.2)) * 0.1
        if (swoop(p, dt, 0.45, 0, lean)) {
          sparks.fire(tmp.set(p.base.x, H() * 0.7, p.base.z), 18)
          gusts.fire(p.base.x, p.base.z, 2.2)
          ctx.shake(0.12)
        }
        if (!cutDone && p.t > 0.7) {
          cutDone = true
          sparks.fire(tmp.set(hit.x, H() * 0.8, hit.z), 36)
          fall.fire(tmp.set(hit.x, H() * 1.2, hit.z), 14)
          gusts.fire(hit.x, hit.z, 3.2)
          ctx.shake(0.22)
        }
        if (!live) blades.hide(p)
        else alive = true
      }
      // chuva de penas: cada uma mergulha e crava inclinada para ele
      rain.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.08, (q) => sparks.one(tmp.set(q.base.x, 0.4, q.base.z), 8, i))
        if (first && p.t > 0) dives.fire(p, 0.38)
        if (swoop(p, dt, 0.38, 0, 0.35)) {
          sparks.one(tmp.set(p.base.x, 0.3, p.base.z), 14, i)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 1)
          ctx.shake(0.06)
        }
        if (!live) rain.hide(p)
        else alive = true
      })
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.4 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 0.8
        floor.m.set(t, clamp01(floorT / 0.3), 0.6 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (dives.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      blades.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      rain.tick(t, 0.9 + 0.25 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      flyer.stop()
      blades.stop()
      rain.stop()
      dives.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      blades.dispose()
      rain.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Voo Rasante ───────────────────────────
// Enquanto ele arranca, um rastro de vento corre rente ao chão e CHAVES DE CORDA descem em mergulho rasante pelo
// caminho (lados alternados), cravam e GIRAM como se dessem corda. Na chegada cinco PENAS-LÂMINA descem do céu em volta
// do adversário (atrás e dos lados), param no ar apontando para ele e disparam uma a uma no ritmo do dano em parcelas.

function aerynDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.key, NV, "av-aer-dpath", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const shots = new Solids(k, URL.feather, NV, "av-aer-dshot", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const trails = [WIND, AMBER].map((ramp, i) => k.part(taperStrip(scene, `av-aer-dtrail-${i}`, 0.03, i ? 0.5 : 1.2), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: i ? 0.8 : 0.9 }, null))
  const dives = new Dives(k, "av-aer-ddive", 10)
  const gusts = new Gusts(k, "av-aer-dgust", RIM, MIST, 8)
  const sparks = new Sparks(k, "sparks", 80)
  const fog = smoke(k, "fog", 26, 1, MIST)
  const fall = plumes(k, "plumes", 40)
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
      p.mesh.position.set(start.x, 0.04 + i * 0.004, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
    while (dropped < NV && len > 0.3 + dropped * 0.9) {
      const d = 0.3 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      plant(start.x + fx * d + fz * side * 1.7, start.z + fz * d - fx * side * 1.7, side)
      side = -side
    }
  }

  const plant = (x: number, z: number, s: number) => {
    const p = path.take()
    p.base.set(x, 0, z)
    p.size = H() * 0.95
    p.hold = -1
    p.t = 0
    p.roll = s
    // a chave olha para o caminho (a gema para dentro); mergulha vindo de fora
    p.yaw = yaw + (s > 0 ? -Math.PI / 2 : Math.PI / 2)
    p.node.scaling.setAll(0.001)
    dives.fire(p, 0.32, -p.size * 0.12)
    dropped++
  }

  /** uma pena desce do céu e para no ar em volta dele (atrás e dos lados: na frente tampa a câmera) */
  const shoot = (n: number) => {
    const p = shots.take()
    // yaw aponta dele para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.6, -1.6][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 2.5, H() * (1.3 + (n % 2) * 0.4), foe.z + Math.cos(ang) * 2.5)
    p.size = H() * 0.8
    p.hold = 0.6
    p.t = 0
    p.roll = n
    p.yaw = ang + Math.PI
    p.node.scaling.setAll(0.001)
    sparks.one(tmp.set(p.base.x, p.base.y + 2.5, p.base.z), 6, n)
  }

  return {
    ready: Promise.all([path.ready, shots.ready]),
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
        for (const p of path.items) if (p.on) p.hold = p.t + 0.3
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
          if (Math.random() < 0.4) fall.fire(tmp.set(at.x, 1.0, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        for (const p of trails) p.m.set(t, 1, 0.8 * (1 - u * 0.5), u, 1.05, 0)
        if (u >= 1 && !path.any() && !shots.any()) {
          for (const p of trails) p.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as penas do adversário: espera e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.3 + volleyN * 0.12) shoot(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      if (dives.step(t, dt)) alive = true
      // chaves do caminho: mergulham, cravam (a ponta entra um pouco no chão) e giram dando corda
      path.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.06, (q) => sparks.fire(tmp.set(q.base.x, q.size * 0.6, q.base.z), 10))
        if (swoop(p, dt, 0.32, FACE.key, 0.12, 0, -p.size * 0.12)) {
          sparks.one(tmp.set(p.base.x, p.size * 0.3, p.base.z), 12, i)
          gusts.fire(p.base.x, p.base.z, 1.8)
        }
        // a corda: depois de cravar, a chave gira em trancos de um quarto de volta
        const w = Math.max(0, p.t - 0.4)
        const turns = Math.floor(w / 0.35) + ease(clamp01((w % 0.35) / 0.18))
        p.inner.rotation.y = FACE.key + (w > 0 ? turns * (Math.PI / 2) * (p.roll > 0 ? 1 : -1) : 0)
        if (!live) path.hide(p)
        else alive = true
      })
      // penas: descem do céu (0,22 s), param apontando para ele e disparam em 0,12 s; somem nele em faíscas
      shots.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.1)
        const come = outCubic(clamp01(p.t / 0.22))
        const go = ease(clamp01((p.t - 0.24) / 0.12))
        const hx = p.base.x
        const hy = p.base.y + 2.6 * (1 - come)
        const hz = p.base.z
        const tx = foe.x
        const ty = H() * 0.6
        const tz = foe.z
        const dx = tx - hx
        const dy = ty - hy
        const dz = tz - hz
        const px = hx + dx * go * 0.9
        const py = hy + dy * go * 0.9
        const pz = hz + dz * go * 0.9
        // o nó aponta para ele e a ponta (topo do arquivo) vira para ele: x = π/2 deita a ponta para a frente
        const hor = Math.max(0.05, Math.hypot(dx, dz))
        const pitch = Math.PI / 2 + Math.atan2(-dy, hor)
        p.node.position.set(px - Math.sin(Math.atan2(dx, dz)) * p.size * 0.5, py, pz - Math.cos(Math.atan2(dx, dz)) * p.size * 0.5)
        p.node.rotation.set(pitch * (0.35 + 0.65 * come), Math.atan2(dx, dz), 0)
        p.inner.rotation.set(0, 0, 0)
        if (go >= 1 && p.hold > 0.1) {
          p.hold = 0.05
          p.t = Math.max(p.t, 0.1)
          sparks.one(tmp.set(tx, ty, tz), 16, i)
          fall.fire(tmp.set(tx, ty + 0.4, tz), 4)
          gusts.fire(tx, tz, 2.0)
          ctx.shake(0.1)
        }
        if (!live) shots.hide(p)
        else alive = true
      })
      path.tick(t, 0.85 + 0.25 * Math.sin(t * 7))
      shots.tick(t, 1.0 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      gusts.stop()
      dives.stop()
      path.stop()
      shots.stop()
      k.stop()
    },
    dispose() {
      path.dispose()
      shots.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Asas Fechadas ───────────────────────────
// Quatro PARES DE ASAS de bronze descem em mergulho rasante e pousam na frente e dos lados dele (a câmera do escudo
// fica ATRÁS dele e vê a frente das asas) e se FECHAM por cima dele (o topo se inclina para dentro), selo de engrenagem
// no chão, arco âmbar atrás, três engrenagens orbitam rolando, plumas caindo. Golpe recebido: os veios acendem, as asas
// tremem e soltam faíscas.

function aerynShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const wings = new Solids(k, URL.wing, NS, "av-aer-hwing", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.0, 1.8] })
  const gears = new Solids(k, URL.gear, NG, "av-aer-hgear", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-aer-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", AMBER, { tex: k.tex("fx_rays", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.75 }, null)
  const floor = sigilFloor(k, "hfloor", 512, AMBER, "gear")
  const dives = new Dives(k, "av-aer-hdive", NS)
  const fog = smoke(k, "fog", 20, 1, MIST)
  const sparks = new Sparks(k, "sparks", 50)
  const fall = plumes(k, "plumes", 60)
  const gusts = new Gusts(k, "av-aer-hgust", RIM, MIST, 3)
  const at = new Vector3()
  const tmp = new Vector3()
  // na frente e dos lados (atrás tampariam tudo)
  const ANG = [0.6, -0.6, 1.45, -1.45]
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let moteT = 0

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.mesh.position.set(at.x - Math.sin(facing) * 0.35, 0.25, at.z - Math.cos(facing) * 0.35)
    guard.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI, 0)
  }

  return {
    ready: Promise.all([wings.ready, gears.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        wings.items.forEach((p, i) => {
          wings.use(p)
          p.roll = i % 2 ? -1 : 1
          p.size = H() * (i < 2 ? 1.15 : 1.25)
          p.hold = -1
          p.t = -0.08 - i * 0.08
          // o nó olha para FORA (o yaw das asas): vêm de dentro-alto e a frente delas fica para ele (FACE.wing)
          p.yaw = facing + ANG[i]
          p.base.set(at.x + Math.sin(p.yaw) * 1.75, 0, at.z + Math.cos(p.yaw) * 1.75)
          p.node.scaling.setAll(0.001)
        })
        gears.items.forEach((p, i) => {
          gears.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.3
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 6)
        sparks.fire(tmp.set(at.x, 1.0, at.z), 24)
        gusts.fire(at.x, at.z, 4.4)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flash = 1
        sparks.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        wings.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        gears.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      lay()
      for (const q of wings.items) q.base.set(at.x + Math.sin(q.yaw) * 1.75, 0, at.z + Math.cos(q.yaw) * 1.75)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      // asas: mergulham, pousam e se FECHAM por cima dele (o topo se inclina para dentro = para trás do nó)
      wings.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.08, (q) => sparks.fire(tmp.set(q.node.position.x, H() * 0.6, q.node.position.z), 10))
        if (first && p.t > 0) dives.fire(p, 0.5)
        const close = -0.32 * ease(clamp01((p.t - 0.6) / 0.4))
        if (swoop(p, dt, 0.5, FACE.wing, close, 0, 0.04)) {
          sparks.one(tmp.set(p.base.x, H() * 0.5, p.base.z), 12, i)
          gusts.fire(p.base.x, p.base.z, 1.6)
          ctx.shake(0.05)
        }
        p.node.rotation.z += Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 6)
        if (!live) wings.hide(p)
        else alive = true
      })
      // engrenagens em órbita (alturas alternadas), rolando
      gears.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.3 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        // o disco fica na tangente da órbita (rola no caminho) e gira no próprio eixo
        p.node.rotation.set(0, ang + Math.PI / 2, 0)
        p.inner.rotation.set(t * (i % 2 ? -5 : 5) * (1 + flash), 0, 0)
        if (!live) gears.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        fall.fire(tmp.set(at.x + Math.sin(a) * 1.4, H() * 1.3, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.3) sparks.one(tmp.set(at.x + Math.sin(a) * 1.4, 0.3, at.z + Math.cos(a) * 1.4), 1, Math.floor(Math.random() * 2))
      }
      wings.tick(t, 0.8 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      gears.tick(t, 1.1 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      if (dives.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      const u = upT - 0.12
      guard.m.set(t, clamp01(u), u < 0 ? 0 : 0.75 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
      if (out >= 1) guard.mesh.setEnabled(false)
      floor.mesh.scaling.setAll(H() * 1.8 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.6 + flash * 0.2) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.6
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      wings.stop()
      gears.stop()
      dives.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wings.dispose()
      gears.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Asa de Bronze ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan/Aurion/Kragor/Maru/Iris/Noctis, 17–18/12): ergue a mão
// (RCast) com um selo de engrenagem PEQUENO colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira
// para o oponente: seis PENAS-LÂMINA descem em mergulho em roda e se inclinam sobre ele (a gaiola); o FALCÃO-deus desce
// em mergulho rasante atrás dele, freia e, a 1,2 s, grita (ergue o bico): a ENGRENAGEM gigante desce em mergulho bem
// atrás do adversário e pousa de pé girando como serra; faíscas explodem nele no ritmo do dano em parcelas; quatro
// chaves de corda orbitam o falcão girando; tela um pouco escura, vento e plumas.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o falcão pousa atrás do alvo (m) (a lição do ídolo do Kragor e do lobo do Noctis: não encher a câmera) */
const BACK = 3.6
const NR = 6

function aerynUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aer-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const falcons = new Solids(k, URL.falcon, 1, "av-aer-falcon", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  const blades = new Solids(k, URL.feather, NR, "av-aer-ublade", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const saws = new Solids(k, URL.gear, 1, "av-aer-usaw", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.4, 2.6] })
  const keys = new Solids(k, URL.key, 4, "av-aer-ukey", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.4], spiral: true })
  const hTex = sigilTex(scene, "av-aer-hsig", tier === "low" ? 256 : 512, "gear")
  const fTex = sigilTex(scene, "av-aer-fsig", tier === "low" ? 512 : 1024, "feathers")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-aer-hsigil", 1, true), "radial", BRONZE, { tex: hTex, noise: 0.1, gain: 1.2, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-aer-fsigil", 1), "radial", AMBER, { tex: fTex, noise: 0.1, gain: 0.95, ring: 0.04 }, null)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-aer-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.7), "ribbon", i ? BRONZE : AMBER, { tex: k.tex("fx_rays", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.8 }, null))
  const dives = new Dives(k, "av-aer-udive", 9)
  const fog = smoke(k, "fog", 30, 1.3, MIST)
  const sparks = new Sparks(k, "sparks", 120, 1.4)
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#e8983a", to: "#1a0e04", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const fall = plumes(k, "plumes", 80)
  const gusts = new Gusts(k, "av-aer-ugust", RIM, MIST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let screeched = false
  let dimK = 1
  let spark = 0
  let puff = 0
  let burstN = 0

  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.22
    hand.z += Math.cos(facing) * 0.22
    return hand
  }

  const fire = () => {
    boom = true
    const fx = Math.sin(facing)
    const fz = Math.cos(facing)
    const g = falcons.take()
    // atrás do alvo, de cara para quem lançou; mergulha vindo de trás dele (do lado de fora da luta)
    g.base.set(at.x + fx * BACK, 0, at.z + fz * BACK)
    g.size = H() * 1.8
    g.hold = 2.1
    g.roll = 1
    g.yaw = facing + Math.PI
    g.node.scaling.setAll(0.001)
    dives.fire(g, 0.75)
    // a gaiola: seis penas em roda, o plano delas aponta para ele, mergulham uma a uma e se inclinam sobre ele
    blades.items.forEach((c, i) => {
      blades.use(c)
      const ang = facing + Math.PI * 0.5 + (i / NR) * Math.PI * 2
      c.base.set(at.x + Math.sin(ang) * 1.5, 0, at.z + Math.cos(ang) * 1.5)
      c.size = H() * (1.25 + (i % 2) * 0.15)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.07
      c.roll = i % 2 ? 1 : -1
      c.yaw = ang + Math.PI
      c.node.scaling.setAll(0.001)
    })
    keys.items.forEach((r, i) => {
      keys.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.36
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    sparks.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 10)
    fall.fire(tmp.set(at.x, 2.0, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.4)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** o grito do falcão: a engrenagem gigante mergulha e pousa de pé bem atrás do adversário, girando como serra */
  const screech = () => {
    screeched = true
    const c = saws.take()
    c.base.set(at.x + Math.sin(facing) * 0.9, 0, at.z + Math.cos(facing) * 0.9)
    c.size = H() * 2.0
    c.hold = 1.3
    c.t = 0
    c.roll = -1
    c.yaw = facing + Math.PI
    c.node.scaling.setAll(0.001)
    dives.fire(c, 0.35)
  }

  return {
    ready: Promise.all([falcons.ready, blades.ready, saws.ready, keys.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // a gaiola se fecha BEM em cima do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        screeched = false
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        floorSigil.mesh.position.set(at.x, 0.06, at.z)
        floorSigil.mesh.setEnabled(false)
        for (const s of spirals) {
          s.mesh.position.set(at.x, 0.1, at.z)
          s.mesh.setEnabled(false)
        }
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt >= 0 && !boom && tr >= 0.85) fire()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      const want = rt < 3.4 ? 0.74 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 6 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      if (handSigil.mesh.isEnabled()) {
        const hu = clamp01(rt / 0.45)
        const hOut = clamp01((rt - 0.95) / 0.3)
        handSigil.mesh.position.copyFrom(handNow())
        handSigil.mesh.rotation.set(0, facing + 0.55, rt * 4.5)
        // pequeno, do tamanho da cabeça (um pouco maior), colado na mão
        handSigil.mesh.scaling.setAll(H() * 0.38 * (0.35 + 0.65 * backOut(hu)) * (1 + hOut * 0.3))
        handSigil.m.set(t, hu, 1 - hOut, hOut * 0.8)
        spark -= dt
        if (spark <= 0 && hOut < 1) {
          spark = 0.04
          hsparks.fire(hand, 3)
        }
        if (hOut >= 1) handSigil.mesh.setEnabled(false)
      }
      if (rt > 0.85 && rt < 4.2) {
        if (!floorSigil.mesh.isEnabled()) floorSigil.mesh.setEnabled(true)
        const fu = clamp01((rt - 0.85) / 0.35)
        const out = clamp01((rt - 3.3) / 0.7)
        floorSigil.mesh.scaling.setAll(H() * 1.4)
        floorSigil.mesh.rotation.y = -rt * 0.6
        floorSigil.m.set(t, fu, 0.75 * (1 - out), out)
        if (out >= 1) floorSigil.mesh.setEnabled(false)
      }
      // penas da gaiola: mergulham, freiam e se inclinam sobre ele
      blades.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.08, (q) => sparks.one(tmp.set(q.base.x, H() * 0.8, q.base.z), 10, i))
        if (first && p.t > 0) dives.fire(p, 0.42)
        const lean = 0.34 * ease(clamp01((p.t - 0.45) / 0.35)) + pulse(p.t, 0.45, 0.6, 0.18)
        if (swoop(p, dt, 0.42, 0, lean)) {
          sparks.one(tmp.set(p.base.x, H() * 0.6, p.base.z), 12, i)
          ctx.shake(0.05)
        }
        if (!live) blades.hide(p)
        else alive = true
      })
      // a engrenagem gigante: mergulha e pousa de pé (a gema para quem lançou), girando como serra
      for (const p of saws.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.1, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 6))
        if (swoop(p, dt, 0.35, FACE.gear, 0, 0, p.size * 0.04)) {
          sparks.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 60)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 8)
          fall.fire(tmp.set(at.x, H() * 1.2, at.z), 20)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.38)
        }
        // gira no eixo do disco (o x do arquivo) e depois vira para quem lançou
        p.inner.rotation.set(p.t * 14, FACE.gear, 0)
        if (!live) saws.hide(p)
        else alive = true
      }
      // faíscas explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          sparks.one(tmp, 14, burstN)
          sparks.one(tmp, 6, burstN + 1)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o falcão: mergulha atrás dele, freia e, a 1,2 s, grita (o bico sobe: inclina o topo para trás)
      for (const p of falcons.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.1, (q) => {
          sparks.fire(tmp.set(q.base.x, q.size * 0.5, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const lean = -pulse(p.t, 1.1, 0.9, 0.3)
        if (swoop(p, dt, 0.75, FACE.falcon, lean)) {
          gusts.fire(p.base.x, p.base.z, 4.5)
          fall.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 18)
          ctx.shake(0.2)
        }
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.5) {
          puff = 0.06
          sparks.one(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * (0.3 + Math.random() * 0.5), p.base.z + (Math.random() - 0.5) * p.size * 0.6), 1, Math.floor(t * 5))
          if (Math.random() < 0.3) fall.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.9, p.base.z), 1)
        }
        if (!screeched && p.t > 1.2) {
          screech()
          const mx = p.base.x + Math.sin(p.yaw) * p.size * 0.4
          const mz = p.base.z + Math.cos(p.yaw) * p.size * 0.4
          sparks.fire(tmp.set(mx, p.size * 0.8, mz), 30)
          fall.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 16)
          gusts.fire(p.base.x, p.base.z, 4)
        }
        if (!live) falcons.hide(p)
        else alive = true
      }
      // chaves de corda: orbitam o falcão em alturas diferentes, girando
      keys.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.3 * p.roll
        const r = H() * 1.5
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.7 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.y = FACE.key + t * 2.4 * p.roll
        if (!live) keys.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.1
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.0 + i * 0.7)
          s.mesh.rotation.set(0.2 * (i % 2 ? -1 : 1), facing + v * (i % 2 ? -2.4 : 2.8) + i * 2.1, 0)
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.75 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      if (boom && !gust2 && rt > 1.9) {
        gust2 = true
        gusts.fire(at.x, at.z, 6)
        fog.fire(tmp.set(at.x, 0.3, at.z), 8)
        fall.fire(tmp.set(at.x, 1.8, at.z), 16)
      }
      if (dives.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      falcons.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      blades.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      saws.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      keys.tick(t, 1.1 + 0.4 * Math.sin(t * 7))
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
      falcons.stop()
      blades.stop()
      saws.stop()
      keys.stop()
      dives.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      falcons.dispose()
      blades.dispose()
      saws.dispose()
      keys.dispose()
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
