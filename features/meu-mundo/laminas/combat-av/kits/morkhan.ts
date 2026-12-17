// features/meu-mundo/laminas/combat-av/kits/morkhan.ts — Show na luta do deus MORKHAN (jovem e adulto).
//
// Ordem do Alex (17/12): depois das 3 raposas, os deuses, sem pedir aprovação — 1º Morkhan. Identidade
// (signatures.ts morkhan: família shadow, chifres nas costas, golpe em cruz, chamas que sobem, pacto; nomes "Fogo
// Sem Nome", "Corte Violeta", "Sombra Rasgada", "Pacto de Cinzas"; recipes.ts "Costelas da Sombra"): peças
// próprias do Tripo (nº 88–92) com runas VIOLETA acesas — lâmina-foice crescente de obsidiana, mão de sombra
// que brota do chão, costela de osso negro, o senhor-sombra encapuzado de chifres e um olho só, e o medalhão do
// pacto. Fora do vampiro (lua/rosa/vinha), do Brasa (garra/diabrete/placa/crânio/roda), do Rochedo
// (martelo/coluna/asa/runa/cristal), da raposa base (cauda/cabeça/raposinha/lanterna/joia), da Manopla
// (manopla/engrenagem/canhão/cabeça oni/chaminé) e da Bruxa (raiz/cristal/cogumelo/menir/árvore).
// Motor comum em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh } from "../geo"
import { Burst } from "../parts"
import { Gusts, SHOW_TRIPO, Solids, backOut, clamp01, ease, grow, shards, sigilTex, smoke, taperArc, taperStrip, type Piece, type Tone } from "./show-motor"

const URL = {
  blade: `${SHOW_TRIPO}morkhan-lamina-15a047.glb`,
  hand: `${SHOW_TRIPO}morkhan-mao-ee5bb0.glb`,
  rib: `${SHOW_TRIPO}morkhan-costela-132b36.glb`,
  lord: `${SHOW_TRIPO}morkhan-vulto-4e1b31.glb`,
  seal: `${SHOW_TRIPO}morkhan-medalhao-99ec3e.glb`,
}

// morkhan.pal: #0e0320 #5a15c4 #b35cff #ff4df0 #f3e0ff — violeta da sombra; o magenta nos arcos de fora
const RAMP: Ramp = ["#0e0320", "#9a3cff", "#f3e0ff"]
const RIM: Ramp = ["#160430", "#b35cff", "#f3e0ff"]
const MAGENTA: Ramp = ["#20021c", "#ff4df0", "#ffe0fa"]
const DUST: Tone = { grain: "zp_spark", hi: "#d9a8ff", lo: "#140820", smokeHi: "#3a2a4a", smokeLo: "#0a0612" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * NO JOGO (a folha do Blender engana).
 */
// lâmina e medalhão: o plano é Y-Z do arquivo (π/2 os vira de frente); mão: a palma fica em −X (π/2 a vira para
// o alvo, aplicado no eixo do meio para a inclinação continuar na direção do alvo); vulto: o olho fica em +X (−π/2)
const FACE = { blade: Math.PI / 2, hand: Math.PI / 2, rib: 0, lord: -Math.PI / 2, seal: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas violeta (voam e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#f3e0ff", to: "#3a0a7a", size: [0.06, 0.2], life: [0.35, 0.9], speed: [2, 6], gravity: -7, up: true, spin: 3, stretch: true }))
}
/** Fogo sem nome: chama violeta-magenta que SOBE (gravidade para cima). */
function flame(k: Kit, name: string, cap = 140) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffd0fa", to: "#4a0a9a", size: [0.16, 0.48], life: [0.4, 1.0], speed: [0.6, 2.2], gravity: 3.5, up: true, spin: 2 }))
}
/** Cinzas caindo devagar (o pacto de cinzas). */
function ash(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#b8a8c8", to: "#1a1420", size: [0.04, 0.12], life: [1.0, 2.0], speed: [0.3, 1.2], gravity: -0.8, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: "pentagram" | "hexagram" | "octagram" = "pentagram") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.15, gain: 1.3, ring: 0.04 }, null)
}
/** Mão de sombra: rompe o chão, se inclina para (tx, tz) e os dedos "agarram" (achata e estica no ritmo). */
function reachHand(p: Piece, tx: number, tz: number, lean: number, grab: number, t: number) {
  const yaw = Math.atan2(tx - p.base.x, tz - p.base.z)
  const s = p.node.scaling.x
  p.node.scaling.set(s * (1 - grab * 0.18), s * (1 + grab * 0.08), s * (1 - grab * 0.18))
  p.node.position.set(p.base.x, -p.size * 0.35 * (1 - ease(clamp01(p.t / 0.2))), p.base.z)
  p.inner.rotation.y = FACE.hand
  p.node.rotation.set(lean, yaw, Math.sin(t * 4 + p.seed * 6) * 0.05)
}

// ─────────────────────────── CORTE: Corte Violeta ───────────────────────────
// Da mão saem dois arcos (violeta e magenta) finos→grossos e o medalhão do pacto voa girando na linha do golpe. No
// alvo, octagrama violeta no chão; duas lâminas-foice GIGANTES rompem a terra DOS LADOS dele e cortam em CRUZ por
// cima (o golpe em cruz do Morkhan), e quatro lâminas menores brotam atrás como espinhos. Fica ~2 s e afunda.

function morkhanSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-mor-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? MAGENTA : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-mor-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const flyer = new Solids(k, URL.seal, 1, "av-mor-sfly", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const cross = new Solids(k, URL.blade, 2, "av-mor-scross", { rim: RIM, rimGain: 2.0, grain: "zp_spark", vein: [2.6, 4.8] })
  const thorns = new Solids(k, URL.blade, 4, "av-mor-sthorn", { rim: MAGENTA, rimGain: 0.9, grain: "zp_spark", vein: [2.2, 4.2] })
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "octagram")
  const chips = shards(k, "chips", 50, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const fire = sparks(k, "spark", 120)
  const burn = flame(k, "flame", 100)
  const cinder = ash(k, "ash", 40)
  const gusts = new Gusts(k, "av-mor-sgust", RIM, DUST, 4)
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
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, cross.ready, thorns.ready]),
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
        trail.mesh.setEnabled(true)
        placeTrail()
        const p = flyer.take()
        p.hold = -1
        p.size = H() * 0.4
        p.spin = 12
        fly = p
        flying = true
        fire.fire(start, 14)
        burn.fire(start, 8)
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
        // as duas lâminas grandes: DOS LADOS do alvo (o corte é de perto: o que fica entre ele e o alvo some atrás dele)
        cross.items.forEach((p, i) => {
          cross.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.1, 0, hit.z + Math.cos(ang) * 2.1)
          p.size = H() * 2.2
          p.hold = 1.9 + i * 0.05
          p.t = -0.02 - i * 0.05
          p.roll = i ? -1 : 1
          p.node.scaling.setAll(0.001)
          p.node.position.copyFrom(p.base)
        })
        // espinhos-lâmina atrás e nos cantos de trás
        thorns.items.forEach((p, i) => {
          thorns.use(p)
          const ang = yaw + [0.55, -0.55, 1.15, -1.15][i]
          p.base.set(hit.x + Math.sin(ang) * 1.9, 0, hit.z + Math.cos(ang) * 1.9)
          p.size = H() * (1.0 + (i % 2) * 0.2)
          p.hold = 1.8 + i * 0.06
          p.t = -0.12 - i * 0.06
          p.roll = (i % 2 ? -1 : 1) * 0.25
          p.yaw = ang
          p.node.scaling.setAll(0.001)
          p.node.position.copyFrom(p.base)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.05, hit.z)
        fire.fire(tmp.set(hit.x, 0.6, hit.z), 30)
        burn.fire(tmp.set(hit.x, 0.4, hit.z), 20)
        gusts.fire(hit.x, hit.z, 4.2)
        ctx.shake(0.3)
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
          p.m.set(t, clamp01(u), u < 0 ? 0 : 0.95 * (1 - fade * 0.4), fade, headU, 1.6)
          if (fade >= 1) p.mesh.setEnabled(false)
        })
        if (arcT > 2.2) arcT = -1
        else alive = true
      }
      if (trailT >= 0) {
        if (!flying) trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.3)
        trail.m.set(t, 1, 0.8 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          trail.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      // o medalhão voa de pé na linha do golpe, girando no próprio eixo
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.5, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw + FACE.seal, 0)
        p.inner.rotation.y += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          burn.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // a cruz: as duas lâminas sobem de pé e, a 0,28 s, cortam por cima dele (cada uma deita para o outro lado)
      for (const p of cross.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.16, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 5))
        if (p.t > 0 && p.t - dt <= 0) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 14)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
        }
        const cut = ease(clamp01((p.t - 0.28) / 0.14))
        if (!cutDone && p.t > 0.42) {
          cutDone = true
          fire.fire(tmp.set(hit.x, H() * 0.9, hit.z), 30)
          burn.fire(tmp.set(hit.x, H() * 0.6, hit.z), 24)
          cinder.fire(tmp.set(hit.x, H() * 1.6, hit.z), 16)
          gusts.fire(hit.x, hit.z, 3.2)
          ctx.shake(0.25)
        }
        p.node.position.set(p.base.x, -p.size * 0.12 * (1 - ease(clamp01(p.t / 0.2))), p.base.z)
        // o giro no plano da lâmina é em torno do X do arquivo (a normal do plano)
        p.node.rotation.set(p.roll * (0.1 + 0.62 * cut) + Math.sin(t * 7 + p.seed * 5) * 0.02, yaw + FACE.blade, 0)
        if (!live) cross.hide(p)
        else alive = true
      }
      for (const p of thorns.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (p.t > 0 && p.t - dt <= 0) chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
        p.node.position.set(p.base.x, -p.size * 0.25 * (1 - ease(clamp01(p.t / 0.25))), p.base.z)
        p.node.rotation.set(0, p.yaw + FACE.blade + Math.PI / 2, p.roll)
        if (!live) thorns.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.6 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 1.2
        floor.m.set(t, clamp01(floorT / 0.3), 0.9 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.6 + 0.4 * Math.sin(t * 8))
      cross.tick(t, 1.3 + 0.4 * Math.sin(t * 7))
      thorns.tick(t, 0.9 + 0.3 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      flyer.stop()
      cross.stop()
      thorns.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      cross.dispose()
      thorns.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Sombra Rasgada ───────────────────────────
// Enquanto ele arranca, mãos de sombra rompem o chão pelo caminho (lados alternados) e se estendem para o
// adversário, com rastro violeta e magenta. Na chegada, as mãos do caminho afundam e, uma a uma, no ritmo do dano
// em parcelas (drip), outras mãos ROMPEM o chão em volta do adversário e o AGARRAM, soltando fogo violeta.

function morkhanDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.hand, NV, "av-mor-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [2.2, 4.0] })
  const grabs = new Solids(k, URL.hand, NV, "av-mor-dgrab", { rim: MAGENTA, rimGain: 1.0, grain: "zp_spark", vein: [3, 5.4] })
  const trail = k.part(taperStrip(scene, "av-mor-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const wake = k.part(taperStrip(scene, "av-mor-wake", 0.02, 1.0), "ribbon", MAGENTA, { tex: k.tex("zp_spark", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-mor-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const burn = flame(k, "flame", 200)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const cinder = ash(k, "ash", 40)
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
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
    wake.mesh.position.set(start.x, H() * 0.55, start.z)
    wake.mesh.rotation.set(0, yaw, Math.PI / 2)
    wake.mesh.scaling.set(1, 1, len)
    while (dropped < NV && len > 0.3 + dropped * 0.9) {
      const d = 0.3 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      sprout(start.x + fx * d + fz * side * 1.0, start.z + fz * d - fx * side * 1.0)
      side = -side
    }
  }

  const sprout = (x: number, z: number) => {
    const p = path.take()
    p.base.set(x, 0, z)
    p.size = H() * 0.75
    p.hold = -1
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    dropped++
    fog.fire(tmp.set(x, 0.2, z), 3)
    burn.fire(tmp.set(x, 0.4, z), 6)
    chips.fire(tmp.set(x, 0.3, z), 5)
    gusts.fire(x, z, 2.0)
  }

  /** uma mão rompe o chão em volta dele (atrás e dos lados: na frente tampa a câmera) e agarra */
  const grab = (n: number) => {
    const p = grabs.take()
    // yaw aponta dele para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.7, -1.7][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 0.95, 0, foe.z + Math.cos(ang) * 0.95)
    p.size = H() * 1.15
    p.hold = 0.75
    p.t = 0
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
    fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
    burn.fire(tmp.set(foe.x, H() * 0.5, foe.z), 14)
    motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
    gusts.fire(foe.x, foe.z, 2.4)
    ctx.shake(0.1)
  }

  return {
    ready: Promise.all([path.ready, grabs.ready]),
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
        trail.mesh.setEnabled(true)
        wake.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.4)
        burn.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        burn.fire(tmp.set(at.x, 0.5, at.z), 14)
        cinder.fire(tmp.set(at.x, 1.8, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // as mãos do caminho afundam; as do adversário rompem uma a uma
        for (const p of path.items) if (p.on) p.hold = p.t + 0.35
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        chips.fire(tmp.set(at.x, 0.8, at.z), 18)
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
      if (on) {
        trail.m.set(t, t, 0.95, 0, 1.05, 0)
        wake.m.set(t, t, 0.6, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          burn.fire(tmp.set(at.x, 0.4, at.z), 2)
          motes.fire(tmp.set(at.x, 0.4, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.95 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.6 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !path.any() && !grabs.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as mãos do adversário: espera 0,75 s e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.41 + volleyN * 0.12) grab(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of path.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.18, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        const tx = foeOn ? foe.x : at.x
        const tz = foeOn ? foe.z : at.z
        reachHand(p, tx, tz, 0.3 * ease(clamp01((p.t - 0.1) / 0.3)), 0.5 + 0.5 * Math.sin(t * 6 + p.seed * 5), t)
        if (p.out === 0 && Math.random() < 0.2) burn.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 1)
        if (!live) path.hide(p)
        else alive = true
      }
      for (const p of grabs.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.12, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        // rompe já inclinada para ele e FECHA (agarra) a 0,2 s
        const close = ease(clamp01((p.t - 0.15) / 0.15))
        reachHand(p, foe.x, foe.z, 0.2 + 0.35 * close, close, t)
        if (!live) grabs.hide(p)
        else alive = true
      }
      path.tick(t, 0.9 + 0.3 * Math.sin(t * 7))
      grabs.tick(t, 1.3 + 0.5 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      gusts.stop()
      path.stop()
      grabs.stop()
      k.stop()
    },
    dispose() {
      path.dispose()
      grabs.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Pacto de Cinzas ───────────────────────────
// Seis costelas de osso negro sobem do chão em roda (na frente e dos lados: a câmera do escudo fica ATRÁS dele) e se
// curvam por cima dele — a caixa torácica da sombra ("Costelas da Sombra"); pentagrama violeta no chão, um arco
// magenta atrás, três medalhões do pacto orbitam girando, cinzas caem em roda. Golpe recebido: tudo acende.

function morkhanShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 6
  const NG = 3
  const ribs = new Solids(k, URL.rib, NS, "av-mor-hrib", { rim: RIM, rimGain: 0.5, grain: "zp_spark", vein: [2.2, 4.0] })
  const seals = new Solids(k, URL.seal, NG, "av-mor-hseal", { rim: MAGENTA, rimGain: 1.2, grain: "zp_spark", vein: [3, 5.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-mor-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", MAGENTA, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "pentagram")
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const burn = flame(k, "flame", 80)
  const cinder = ash(k, "ash", 60)
  const gusts = new Gusts(k, "av-mor-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  // na frente e dos lados (atrás tampariam tudo)
  const ANG = [0.45, -0.45, 1.2, -1.2, 1.95, -1.95]
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flare = 0
  let moteT = 0

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.mesh.position.set(at.x - Math.sin(facing) * 0.35, 0.25, at.z - Math.cos(facing) * 0.35)
    guard.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI, 0)
  }

  return {
    ready: Promise.all([ribs.ready, seals.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        ribs.items.forEach((p, i) => {
          ribs.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 1.1 : 1.25)
          p.hold = -1
          p.t = -i * 0.06
          p.node.scaling.setAll(0.001)
        })
        seals.items.forEach((p, i) => {
          seals.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.3
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        up.fire(tmp.set(at.x, 0.3, at.z), 20)
        burn.fire(tmp.set(at.x, 0.4, at.z), 14)
        cinder.fire(tmp.set(at.x, 2.0, at.z), 14)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flare = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        ribs.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        seals.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      moteT -= dt
      let alive = false
      // costelas: rompem a terra em roda e se CURVAM por cima dele (o topo deita para o centro)
      ribs.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.45
        const z = at.z + Math.cos(ang) * 1.45
        if (first && p.t > 0) {
          fog.fire(tmp.set(x, 0.2, z), 4)
          up.fire(tmp.set(x, 0.3, z), 6)
        }
        const bend = 0.32 * ease(clamp01((p.t - 0.2) / 0.4))
        p.node.position.set(x, -p.size * 0.3 * (1 - ease(clamp01(p.t / 0.35))), z)
        p.node.rotation.set(bend, Math.atan2(at.x - x, at.z - z) + FACE.rib, Math.sin(t * 9 + p.seed * 5) * 0.008 * (1 + flare * 4))
        if (!live) ribs.hide(p)
        else alive = true
      })
      // medalhões em órbita (alturas alternadas), girando no próprio eixo
      seals.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.4 + flare)
        const r = 1.0
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.seal, 0)
        p.inner.rotation.y += dt * (i % 2 ? -4 : 4) * (1 + flare)
        if (!live) seals.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.6, 0.1, at.z + Math.cos(a) * 1.6), 1)
        if (Math.random() < 0.4) burn.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.15, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.3) cinder.fire(tmp.set(at.x + Math.sin(a) * 1.2, H() * 1.7, at.z + Math.cos(a) * 1.2), 1)
      }
      ribs.tick(t, 0.8 + flare * 1.4 + 0.2 * Math.sin(t * 5))
      seals.tick(t, 1.6 + flare + 0.4 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      const u = upT - 0.12
      guard.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
      if (out >= 1) guard.mesh.setEnabled(false)
      floor.mesh.scaling.setAll(H() * 1.8 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.75 + flare * 0.25) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.8
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      ribs.stop()
      seals.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      ribs.dispose()
      seals.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Fogo Sem Nome ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas, 17/12): ergue a mão (RCast) com um pentagrama PEQUENO colado
// nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: pentagrama embaixo dos pés
// DELE, seis mãos de sombra rompem em roda e se fecham por cima dele, o SENHOR-SOMBRA encapuzado de chifres sobe
// do chão atrás dele, abre o olho violeta e ruge fogo; chamas violeta explodem nele no ritmo do dano em parcelas;
// quatro medalhões orbitam o vulto; tela um pouco escura, vento, cinzas e fumaça.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o vulto nasce atrás do alvo (m) */
const BACK = 2.6
const NR = 6

function morkhanUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const lords = new Solids(k, URL.lord, 1, "av-mor-lord", { rim: RIM, rimGain: 3.0, grain: "zp_spark", vein: [4, 7] })
  const hands = new Solids(k, URL.hand, NR, "av-mor-uhand", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [2.4, 4.6] })
  const seals = new Solids(k, URL.seal, 4, "av-mor-useal", { rim: MAGENTA, rimGain: 1.3, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const hTex = sigilTex(scene, "av-mor-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-mor-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-mor-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-mor-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const floor = sigilFloor(k, "ufloor", 1024, MAGENTA, "octagram")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-mor-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? MAGENTA : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const chips = shards(k, "chips", 60, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#f3e0ff", to: "#3a0a7a", size: [0.12, 0.4], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#f3e0ff", to: "#3a0a7a", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const burn = flame(k, "flame", 220)
  const cinder = ash(k, "ash", 80)
  const gusts = new Gusts(k, "av-mor-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let roar = false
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
    const g = lords.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.2
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    // seis mãos em roda (a da frente fica de fora: tampava a câmera)
    hands.items.forEach((c, i) => {
      hands.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.5, 0, at.z + Math.cos(ang) * 1.5)
      c.size = H() * (1.2 + (i % 2) * 0.25)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.06
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    seals.items.forEach((r, i) => {
      seals.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.36
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    burn.fire(tmp.set(at.x, 0.3, at.z), 40)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    chips.fire(tmp.set(at.x, 0.4, at.z), 30)
    cinder.fire(tmp.set(at.x, 2.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.5)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([lords.ready, hands.ready, seals.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // o pentagrama do chão nasce BEM embaixo dos pés do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        roar = false
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        floorSigil.mesh.position.set(at.x, 0.06, at.z)
        floorSigil.mesh.setEnabled(false)
        floor.mesh.setEnabled(false)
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
        floorSigil.mesh.scaling.setAll(H() * 1.35)
        floorSigil.mesh.rotation.y = -rt * 0.6
        floorSigil.m.set(t, fu, 0.9 * (1 - out), out)
        if (floor.mesh.isEnabled()) {
          floor.mesh.scaling.setAll(H() * (1.5 + 1.8 * ease(clamp01((rt - 0.85) / 0.4))))
          floor.mesh.rotation.y += dt * 1.0
          floor.m.set(t, fu, 0.7 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // mãos: rompem em roda e se FECHAM por cima dele, agarrando no ritmo
      hands.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        if (p.t > 0 && p.t - dt <= 0) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
        }
        const close = ease(clamp01((p.t - 0.3) / 0.4))
        reachHand(p, at.x, at.z, 0.2 + 0.4 * close, close * (0.7 + 0.3 * Math.sin(t * 8 + p.seed * 4)), t)
        if (!live) hands.hide(p)
        else alive = true
      })
      // fogo sem nome: chamas violeta explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.3 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 16)
          glow.fire(tmp, 8)
          chips.fire(tmp, 4)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o senhor-sombra: sobe do chão atrás do alvo, balança e, a 1,2 s, abre o olho e ruge fogo violeta
      for (const p of lords.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          cinder.fire(tmp.set(q.base.x, q.size * 0.7, q.base.z), 16)
        })
        const sway = Math.sin(Math.max(0, p.t - 0.5) * 1.6) * 0.14 * ease(clamp01((p.t - 0.5) / 0.4))
        const lean = 0.14 * Math.sin(Math.PI * clamp01((p.t - 1.1) / 0.7))
        p.node.rotation.set(lean, p.yaw + FACE.lord + sway * 0.6, sway * 0.25)
        const ex = p.base.x + Math.sin(p.yaw) * p.size * 0.22
        const ez = p.base.z + Math.cos(p.yaw) * p.size * 0.22
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.03, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.04
          burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.6, p.size * 0.45, p.base.z), 1)
          if (Math.random() < 0.3) cinder.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.9, p.base.z), 1)
        }
        if (!roar && p.t > 1.2) {
          roar = true
          glow.fire(tmp.set(ex, p.size * 0.6, ez), 60)
          burn.fire(tmp.set(ex, p.size * 0.55, ez), 40)
          cinder.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.3)
        }
        if (!live) lords.hide(p)
        else alive = true
      }
      // medalhões: orbitam o vulto em alturas diferentes, girando no próprio eixo
      seals.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.4 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.6 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.seal, 0)
        p.inner.rotation.y += dt * 5 * p.roll
        if (!live) seals.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.08
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.2 + i * 0.8)
          s.mesh.rotation.set(0.2 * (i ? -1 : 1), facing + v * (i ? -2.4 : 2.8), 0)
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.85 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      if (boom && !gust2 && rt > 1.9) {
        gust2 = true
        gusts.fire(at.x, at.z, 6)
        fog.fire(tmp.set(at.x, 0.3, at.z), 12)
        cinder.fire(tmp.set(at.x, 2.5, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      lords.tick(t, 2.4 + 0.6 * Math.sin(t * 5))
      hands.tick(t, 1.0 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      seals.tick(t, 1.5 + 0.5 * Math.sin(t * 7))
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
      floor.mesh.setEnabled(false)
      lords.stop()
      hands.stop()
      seals.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      lords.dispose()
      hands.dispose()
      seals.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Morkhan: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function morkhanKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: morkhanSlash }
  if (s.dash) s.dash = { ...s.dash, fx: morkhanDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: morkhanShield }
  if (s.ult) s.ult = { ...s.ult, fx: morkhanUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** O deus Morkhan (registry.ts tira o "_jovem"): jovem e adulto. */
export const MORKHAN_SHOW_BODIES = ["morkhan"]
