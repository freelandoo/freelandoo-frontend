// features/meu-mundo/laminas/combat-av/kits/aurion.ts — Show na luta do deus AURION (jovem e adulto).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → os demais. Identidade (signatures.ts
// aurion: família solar, sol nas costas, cristais que sobem, invocação que CAI do céu; nomes "Sentença Solar",
// "Lâmina do Meio-Dia", "Passo do Invicto", "Égide de Mármore"; recipes.ts "Lanças do Sol"): peças próprias do Tripo
// (nº 93–97) de mármore e ouro com runas DOURADAS acesas — o espadão do sol (ponta para baixo), a lança de luz, o
// escudo-torre de mármore com o sol em relevo, o busto colossal do deus-juiz com a coroa de raios e o disco do sol.
// Tudo CAI do céu e crava (o Morkhan rompe do chão). Fora do vampiro (lua/rosa/vinha), do Brasa, do Rochedo, das 3
// raposas, da Bruxa e do Morkhan (foice/mão/costela/vulto/medalhão). Ouro: brilho contido (nada de branco estourado).
// Motor comum em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh } from "../geo"
import { Burst } from "../parts"
import type { SigilId } from "../special/sigils"
import { Gusts, SHOW_TRIPO, Solids, backOut, clamp01, ease, grow, shards, sigilTex, smoke, taperArc, taperStrip, type Piece, type Tone } from "./show-motor"

const URL = {
  sword: `${SHOW_TRIPO}aurion-espada-f39870.glb`,
  spear: `${SHOW_TRIPO}aurion-lanca-616655.glb`,
  shield: `${SHOW_TRIPO}aurion-escudo-5b7014.glb`,
  judge: `${SHOW_TRIPO}aurion-juiz-f0d166.glb`,
  sun: `${SHOW_TRIPO}aurion-sol-9ee87b.glb`,
}

// aurion.pal: #2c1a02 #d68a12 #ffd24d #fff0a8 #fffdf0 — o ouro do meio-dia; o topo das rampas fica em creme (sem
// branco puro: o ouro estoura fácil)
const RAMP: Ramp = ["#2c1a02", "#e09a1a", "#ffe9a8"]
const RIM: Ramp = ["#3a2204", "#ffb21e", "#fff0b8"]
const AMBER: Ramp = ["#2a0c02", "#ff7a1a", "#ffd9a8"]
const DUST: Tone = { grain: "zp_spark", hi: "#ffe2a0", lo: "#3a2408", smokeHi: "#8a7458", smokeLo: "#2a2016" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * pelas 4 vistas no Blender e no jogo.
 */
// todas olham para +X do arquivo (a cara do escudo, do juiz e do sol, o disco da guarda da espada); no Babylon o +X do
// glTF vira −X, então +π/2 as vira para o yaw pedido (conferido no jogo: com −π/2 o escudo olhou para DENTRO). O escudo
// fica com −π/2 de propósito: a câmera do escudo está atrás dele, e assim ela vê o sol em relevo, não o verso liso.
// A espada já vem de ponta para BAIXO, a lança de ponta para CIMA (vira ao cair).
const FACE = { sword: Math.PI / 2, spear: Math.PI / 2, shield: -Math.PI / 2, judge: Math.PI / 2, sun: Math.PI / 2 }
/** peças que saem do arquivo de ponta para CIMA e precisam virar para cair cravando (giro no eixo do meio) */
const FLIP = { sword: 0, spear: Math.PI }

/** inclinação (rotation.z) que deita o TOPO de uma lâmina cravada para o lado da cara (+X): o centro da gaiola */
const LEAN_IN = 0.3

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas douradas (voam e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#fff0b8", to: "#7a3a04", size: [0.06, 0.18], life: [0.35, 0.9], speed: [2, 6], gravity: -7, up: true, spin: 3, stretch: true }))
}
/** Clarão solar: luz que SOBE devagar (o calor do meio-dia). */
function flare(k: Kit, name: string, cap = 140) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffe2a0", to: "#8a3a06", size: [0.14, 0.42], life: [0.4, 1.0], speed: [0.6, 2.2], gravity: 3.0, up: true, spin: 2 }))
}
/** Pó de ouro caindo devagar. */
function gilt(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffe8b0", to: "#5a3a0a", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.2], gravity: -0.8, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: SigilId = "sun") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.15, gain: 1.1, ring: 0.04 }, null)
}
/**
 * Lâmina que CAI do céu e crava (ponta para baixo): de `from` m de altura até enterrar um pouco, em `fall` s
 * (acelerando). Devolve true no quadro em que crava.
 */
function drop(p: Piece, dt: number, from: number, fall: number, flip: number, lean = 0, tilt = 0) {
  const was = p.t - dt
  const u = clamp01(p.t / fall)
  const sink = p.size * 0.14
  const y = p.t < 0 ? from : from * (1 - u * u) - sink * u
  p.node.position.set(p.base.x, y, p.base.z)
  p.inner.rotation.x = flip
  p.node.rotation.set(lean, p.yaw, tilt)
  return was < fall && p.t >= fall
}

// ─────────────────────────── CORTE: Lâmina do Meio-Dia ───────────────────────────
// Da mão saem dois arcos (ouro e âmbar) finos→grossos e o disco do sol voa girando na linha do golpe. No alvo, o
// selo do sol no chão; dois ESPADÕES do sol CAEM do céu DOS LADOS dele e cravam (o corte é de perto: o que fica
// entre ele e o alvo some atrás dele; deuses são grandes, então 2,1 m para os lados), quatro lanças de luz caem
// atrás como chuva, e os espadões se inclinam para ele num X ao meio-dia. Fica ~2 s e afunda.

function aurionSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-aur-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? AMBER : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 0.95 }, null))
  const trail = k.part(taperStrip(scene, "av-aur-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null)
  const flyer = new Solids(k, URL.sun, 1, "av-aur-sfly", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.4], spiral: true })
  const swords = new Solids(k, URL.sword, 2, "av-aur-ssword", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.4, 2.6] })
  const spears = new Solids(k, URL.spear, 4, "av-aur-sspear", { rim: AMBER, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "sun")
  const chips = shards(k, "chips", 50, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const fire = sparks(k, "spark", 120)
  const burn = flare(k, "flare", 100)
  const dust = gilt(k, "gilt", 40)
  const gusts = new Gusts(k, "av-aur-sgust", RIM, DUST, 4)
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
  let crossDone = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, swords.ready, spears.ready]),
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
        p.size = H() * 0.42
        p.spin = 10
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
        crossDone = false
        // os dois espadões: DOS LADOS do alvo, caindo do céu
        swords.items.forEach((p, i) => {
          swords.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.1, 0, hit.z + Math.cos(ang) * 2.1)
          p.size = H() * 2.0
          p.hold = 1.9 + i * 0.05
          p.t = -0.02 - i * 0.07
          p.roll = i ? -1 : 1
          p.yaw = yaw + FACE.sword
          p.node.scaling.setAll(0.001)
          p.node.position.set(p.base.x, H() * 4, p.base.z)
        })
        // lanças de luz atrás e nos cantos de trás
        spears.items.forEach((p, i) => {
          spears.use(p)
          const ang = yaw + [0.55, -0.55, 1.15, -1.15][i]
          p.base.set(hit.x + Math.sin(ang) * 1.9, 0, hit.z + Math.cos(ang) * 1.9)
          p.size = H() * (1.1 + (i % 2) * 0.2)
          p.hold = 1.8 + i * 0.06
          p.t = -0.14 - i * 0.07
          p.roll = (i % 2 ? -1 : 1) * 0.12
          p.yaw = ang + FACE.spear
          p.node.scaling.setAll(0.001)
          p.node.position.set(p.base.x, H() * 4, p.base.z)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.05, hit.z)
        fire.fire(tmp.set(hit.x, 0.6, hit.z), 26)
        burn.fire(tmp.set(hit.x, 0.4, hit.z), 16)
        gusts.fire(hit.x, hit.z, 4.2)
        ctx.shake(0.2)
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
          p.m.set(t, clamp01(u), u < 0 ? 0 : 0.9 * (1 - fade * 0.4), fade, headU, 1.6)
          if (fade >= 1) p.mesh.setEnabled(false)
        })
        if (arcT > 2.2) arcT = -1
        else alive = true
      }
      if (trailT >= 0) {
        if (!flying) trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.3)
        trail.m.set(t, 1, 0.75 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          trail.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      // o disco do sol voa de pé na linha do golpe, girando no próprio eixo
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.5, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw + FACE.sun, 0)
        p.inner.rotation.x += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          burn.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // espadões: caem em 0,22 s, cravam e, a 0,45 s, se inclinam para ele (o X do meio-dia)
      for (const p of swords.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 5))
        const lean = ease(clamp01((p.t - 0.45) / 0.16)) * 0.32
        if (drop(p, dt, H() * 4, 0.22, FLIP.sword, p.roll * lean + Math.sin(t * 7 + p.seed * 5) * 0.015, 0)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 16)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 5)
          fire.fire(tmp.set(p.base.x, 0.4, p.base.z), 12)
          gusts.fire(p.base.x, p.base.z, 2.4)
          ctx.shake(0.2)
        }
        if (!crossDone && p.t > 0.6) {
          crossDone = true
          fire.fire(tmp.set(hit.x, H() * 0.9, hit.z), 26)
          burn.fire(tmp.set(hit.x, H() * 0.6, hit.z), 20)
          dust.fire(tmp.set(hit.x, H() * 1.6, hit.z), 16)
          gusts.fire(hit.x, hit.z, 3.2)
          ctx.shake(0.2)
        }
        if (!live) swords.hide(p)
        else alive = true
      }
      for (const p of spears.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (drop(p, dt, H() * 4, 0.2, FLIP.spear, p.roll, 0)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          fire.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
        }
        if (!live) spears.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.6 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 1.0
        floor.m.set(t, clamp01(floorT / 0.3), 0.85 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.2 + 0.3 * Math.sin(t * 8))
      swords.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      spears.tick(t, 0.8 + 0.25 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      flyer.stop()
      swords.stop()
      spears.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      swords.dispose()
      spears.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Passo do Invicto ───────────────────────────
// Enquanto ele arranca, lanças de luz caem do céu e cravam pelo caminho (lados alternados) — cada passo do invicto
// marcado no chão —, com rastro dourado e âmbar. Na chegada, as do caminho afundam e, uma a uma, no ritmo do dano
// em parcelas (drip), outras lanças CAEM em volta do adversário (atrás e dos lados), inclinadas para ele.

function aurionDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.spear, NV, "av-aur-dpath", { rim: RIM, rimGain: 0.7, grain: "zp_spark", vein: [1.2, 2.2] })
  const hits = new Solids(k, URL.spear, NV, "av-aur-dhit", { rim: AMBER, rimGain: 0.9, grain: "zp_spark", vein: [1.6, 2.8] })
  const trail = k.part(taperStrip(scene, "av-aur-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.0 }, null)
  const wake = k.part(taperStrip(scene, "av-aur-wake", 0.02, 1.0), "ribbon", AMBER, { tex: k.tex("zp_spark", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.7 }, null)
  const gusts = new Gusts(k, "av-aur-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const burn = flare(k, "flare", 200)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const dust = gilt(k, "gilt", 40)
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
      plant(start.x + fx * d + fz * side * 1.0, start.z + fz * d - fx * side * 1.0, side)
      side = -side
    }
  }

  const plant = (x: number, z: number, s: number) => {
    const p = path.take()
    p.base.set(x, 0, z)
    p.size = H() * 1.1
    p.hold = -1
    p.t = 0
    p.roll = s * 0.12
    p.yaw = yaw + FACE.spear
    p.node.position.set(x, H() * 3, z)
    p.node.scaling.setAll(0.001)
    dropped++
  }

  /** uma lança cai em volta dele (atrás e dos lados: na frente tampa a câmera), inclinada para ele */
  const strike = (n: number) => {
    const p = hits.take()
    // yaw aponta dele para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.7, -1.7][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 1.0, 0, foe.z + Math.cos(ang) * 1.0)
    p.size = H() * 1.5
    p.hold = 0.75
    p.t = 0
    // a lança deita para o centro (para ele): o topo vai para fora, a ponta crava junto dele
    p.yaw = ang + Math.PI + FACE.spear
    p.roll = 0
    p.node.position.set(p.base.x, H() * 3, p.base.z)
    p.node.scaling.setAll(0.001)
  }

  return {
    ready: Promise.all([path.ready, hits.ready]),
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
        dust.fire(tmp.set(at.x, 1.8, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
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
        trail.m.set(t, t, 0.9, 0, 1.05, 0)
        wake.m.set(t, t, 0.55, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          burn.fire(tmp.set(at.x, 0.4, at.z), 2)
          motes.fire(tmp.set(at.x, 0.4, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.9 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.55 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !path.any() && !hits.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as lanças do adversário: espera e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.33 + volleyN * 0.12) strike(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of path.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (drop(p, dt, H() * 3, 0.18, FLIP.spear, p.roll, 0)) {
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
          burn.fire(tmp.set(p.base.x, 0.4, p.base.z), 6)
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
          gusts.fire(p.base.x, p.base.z, 2.0)
        }
        if (p.out === 0 && Math.random() < 0.15) burn.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 1)
        if (!live) path.hide(p)
        else alive = true
      }
      for (const p of hits.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (drop(p, dt, H() * 3, 0.16, FLIP.spear, 0, LEAN_IN)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          burn.fire(tmp.set(foe.x, H() * 0.5, foe.z), 12)
          motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
          gusts.fire(foe.x, foe.z, 2.4)
          ctx.shake(0.1)
        }
        if (!live) hits.hide(p)
        else alive = true
      }
      path.tick(t, 0.8 + 0.25 * Math.sin(t * 7))
      hits.tick(t, 1.0 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      gusts.stop()
      path.stop()
      hits.stop()
      k.stop()
    },
    dispose() {
      path.dispose()
      hits.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Égide de Mármore ───────────────────────────
// Quatro escudos-torre de mármore com o sol em relevo sobem do chão em roda (na frente e dos lados: a câmera do
// escudo fica ATRÁS dele), virados para fora — a égide quádrupla; selo do sol no chão, um arco âmbar atrás, três
// discos do sol orbitam girando, pó de ouro em roda. Golpe recebido: tudo acende.

function aurionShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const walls = new Solids(k, URL.shield, NS, "av-aur-hwall", { rim: RIM, rimGain: 0.5, grain: "zp_spark", vein: [1.2, 2.2] })
  const suns = new Solids(k, URL.sun, NG, "av-aur-hsun", { rim: AMBER, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const guard = k.part(taperArc(scene, "av-aur-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", AMBER, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 0.85 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "sun")
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const burn = flare(k, "flare", 80)
  const dust = gilt(k, "gilt", 60)
  const gusts = new Gusts(k, "av-aur-hgust", RIM, DUST, 2)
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
    ready: Promise.all([walls.ready, suns.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        walls.items.forEach((p, i) => {
          walls.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 1.05 : 1.15)
          p.hold = -1
          p.t = -i * 0.07
          p.node.scaling.setAll(0.001)
        })
        suns.items.forEach((p, i) => {
          suns.use(p)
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
        dust.fire(tmp.set(at.x, 2.0, at.z), 14)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flash = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        walls.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        suns.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      // escudos: rompem a terra em roda, de frente para FORA, levemente inclinados para trás
      walls.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.4
        const z = at.z + Math.cos(ang) * 1.4
        if (first && p.t > 0) {
          fog.fire(tmp.set(x, 0.2, z), 4)
          up.fire(tmp.set(x, 0.3, z), 6)
        }
        p.node.position.set(x, -p.size * 0.3 * (1 - ease(clamp01(p.t / 0.35))), z)
        p.node.rotation.set(-0.08, ang + FACE.shield, Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 4))
        if (!live) walls.hide(p)
        else alive = true
      })
      // discos do sol em órbita (alturas alternadas), girando no próprio eixo
      suns.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.4 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.sun, 0)
        p.inner.rotation.x += dt * (i % 2 ? -3 : 3) * (1 + flash)
        if (!live) suns.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.6, 0.1, at.z + Math.cos(a) * 1.6), 1)
        if (Math.random() < 0.4) burn.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.15, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.3) dust.fire(tmp.set(at.x + Math.sin(a) * 1.2, H() * 1.7, at.z + Math.cos(a) * 1.2), 1)
      }
      walls.tick(t, 0.7 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      suns.tick(t, 1.2 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      const u = upT - 0.12
      guard.m.set(t, clamp01(u), u < 0 ? 0 : 0.8 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
      if (out >= 1) guard.mesh.setEnabled(false)
      floor.mesh.scaling.setAll(H() * 1.8 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.7 + flash * 0.2) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.8
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      walls.stop()
      suns.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      walls.dispose()
      suns.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Sentença Solar ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan, 17/12): ergue a mão (RCast) com um selo do sol PEQUENO
// colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: selo do sol embaixo
// dos pés DELE, seis espadões CAEM do céu em roda e cravam inclinados para ele (a gaiola da sentença), o busto do
// DEUS-JUIZ com a coroa de raios sobe do chão atrás dele e, a 1,2 s, dá a sentença: o espadão maior cai e crava
// bem atrás do condenado; clarões dourados explodem nele no ritmo do dano em parcelas; quatro discos do sol orbitam
// o juiz; tela um pouco escura, vento, pó de ouro e poeira.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o juiz nasce atrás do alvo (m) */
const BACK = 3.0
const NR = 6

function aurionUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const judges = new Solids(k, URL.judge, 1, "av-aur-judge", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [1.6, 2.8] })
  const swords = new Solids(k, URL.sword, NR + 1, "av-aur-usword", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6] })
  const suns = new Solids(k, URL.sun, 4, "av-aur-usun", { rim: AMBER, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const hTex = sigilTex(scene, "av-aur-hsig", tier === "low" ? 256 : 512, "sun")
  const fTex = sigilTex(scene, "av-aur-fsig", tier === "low" ? 512 : 1024, "sun")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-aur-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 1.6, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-aur-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.1, ring: 0.04 }, null)
  const floor = sigilFloor(k, "ufloor", 1024, AMBER, "swords")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-aur-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? AMBER : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 0.85 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const chips = shards(k, "chips", 60, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#ffe8b0", to: "#7a3a04", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#fff0b8", to: "#7a3a04", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const burn = flare(k, "flare", 220)
  const dust = gilt(k, "gilt", 80)
  const gusts = new Gusts(k, "av-aur-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let verdict = false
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
    const g = judges.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.6
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    // seis espadões em roda (o da frente fica de fora: tampava a câmera), caindo um a um
    swords.items.forEach((c, i) => {
      if (i >= NR) return
      swords.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.5, 0, at.z + Math.cos(ang) * 1.5)
      c.size = H() * (1.3 + (i % 2) * 0.2)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.08
      // o topo deita para FORA: a lâmina aponta para ele (gaiola)
      c.yaw = ang + Math.PI + FACE.sword
      c.node.position.set(c.base.x, H() * 4, c.base.z)
      c.node.scaling.setAll(0.001)
    })
    suns.items.forEach((r, i) => {
      suns.use(r)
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
    glow.fire(tmp.set(at.x, 0.8, at.z), 40)
    burn.fire(tmp.set(at.x, 0.3, at.z), 30)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    chips.fire(tmp.set(at.x, 0.4, at.z), 30)
    dust.fire(tmp.set(at.x, 2.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.45)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** a sentença: o espadão maior cai e crava bem atrás do condenado */
  const sentence = () => {
    verdict = true
    const c = swords.items[NR]
    swords.use(c)
    c.base.set(at.x + Math.sin(facing) * 0.9, 0, at.z + Math.cos(facing) * 0.9)
    c.size = H() * 2.3
    c.hold = 1.4
    c.t = 0
    c.yaw = facing + FACE.sword
    c.node.position.set(c.base.x, H() * 5, c.base.z)
    c.node.scaling.setAll(0.001)
  }

  return {
    ready: Promise.all([judges.ready, swords.ready, suns.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // o selo do chão nasce BEM embaixo dos pés do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        verdict = false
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
        floorSigil.m.set(t, fu, 0.85 * (1 - out), out)
        if (floor.mesh.isEnabled()) {
          floor.mesh.scaling.setAll(H() * (1.5 + 1.8 * ease(clamp01((rt - 0.85) / 0.4))))
          floor.mesh.rotation.y += dt * 1.0
          floor.m.set(t, fu, 0.65 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // espadões: caem do céu em roda e cravam inclinados para ele; a sentença cai de pé, maior
      swords.items.forEach((p, i) => {
        if (!p.on) return
        const big = i === NR
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        const lean = big ? 0 : LEAN_IN * ease(clamp01(p.t / 0.24))
        if (drop(p, dt, H() * (big ? 5 : 4), big ? 0.26 : 0.22, FLIP.sword, Math.sin(t * 6 + p.seed * 4) * 0.01, lean)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), big ? 30 : 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), big ? 10 : 4)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), big ? 24 : 6)
          if (big) {
            glow.fire(tmp.set(at.x, H() * 0.8, at.z), 40)
            gusts.fire(p.base.x, p.base.z, 5)
            ctx.shake(0.35)
          } else ctx.shake(0.06)
        }
        if (!live) swords.hide(p)
        else alive = true
      })
      // sentença solar: clarões dourados explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.3 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 14)
          glow.fire(tmp, 7)
          chips.fire(tmp, 4)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o deus-juiz: sobe do chão atrás do alvo e, a 1,2 s, dá a sentença (inclina para a frente, a espada cai)
      for (const p of judges.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 30)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          dust.fire(tmp.set(q.base.x, q.size * 0.7, q.base.z), 16)
        })
        const sway = Math.sin(Math.max(0, p.t - 0.5) * 1.4) * 0.08 * ease(clamp01((p.t - 0.5) / 0.4))
        const lean = 0.12 * Math.sin(Math.PI * clamp01((p.t - 1.1) / 0.7))
        p.node.rotation.set(lean, p.yaw + FACE.judge + sway * 0.5, sway * 0.2)
        const ex = p.base.x + Math.sin(p.yaw) * p.size * 0.2
        const ez = p.base.z + Math.cos(p.yaw) * p.size * 0.2
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.03, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.05
          burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.7, p.size * 0.75, p.base.z), 1)
          if (Math.random() < 0.3) dust.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.95, p.base.z), 1)
        }
        if (!verdict && p.t > 1.2) {
          sentence()
          glow.fire(tmp.set(ex, p.size * 0.7, ez), 40)
          dust.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
        }
        if (!live) judges.hide(p)
        else alive = true
      }
      // discos do sol: orbitam o juiz em alturas diferentes, girando no próprio eixo
      suns.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.4 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.6 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.sun, 0)
        p.inner.rotation.x += dt * 4 * p.roll
        if (!live) suns.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.08
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.2 + i * 0.8)
          s.mesh.rotation.set(0.2 * (i ? -1 : 1), facing + v * (i ? -2.4 : 2.8), 0)
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.8 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      if (boom && !gust2 && rt > 1.9) {
        gust2 = true
        gusts.fire(at.x, at.z, 6)
        fog.fire(tmp.set(at.x, 0.3, at.z), 12)
        dust.fire(tmp.set(at.x, 2.5, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      judges.tick(t, 1.6 + 0.4 * Math.sin(t * 5))
      swords.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      suns.tick(t, 1.2 + 0.4 * Math.sin(t * 7))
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
      judges.stop()
      swords.stop()
      suns.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      judges.dispose()
      swords.dispose()
      suns.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Aurion: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function aurionKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: aurionSlash }
  if (s.dash) s.dash = { ...s.dash, fx: aurionDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: aurionShield }
  if (s.ult) s.ult = { ...s.ult, fx: aurionUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** O deus Aurion (registry.ts tira o "_jovem"): jovem e adulto. */
export const AURION_SHOW_BODIES = ["aurion"]
