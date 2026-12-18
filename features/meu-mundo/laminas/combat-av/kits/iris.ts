// features/meu-mundo/laminas/combat-av/kits/iris.ts — Show na luta da deusa IRIS (jovem e adulta).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → Maru → Iris → os demais (a
// Zephyra tem ficha à mão e fica para o fim). Identidade (signatures.ts iris: família prisma, garras nas costas, golpe
// em chuva, sobem cristais; nomes "Prisma das Cores", "Flecha Espectral", "Passo Camaleão", "Véu Prismático"): peças
// próprias do Tripo (nº 108–112) de cristal violeta com vidro rosa e amarelo — a flecha de cristal, a garra curva, o
// vitral gótico, o camaleão-deus e o prisma de pontas de ouro. Movimento próprio: um raio de luz desce do céu e se
// PARTE em três cores (violeta, rosa, amarelo) e, onde as cores caem, a peça se MATERIALIZA no ar girando, refratada
// (tremendo de lado como o camaleão que aparece), e assenta (a Maru sobe da água; o Kragor sobe da fenda; o Aurion
// cai do céu; o Morkhan rompe do chão). Arco-íris contido: nenhuma cor soma em branco. Motor comum em show-motor.ts.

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
  arrow: `${SHOW_TRIPO}iris-flecha-987199.glb`,
  claw: `${SHOW_TRIPO}iris-garra-cf26f5.glb`,
  pane: `${SHOW_TRIPO}iris-vitral-0d0bf3.glb`,
  chameleon: `${SHOW_TRIPO}iris-camaleao-dbdf98.glb`,
  prism: `${SHOW_TRIPO}iris-prisma-4e3218.glb`,
}

// iris.pal: #1a0830 #7a3dff #ff6bd6 #ffe066 #ffffff — as três cores do prisma; o topo de cada rampa fica saturado
const VIOLET: Ramp = ["#12052a", "#6a2fe0", "#b48cff"]
const PINK: Ramp = ["#1e0420", "#c2329a", "#ff8ad8"]
const GOLD: Ramp = ["#1c1004", "#b88208", "#ffcf4a"]
const RIM: Ramp = ["#160628", "#9a4dff", "#df9cff"]
const SPECTRUM = [VIOLET, PINK, GOLD]
const MIST: Tone = { grain: "zp_spark", hi: "#d59cff", lo: "#2a0c40", smokeHi: "#3a2050", smokeLo: "#0e0618" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: a garra é um crescente no plano Y-Z com o gancho para +Z (0 = o gancho vai para o
 * alvo); o vitral é uma chapa com o desenho em ±X (+π/2 = de frente para fora); o camaleão tem o rosto em +X (+π/2,
 * como o leviatã da Maru). A flecha foi endireitada no Blender: ponta para BAIXO (−Y).
 */
const FACE = { claw: 0, pane: Math.PI / 2, chameleon: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Lascas de luz nas três cores do prisma (uma Burst por cor; `fire` sorteia). */
class Chips {
  private readonly b: Burst[]
  constructor(k: Kit, name: string, cap = 60, big = 1) {
    const cols: [string, string][] = [["#b48cff", "#1a0830"], ["#ff8ad8", "#2a0424"], ["#ffcf4a", "#2a1804"]]
    this.b = cols.map(([from, to], i) => k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}-${i}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from, to, size: [0.05 * big, 0.16 * big], life: [0.45, 1.0], speed: [2.0, 5.5], gravity: -6, up: true, spin: 4, stretch: true })))
  }
  fire(at: Vector3, n: number) {
    const each = Math.max(1, Math.round(n / 3))
    for (const b of this.b) b.fire(at, each)
  }
  one(at: Vector3, n: number, i: number) {
    this.b[i % 3].fire(at, n)
  }
}
/** Poeira de luz subindo devagar (violeta). */
function motes(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#c9a2ff", to: "#1a0830", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 1.0, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = VIOLET, id: SigilId = "triangles") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 0.95, ring: 0.04 }, null)
}
/** Pulso que vai e volta: 0 → amt → 0 entre `at` e `at + dur`. */
const pulse = (t: number, at: number, dur: number, amt: number) => amt * Math.sin(Math.PI * clamp01((t - at) / dur))

/**
 * A luz que se parte (o movimento da Iris): um raio desce de um ponto no céu e se abre em três feixes (violeta, rosa,
 * amarelo) que caem em volta do lugar onde a peça vai aparecer. `fire(x, z, alto, raio, giro)`; `step` devolve true
 * enquanto algum feixe está aceso. Faixas finas → grossas (o padrão dos arcos).
 */
class Refraction {
  private readonly sets: { beams: ReturnType<Kit["part"]>[]; t: number; ox: number; oy: number; oz: number; r: number; turn: number }[]
  private i = 0
  constructor(k: Kit, tag: string, n: number) {
    this.sets = Array.from({ length: n }, (_, s) => ({
      beams: SPECTRUM.map((ramp, c) => {
        const p = k.part(taperStrip(k.ctx.scene, `${tag}-${s}-${c}`, 0.015, 0.22), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [2, 1], noise: 0.4, taper: 0.06, gain: 0.8 }, null)
        p.mesh.setEnabled(false)
        return p
      }),
      t: -1,
      ox: 0,
      oy: 0,
      oz: 0,
      r: 1,
      turn: 0,
    }))
  }
  fire(x: number, z: number, high: number, r: number, turn: number) {
    const s = this.sets[this.i++ % this.sets.length]
    s.t = 0
    s.ox = x
    s.oy = high
    s.oz = z
    s.r = r
    s.turn = turn
    s.beams.forEach((b, c) => {
      const a = turn + (c / 3) * Math.PI * 2
      const tx = x + Math.sin(a) * r
      const tz = z + Math.cos(a) * r
      const horiz = Math.hypot(tx - x, tz - z)
      const len = Math.hypot(horiz, high)
      b.mesh.position.set(x, high, z)
      b.mesh.rotation.set(Math.atan2(high, horiz), Math.atan2(tx - x, tz - z), 0)
      b.mesh.scaling.set(1, 1, len)
      b.mesh.setEnabled(true)
    })
  }
  step(t: number, dt: number) {
    let alive = false
    for (const s of this.sets) {
      if (s.t < 0) continue
      s.t += dt
      const fade = clamp01((s.t - 0.45) / 0.6)
      s.beams.forEach((b, c) => {
        const u = s.t - c * 0.04
        b.m.set(t, clamp01(u / 0.2), u < 0 ? 0 : 0.75 * (1 - fade), fade, clamp01(u / 0.18) * 1.05, 0)
      })
      if (fade >= 1) {
        for (const b of s.beams) b.mesh.setEnabled(false)
        s.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const s of this.sets) {
      s.t = -1
      for (const b of s.beams) b.mesh.setEnabled(false)
    }
  }
}

/**
 * A peça se materializa no ar: aparece em `lift` (fração da altura) girando em volta do eixo vertical e tremendo de
 * lado (as cores ainda separadas), desacelera e assenta em `rise` s; depois flutua de leve. `lean` = inclinação do
 * topo para o yaw do nó; `face` = giro do arquivo (no inner). Devolve true no quadro em que termina de assentar.
 */
function refract(p: Piece, dt: number, rise: number, face: number, lean = 0, lift = 0.15, turns = 1) {
  const was = p.t - dt
  const u = ease(clamp01(p.t / rise))
  const shim = (1 - u) * 0.35 * p.size * Math.sin(p.t * 47 + p.seed * 9)
  const bob = Math.sin(p.t * 2.0 + p.seed * 6) * 0.04 * p.size
  const side = p.yaw + Math.PI / 2
  p.node.position.set(p.base.x + Math.sin(side) * shim, p.size * lift + bob, p.base.z + Math.cos(side) * shim)
  p.node.rotation.set(lean, p.yaw, 0)
  p.inner.rotation.y = face + (1 - u) * Math.PI * 2 * turns
  return was < rise && p.t >= rise
}

// ─────────────────────────── CORTE: Flecha Espectral ───────────────────────────
// Da mão saem dois arcos (violeta e rosa) finos→grossos e a FLECHA de cristal voa na linha do golpe deixando um rastro
// de três cores (o arco-íris partido). No alvo, um raio de luz desce e se parte em três cores; duas GARRAS de cristal
// se materializam no ar DOS LADOS dele, girando, e a 0,5 s cortam em X; seis flechas aparecem no céu em volta dele e
// CHOVEM cravando no chão, uma a uma. Fica ~2 s e se apaga em lascas coloridas.

function irisSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NR = 6
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-irs-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? PINK : VIOLET, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = SPECTRUM.map((ramp, i) => k.part(taperStrip(scene, `av-irs-trail-${i}`, 0.015, 0.4), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.arrow, 1, "av-irs-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const claws = new Solids(k, URL.claw, 2, "av-irs-sclaw", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const rain = new Solids(k, URL.arrow, NR, "av-irs-srain", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const floor = sigilFloor(k, "sfloor", 512, VIOLET, "triangles")
  const light = new Refraction(k, "av-irs-sref", 3)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const chips = new Chips(k, "chips", 60)
  const haze = motes(k, "motes", 40)
  const gusts = new Gusts(k, "av-irs-sgust", RIM, MIST, 4)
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
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 1) * 0.12, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }

  return {
    ready: Promise.all([flyer.ready, claws.ready, rain.ready]),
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
        chips.fire(start, 12)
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
        // as duas garras: DOS LADOS do alvo, no ar, com o gancho para ele
        claws.items.forEach((p, i) => {
          claws.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.0, 0, hit.z + Math.cos(ang) * 2.0)
          p.size = H() * 1.7
          p.hold = 1.9 + i * 0.05
          p.t = -0.04 - i * 0.07
          p.roll = i ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
          light.fire(p.base.x, p.base.z, H() * 3.2, 0.9, yaw + i)
        })
        // a chuva: seis flechas aparecem no céu em volta dele (atrás e dos lados) e caem uma a uma
        rain.items.forEach((p, i) => {
          rain.use(p)
          const ang = yaw + [0, 0.7, -0.7, 1.3, -1.3, 0.35][i]
          const r = 1.0 + (i % 3) * 0.35
          p.base.set(hit.x + Math.sin(ang) * r, 0, hit.z + Math.cos(ang) * r)
          p.size = H() * (0.9 + (i % 2) * 0.2)
          p.hold = 1.3 + i * 0.04
          p.t = -0.25 - i * 0.11
          p.roll = 0
          p.yaw = ang
          p.node.scaling.setAll(0.001)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        chips.fire(tmp.set(hit.x, 0.8, hit.z), 30)
        haze.fire(tmp.set(hit.x, 0.4, hit.z), 12)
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
      // a flecha voa de ponta para a frente na linha do golpe (o arquivo tem a ponta para baixo: deita no inner)
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.6, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.set(-Math.PI / 2, 0, 0)
        puff -= dt
        if (puff <= 0) {
          puff = 0.04
          chips.fire(tmp.copyFrom(head), 3)
        }
        alive = true
      }
      // garras: materializam girando em 0,35 s; a 0,5 s cortam em X (o gancho desce sobre ele)
      for (const p of claws.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.08, (q) => chips.fire(tmp.set(q.node.position.x, H() * 0.8, q.node.position.z), 12))
        const lean = pulse(p.t, 0.5, 0.45, 0.7) + ease(clamp01((p.t - 0.5) / 0.2)) * 0.12
        if (refract(p, dt, 0.35, FACE.claw, lean, 0.08, 1)) {
          chips.fire(tmp.set(p.base.x, H() * 0.7, p.base.z), 18)
          gusts.fire(p.base.x, p.base.z, 2.2)
          ctx.shake(0.12)
        }
        if (!cutDone && p.t > 0.66) {
          cutDone = true
          chips.fire(tmp.set(hit.x, H() * 0.8, hit.z), 36)
          haze.fire(tmp.set(hit.x, H() * 1.1, hit.z), 14)
          gusts.fire(hit.x, hit.z, 3.2)
          ctx.shake(0.22)
        }
        if (!live) claws.hide(p)
        else alive = true
      }
      // a chuva: cada flecha aparece alto (girando no eixo, como luz), cai de ponta e crava
      rain.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0.2
        const live = grow(p, dt, 0.1, (q) => chips.one(tmp.set(q.base.x, 0.4, q.base.z), 8, i))
        const fall = ease(clamp01((p.t - 0.18) / 0.22))
        const sky = H() * 3.4
        p.node.position.set(p.base.x, sky * (1 - fall) - p.size * 0.12 * fall, p.base.z)
        p.node.rotation.set(0.12 * Math.sin(p.yaw * 3), p.yaw, 0)
        p.inner.rotation.y = (1 - fall) * p.t * 9
        if (first && p.t > 0.4) {
          chips.one(tmp.set(p.base.x, 0.2, p.base.z), 14, i)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 2)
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
      if (light.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      claws.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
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
      claws.stop()
      rain.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      claws.dispose()
      rain.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Passo Camaleão ───────────────────────────
// Enquanto ela arranca, prismas se materializam no ar pelo caminho (lados alternados), girando e tremendo como o
// camaleão que muda de cor, com um rastro de três cores no chão. Na chegada os prismas se desfazem em lascas e cinco
// FLECHAS aparecem no ar em volta do adversário (atrás e dos lados), apontadas para ele, e disparam uma a uma no
// ritmo do dano em parcelas (drip).

function irisDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.prism, NV, "av-irs-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const shots = new Solids(k, URL.arrow, NV, "av-irs-dshot", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const trails = SPECTRUM.map((ramp, i) => k.part(taperStrip(scene, `av-irs-dtrail-${i}`, 0.02, 0.5), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null))
  const gusts = new Gusts(k, "av-irs-dgust", RIM, MIST, 8)
  const chips = new Chips(k, "chips", 80)
  const fog = smoke(k, "fog", 26, 1, MIST)
  const haze = motes(k, "motes", 40)
  const light = new Refraction(k, "av-irs-dref", 2)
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
      const off = (i - 1) * 0.35
      p.mesh.position.set(start.x + Math.cos(yaw) * off, 0.04 + i * 0.004, start.z - Math.sin(yaw) * off)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
    while (dropped < NV && len > 0.3 + dropped * 0.9) {
      const d = 0.3 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      plant(start.x + fx * d + fz * side * 0.9, start.z + fz * d - fx * side * 0.9, side)
      side = -side
    }
  }

  const plant = (x: number, z: number, s: number) => {
    const p = path.take()
    p.base.set(x, 0, z)
    p.size = H() * 0.42
    p.hold = -1
    p.t = 0
    p.roll = s
    p.yaw = yaw
    p.node.scaling.setAll(0.001)
    dropped++
  }

  /** uma flecha aparece no ar em volta dele (atrás e dos lados: na frente tampa a câmera), apontada para ele */
  const shoot = (n: number) => {
    const p = shots.take()
    // yaw aponta dela para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.6, -1.6][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 2.0, H() * (1.2 + (n % 2) * 0.4), foe.z + Math.cos(ang) * 2.0)
    p.size = H() * 0.8
    p.hold = 0.55
    p.t = 0
    p.roll = n
    p.yaw = ang + Math.PI
    p.node.scaling.setAll(0.001)
    light.fire(p.base.x, p.base.z, H() * 3, 0.5, ang)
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
        chips.fire(tmp.set(a.at.x, 0.6, a.at.z), 15)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.0)
        fog.fire(tmp.set(at.x, 0.3, at.z), 8)
        haze.fire(tmp.set(at.x, 1.6, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        for (const p of path.items) if (p.on) p.hold = p.t + 0.3
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        chips.fire(tmp.set(at.x, 0.9, at.z), 18)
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
          chips.fire(tmp.set(at.x, 0.4, at.z), 3)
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
      // as flechas do adversário: espera e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.3 + volleyN * 0.12) shoot(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      if (light.step(t, dt)) alive = true
      // prismas do caminho: materializam girando no ar e flutuam, trocando de cor nas lascas
      path.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.12, (q) => chips.fire(tmp.set(q.base.x, q.size * 1.6, q.base.z), 12))
        if (refract(p, dt, 0.3, 0, 0.25 * p.roll, 1.5, 1.5)) {
          chips.one(tmp.set(p.base.x, p.size * 1.8, p.base.z), 10, i)
          gusts.fire(p.base.x, p.base.z, 1.8)
        }
        p.inner.rotation.y += p.t * 2.5
        if (p.out === 0 && Math.random() < 0.12) chips.one(tmp.set(p.base.x, p.size * 1.8, p.base.z), 1, i + Math.floor(t * 6))
        if (!live) path.hide(p)
        else alive = true
      })
      // flechas: aparecem girando (0,15 s), miram e disparam até ele em 0,12 s; somem nele em lascas
      shots.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.1)
        const go = ease(clamp01((p.t - 0.18) / 0.12))
        const tx = foe.x
        const ty = H() * 0.6
        const tz = foe.z
        const dx = tx - p.base.x
        const dy = ty - p.base.y
        const dz = tz - p.base.z
        const horiz = Math.hypot(dx, dz)
        p.node.position.set(p.base.x + dx * go * 0.9, p.base.y + dy * go * 0.9 - p.size * 0.5, p.base.z + dz * go * 0.9)
        // o nó aponta para ele; o arquivo tem a ponta para baixo: deita no inner (ponta → +Z do nó)
        p.node.rotation.set(Math.atan2(-dy, horiz), Math.atan2(dx, dz), 0)
        p.inner.rotation.set(-Math.PI / 2, 0, (1 - go) * p.t * 12)
        if (go >= 1 && p.hold > 0.1) {
          p.hold = 0.05
          p.t = Math.max(p.t, 0.1)
          chips.one(tmp.set(tx, ty, tz), 16, i)
          haze.fire(tmp.set(tx, ty, tz), 4)
          gusts.fire(tx, tz, 2.0)
          ctx.shake(0.1)
        }
        if (!live) shots.hide(p)
        else alive = true
      })
      path.tick(t, 0.8 + 0.25 * Math.sin(t * 7))
      shots.tick(t, 1.0 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      gusts.stop()
      light.stop()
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

// ─────────────────────────── ESCUDO: Véu Prismático ───────────────────────────
// A luz desce sobre ela e se parte; quatro VITRAIS góticos se materializam em volta (na frente e dos lados: a câmera do
// escudo fica ATRÁS dela) começando de lado, de quina, e giram até abrirem de frente para fora como um leque de vidro;
// selo de triângulos no chão, um arco atrás, três prismas orbitam girando, poeira de luz. Golpe recebido: as runas
// acendem, os vitrais tremem e soltam lascas coloridas.

function irisShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const panes = new Solids(k, URL.pane, NS, "av-irs-hpane", { rim: RIM, rimGain: 0.6, grain: "zp_spark", vein: [1.0, 1.8] })
  const prisms = new Solids(k, URL.prism, NG, "av-irs-hprism", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-irs-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", PINK, { tex: k.tex("fx_rays", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.8 }, null)
  const floor = sigilFloor(k, "hfloor", 512, VIOLET, "triangles")
  const light = new Refraction(k, "av-irs-href", 1)
  const fog = smoke(k, "fog", 20, 1, MIST)
  const chips = new Chips(k, "chips", 50)
  const haze = motes(k, "motes", 60)
  const gusts = new Gusts(k, "av-irs-hgust", RIM, MIST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  // na frente e dos lados (atrás tampariam tudo)
  const ANG = [0.5, -0.5, 1.4, -1.4]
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
    ready: Promise.all([panes.ready, prisms.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        panes.items.forEach((p, i) => {
          panes.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 0.95 : 1.05)
          p.hold = -1
          p.t = -0.1 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        prisms.items.forEach((p, i) => {
          prisms.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.26
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        light.fire(at.x, at.z, H() * 3.4, 1.4, facing)
        fog.fire(tmp.set(at.x, 0.2, at.z), 8)
        chips.fire(tmp.set(at.x, 1.0, at.z), 24)
        gusts.fire(at.x, at.z, 4.4)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flash = 1
        chips.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        panes.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        prisms.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      // vitrais: materializam de quina (de lado) e giram até ficarem de frente para FORA, flutuando um pouco
      panes.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => chips.fire(tmp.set(q.node.position.x, H() * 0.6, q.node.position.z), 10))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.4
        const z = at.z + Math.cos(ang) * 1.4
        if (first && p.t > 0) chips.one(tmp.set(x, H() * 0.5, z), 12, i)
        const u = ease(clamp01(p.t / 0.55))
        const shim = (1 - u) * 0.25 * Math.sin(p.t * 47 + p.seed * 9)
        p.node.position.set(x + Math.cos(ang) * shim, 0.06 + Math.sin(t * 2 + p.seed * 6) * 0.03, z - Math.sin(ang) * shim)
        p.node.rotation.set(-0.05, ang, Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 6))
        // de quina (+π/2 a mais) → de frente
        p.inner.rotation.y = FACE.pane + (1 - u) * (Math.PI / 2) * (i % 2 ? -1 : 1)
        if (!live) panes.hide(p)
        else alive = true
      })
      // prismas em órbita (alturas alternadas), girando
      prisms.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.3 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.y += dt * (i % 2 ? -2.5 : 2.5) * (1 + flash)
        if (!live) prisms.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        haze.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 1)
        if (Math.random() < 0.3) chips.one(tmp.set(at.x + Math.sin(a) * 1.4, 0.3, at.z + Math.cos(a) * 1.4), 1, Math.floor(Math.random() * 3))
      }
      panes.tick(t, 0.7 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      prisms.tick(t, 1.1 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      if (light.step(t, dt)) alive = true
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
      panes.stop()
      prisms.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      panes.dispose()
      prisms.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Prisma das Cores ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan/Aurion/Kragor/Maru, 17/12): ergue a mão (RCast) com um selo
// de triângulos PEQUENO colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: a
// luz desce sobre ele e se parte em três cores, seis GARRAS se materializam no ar em roda e se fecham sobre ele, o
// CAMALEÃO-deus se materializa atrás dele (girando e tremendo, como quem sai da camuflagem) e, a 1,2 s, dá o bote: a
// FLECHA gigante cai do céu e crava bem atrás do adversário; lascas nas três cores explodem nele no ritmo do dano em
// parcelas; quatro prismas orbitam o camaleão; tela um pouco escura, vento e poeira de luz.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o camaleão nasce atrás do alvo (m); ele é comprido (1,37× a altura) e o rosto fica para o alvo */
const BACK = 3.6
const NR = 6

function irisUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const chams = new Solids(k, URL.chameleon, 1, "av-irs-cham", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  const claws = new Solids(k, URL.claw, NR, "av-irs-uclaw", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const arrows = new Solids(k, URL.arrow, 1, "av-irs-uarrow", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.4, 2.6] })
  const prisms = new Solids(k, URL.prism, 4, "av-irs-uprism", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.4], spiral: true })
  const hTex = sigilTex(scene, "av-irs-hsig", tier === "low" ? 256 : 512, "triangles")
  const fTex = sigilTex(scene, "av-irs-fsig", tier === "low" ? 512 : 1024, "triangles")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-irs-hsigil", 1, true), "radial", PINK, { tex: hTex, noise: 0.1, gain: 1.3, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-irs-fsigil", 1), "radial", VIOLET, { tex: fTex, noise: 0.1, gain: 0.95, ring: 0.04 }, null)
  const spirals = [0, 1, 2].map((i) => k.part(taperArc(scene, `av-irs-uspiral-${i}`, 2.0 + i * 0.35, 4.0, 0.04, 0.6), "ribbon", SPECTRUM[i], { tex: k.tex("fx_rays", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.8 }, null))
  const light = new Refraction(k, "av-irs-uref", 3)
  const fog = smoke(k, "fog", 30, 1.3, MIST)
  const chips = new Chips(k, "chips", 120, 1.4)
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#ff8ad8", to: "#2a0424", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const haze = motes(k, "motes", 80)
  const gusts = new Gusts(k, "av-irs-ugust", RIM, MIST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let lunged = false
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
    const g = chams.take()
    // atrás do alvo (dentro dele o Brutamontes tampava), de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 1.8
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.scaling.setAll(0.001)
    // seis garras em roda (a da frente fica de fora: tampava a câmera), materializando uma a uma
    claws.items.forEach((c, i) => {
      claws.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.6, 0, at.z + Math.cos(ang) * 1.6)
      c.size = H() * (1.25 + (i % 2) * 0.2)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.08
      c.roll = i % 2 ? -1 : 1
      // o nó olha para o centro: o gancho desce sobre ele
      c.yaw = ang + Math.PI
      c.node.scaling.setAll(0.001)
    })
    prisms.items.forEach((r, i) => {
      prisms.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.3
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    light.fire(at.x, at.z, H() * 4, 1.6, facing)
    light.fire(g.base.x, g.base.z, H() * 4.5, 2.2, facing + 1)
    chips.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 12)
    haze.fire(tmp.set(at.x, 0.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.4)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** o bote do camaleão: a flecha gigante cai do céu e crava bem atrás do adversário */
  const strike = () => {
    lunged = true
    const c = arrows.take()
    c.base.set(at.x + Math.sin(facing) * 0.9, 0, at.z + Math.cos(facing) * 0.9)
    c.size = H() * 2.0
    c.hold = 1.3
    c.t = 0
    c.roll = 1
    c.yaw = facing + Math.PI
    c.node.scaling.setAll(0.001)
    light.fire(c.base.x, c.base.z, H() * 4.5, 1.0, facing + 2)
  }

  return {
    ready: Promise.all([chams.ready, claws.ready, arrows.ready, prisms.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // a luz cai BEM em cima do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        lunged = false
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
      // garras: materializam girando e, depois de assentar, se fecham sobre ele
      claws.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.08, (q) => chips.one(tmp.set(q.base.x, H() * 0.8, q.base.z), 10, i))
        const lean = 0.35 * ease(clamp01((p.t - 0.35) / 0.35)) + pulse(p.t, 0.35, 0.6, 0.25)
        if (refract(p, dt, 0.35, FACE.claw, lean, 0.08, 1)) {
          chips.one(tmp.set(p.base.x, H() * 0.6, p.base.z), 12, i)
          ctx.shake(0.05)
        }
        if (!live) claws.hide(p)
        else alive = true
      })
      // a flecha gigante: aparece alto girando, cai de ponta e crava
      for (const p of arrows.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.08, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 8))
        const was = p.t - dt
        const fall = ease(clamp01((p.t - 0.12) / 0.2))
        p.node.position.set(p.base.x, H() * 4 * (1 - fall) - p.size * 0.15 * fall, p.base.z)
        p.node.rotation.set(0, p.yaw, 0)
        p.inner.rotation.y = (1 - fall) * p.t * 10
        if (was < 0.32 && p.t >= 0.32) {
          chips.fire(tmp.set(p.base.x, 0.5, p.base.z), 60)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          haze.fire(tmp.set(at.x, H() * 0.8, at.z), 20)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.38)
        }
        if (!live) arrows.hide(p)
        else alive = true
      }
      // lascas das três cores explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          chips.one(tmp, 14, burstN)
          chips.one(tmp, 6, burstN + 1)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o camaleão: materializa atrás do alvo (girando e tremendo, saindo da camuflagem) e, a 1,2 s, dá o bote
      for (const p of chams.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          chips.fire(tmp.set(q.base.x, q.size * 0.5, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const lean = pulse(p.t, 1.1, 0.7, 0.22)
        refract(p, dt, 0.7, FACE.chameleon, lean, 0, 0.5)
        const sway = Math.sin(Math.max(0, p.t - 0.7) * 1.4) * 0.06 * ease(clamp01((p.t - 0.7) / 0.4))
        p.node.rotation.z = sway
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.06
          chips.one(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * (0.3 + Math.random() * 0.5), p.base.z + (Math.random() - 0.5) * p.size * 0.6), 1, Math.floor(t * 5))
          if (Math.random() < 0.3) haze.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.8, p.base.z), 1)
        }
        if (!lunged && p.t > 1.2) {
          strike()
          const mx = p.base.x + Math.sin(p.yaw) * p.size * 0.6
          const mz = p.base.z + Math.cos(p.yaw) * p.size * 0.6
          chips.fire(tmp.set(mx, p.size * 0.45, mz), 30)
          haze.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 16)
        }
        if (!live) chams.hide(p)
        else alive = true
      }
      // prismas: orbitam o camaleão em alturas diferentes, girando
      prisms.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.3 * p.roll
        const r = H() * 1.6
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.7 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.y += dt * 3 * p.roll
        if (!live) prisms.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.08
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.0 + i * 0.6)
          s.mesh.rotation.set(0.2 * (i % 2 ? -1 : 1), facing + v * (i % 2 ? -2.4 : 2.8) + i * 2.1, 0)
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.75 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      if (boom && !gust2 && rt > 1.9) {
        gust2 = true
        gusts.fire(at.x, at.z, 6)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        haze.fire(tmp.set(at.x, 1.0, at.z), 16)
      }
      if (light.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      chams.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      claws.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      arrows.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      prisms.tick(t, 1.1 + 0.4 * Math.sin(t * 7))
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
      chams.stop()
      claws.stop()
      arrows.stop()
      prisms.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      chams.dispose()
      claws.dispose()
      arrows.dispose()
      prisms.dispose()
      k.dispose()
    },
  }
}

/** Ficha da Iris: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function irisKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: irisSlash }
  if (s.dash) s.dash = { ...s.dash, fx: irisDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: irisShield }
  if (s.ult) s.ult = { ...s.ult, fx: irisUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_rays", "zp_spark"])] }
}

/** A deusa Iris (registry.ts tira o "_jovem"): jovem e adulta. */
export const IRIS_SHOW_BODIES = ["iris"]
