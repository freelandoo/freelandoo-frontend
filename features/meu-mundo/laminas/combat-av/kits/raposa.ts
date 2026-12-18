// features/meu-mundo/laminas/combat-av/kits/raposa.ts — Show na luta da RAPOSA da classe base (raposa/raposa_f,
// jovem e adulto).
//
// Ordem do Alex (17/12): depois de vampiro, Brasa e Rochedo, "as 3 raposas" — a base primeiro, o mesmo esqueminha.
// Identidade (signatures.ts raposa: família ember, "Nove Caudas", fogo de raposa laranja/dourado, cajado): peças
// próprias do Tripo (nº 71–75) em bronze e âmbar com runas douradas acesas — cauda de raposa com ponta de chama,
// cabeça de kitsune com coroa de chamas, raposinha-espírito saltando, lanterna de pedra (tōrō) com fogo e a joia de
// fogo (hoshi no tama). Fora do vampiro (lua/rosa/vinha), do Brasa (garra/diabrete/placa/crânio/roda) e do Rochedo
// (martelo/coluna/asa/runa/cristal). Motor comum em show-motor.ts.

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
  tail: `${SHOW_TRIPO}raposa-cauda-34ce19.glb`,
  head: `${SHOW_TRIPO}raposa-cabeca-4090e5.glb`,
  fox: `${SHOW_TRIPO}raposa-raposinha-2569b7.glb`,
  lantern: `${SHOW_TRIPO}raposa-lanterna-25e56e.glb`,
  jewel: `${SHOW_TRIPO}raposa-joia-b1bbc7.glb`,
}

// raposa.pal: #2a0a02 #d9420a #ffa21f #ffe14d #fff6d8 — fogo de raposa laranja; o dourado das runas nos arcos
const RAMP: Ramp = ["#2a0a02", "#d9420a", "#ffb030"]
const RIM: Ramp = ["#3a1004", "#ff7a1a", "#ffe28a"]
const GOLD: Ramp = ["#2a1a04", "#c88a1a", "#fff0b0"]
const DUST: Tone = { grain: "fx_flame", hi: "#ffc56b", lo: "#3a1206", smokeHi: "#3a2c26", smokeLo: "#120a08" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * na folha do Blender das peças da raposa.
 */
// a cabeça olha para +X do arquivo (como o crânio do Brasa); raposinha e lanterna para +Z
const FACE = { tail: 0, head: -Math.PI / 2, fox: 0, lantern: 0 }
const ARC_PITCH = -1.1
/** quanto a cauda engorda no Corte e no leque do Escudo */
const TAIL_FAT = 1.8

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Brasas de raposa (sobem leves, quase sem cair). */
function embers(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("fx_flame"), cap, from: "#ffe08a", to: "#5a1404", size: [0.08, 0.26], life: [0.5, 1.2], speed: [0.8, 2.6], gravity: -1.2, up: true, spin: 2, stretch: true }))
}
/** Círculo de fogo no chão (o vórtice da raposa, girando). */
function fireFloor(k: Kit, name: string, size: number, ramp: Ramp = RAMP) {
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, size), "radial", ramp, { tex: k.tex("zp_vortex"), noise: 0.35, gain: 1.25, ring: 0.05 }, null)
}

// ─────────────────────────── CORTE: Rabo de Fogo ───────────────────────────
// O cajado solta dois arcos (laranja e dourado) e uma joia de fogo voa girando na linha do golpe. No alvo, uma
// CAUDA de raposa gigante brota do chão 1 m atrás dele e chicoteia de um lado para o outro, deixando um arco de
// fogo; círculo de fogo no chão, brasas e pressão de ar. A cauda fica ~1,1 s e afunda.

function raposaSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-rap-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-rap-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? GOLD : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-rap-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const whip = k.part(taperArc(scene, "av-rap-whip", 1.9, 3.0, 0.05, 1.2), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-2.4, 0], noise: 0.45, taper: 0.06, gain: 1.7 }, null)
  const jewels = new Solids(k, URL.jewel, 1, "av-rap-sjewel", { rim: RIM, grain: "fx_flame", vein: [2.2, 4], spiral: true })
  const tails = new Solids(k, URL.tail, 1, "av-rap-stail", { rim: RIM, rimGain: 1.6, grain: "fx_flame", vein: [2.4, 4.6] })
  const floor = fireFloor(k, "sfloor", 1)
  const chips = shards(k, "chips", 40, DUST)
  const fog = smoke(k, "fog", 22, 1, DUST)
  const fire = embers(k, "spark", 90)
  const gusts = new Gusts(k, "av-rap-sgust", RIM, DUST, 4)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  let fly: Piece | null = null
  const castHand = new Vector3()
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let floorT = -1
  let whipT = -1
  let flying = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([jewels.ready, tails.ready]),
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
          p.mesh.rotation.set(ARC_PITCH, yaw, i ? 0.35 : -0.25)
          p.mesh.setEnabled(true)
        })
        arcT = 0
        trailT = 0
        trail.mesh.setEnabled(true)
        placeTrail()
        const p = jewels.take()
        p.hold = -1
        p.size = H() * 0.36
        p.spin = 12
        p.base.copyFrom(start)
        fly = p
        flying = true
        fire.fire(start, 12)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          jewels.hide(fly)
          fly = null
        }
        // ao LADO do alvo (atrás dele o Brutamontes tampava): nasce do chão inclinada para fora e varre por cima dele
        const c = tails.take()
        c.base.set(hit.x + Math.cos(yaw) * 1.4, 0, hit.z - Math.sin(yaw) * 1.4)
        c.yaw = yaw
        c.size = H() * 2.1
        c.hold = 1.1
        c.node.position.copyFrom(c.base)
        c.node.scaling.setAll(0.001)
        whipT = 0
        whip.mesh.setEnabled(true)
        whip.mesh.position.set(hit.x, 0.3, hit.z)
        whip.mesh.rotation.set(-Math.PI / 2 + 0.2, yaw + Math.PI, 0)
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.05, hit.z)
        chips.fire(tmp.set(c.base.x, 0.4, c.base.z), 30)
        fog.fire(tmp.set(c.base.x, 0.2, c.base.z), 8)
        fire.fire(tmp.set(hit.x, 0.5, hit.z), 30)
        gusts.fire(hit.x, hit.z, 4.2)
        ctx.shake(0.3)
        ctx.hitStop(0.04)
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
      for (const p of jewels.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.2, head.y - p.size * 0.5), head.z)
        p.inner.rotation.y += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          fire.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      for (const p of tails.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.14, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 6))
        // chicote: nasce inclinada para fora (+x local = lado de fora), varre por cima do alvo (0,1–0,4 s) e
        // balança até afundar. rotation.z > 0 deita a ponta para −x local (para o alvo)
        const sw = backOut(clamp01((p.t - 0.08) / 0.32))
        const roll = -0.9 + sw * 1.45 + Math.sin(p.t * 5) * 0.08 * clamp01(p.t - 0.4)
        p.node.position.copyFrom(p.base)
        // a cauda do arquivo é fina (0,26 × 1): no Corte ela engorda (cauda cheia de raposa)
        p.node.scaling.x *= TAIL_FAT
        p.node.scaling.z *= TAIL_FAT
        p.node.rotation.set(0, p.yaw + FACE.tail, roll)
        const tipOut = -Math.sin(roll) * p.size * 0.8
        if (Math.random() < 0.5) fire.fire(tmp.set(p.base.x + Math.cos(p.yaw) * tipOut, Math.cos(roll) * p.size * 0.8, p.base.z - Math.sin(p.yaw) * tipOut), 1)
        if (!live) tails.hide(p)
        else alive = true
      }
      if (whipT >= 0) {
        whipT += dt
        const u = clamp01((whipT - 0.08) / 0.3)
        const fade = clamp01((whipT - 0.6) / 1.0)
        whip.m.set(t, u, u <= 0 ? 0 : 0.95 * (1 - fade), fade, u * 1.05, 1.6)
        if (fade >= 1) {
          whip.mesh.setEnabled(false)
          whipT = -1
        } else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.3) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.8 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 1.4
        floor.m.set(t, clamp01(floorT / 0.3), 0.9 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      jewels.tick(t, 1.4 + 0.4 * Math.sin(t * 8))
      tails.tick(t, 1.3 + 0.5 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = whipT = -1
      floor.mesh.setEnabled(false)
      whip.mesh.setEnabled(false)
      jewels.stop()
      tails.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      jewels.dispose()
      tails.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Salto da Raposa ───────────────────────────
// Enquanto ela avança, raposinhas-espírito de âmbar brotam do chão pelo caminho (lados alternados), olhando para
// o adversário, com rastro de fogo. Na chegada elas SALTAM uma a uma em arco sobre ele (no ritmo do dano em
// parcelas: drip) e estouram em brasas.

function raposaDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-rap-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NF = 5
  const foxes = new Solids(k, URL.fox, NF, "av-rap-dfox", { rim: RIM, rimGain: 2.0, grain: "fx_flame", vein: [3.2, 5.6] })
  const trail = k.part(taperStrip(scene, "av-rap-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const wake = k.part(taperStrip(scene, "av-rap-wake", 0.02, 1.0), "ribbon", GOLD, { tex: k.tex("fx_flame", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-rap-dgust", RIM, DUST, 8)
  const motes = embers(k, "motes", 130)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 40, DUST)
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
  /** saltos sobre o adversário: quantas já saltaram e o relógio delas (mesmo ritmo do drip) */
  let volley = -1
  let volleyN = 0
  /** cada raposinha: de onde salta e quando (−1 = parada no chão) */
  const leap = new Map<Piece, { from: Vector3; t: number }>()

  const face = (p: Piece) => {
    const tx = foeOn ? foe.x : at.x + Math.sin(yaw) * 3
    const tz = foeOn ? foe.z : at.z + Math.cos(yaw) * 3
    return Math.atan2(tx - p.base.x, tz - p.base.z)
  }

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
    wake.mesh.position.set(start.x, H() * 0.55, start.z)
    wake.mesh.rotation.set(0, yaw, Math.PI / 2)
    wake.mesh.scaling.set(1, 1, len)
    while (dropped < NF && len > 0.3 + dropped * 0.9) {
      const d = 0.3 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      const p = foxes.take()
      p.base.set(start.x + fx * d + fz * side * 1.0, 0, start.z + fz * d - fx * side * 1.0)
      p.yaw = yaw
      p.roll = side
      p.size = H() * 0.75
      p.hold = -1
      p.node.position.copyFrom(p.base)
      p.node.scaling.setAll(0.001)
      side = -side
      dropped++
      fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
      motes.fire(tmp.set(p.base.x, 0.4, p.base.z), 6)
      gusts.fire(p.base.x, p.base.z, 2.0)
    }
  }

  const jump = (p: Piece) => {
    leap.set(p, { from: p.base.clone(), t: 0 })
    motes.fire(tmp.set(p.base.x, 0.4, p.base.z), 8)
  }

  return {
    ready: foxes.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        dropped = 0
        side = 1
        leap.clear()
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        trail.mesh.setEnabled(true)
        wake.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.4)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // se ela parou antes de largar todas, as que faltam brotam em volta do adversário
        while (dropped < NF && foeOn) {
          const p = foxes.take()
          const ang = yaw + Math.PI + (dropped - 2) * 0.7
          p.base.set(foe.x + Math.sin(ang) * 2.4, 0, foe.z + Math.cos(ang) * 2.4)
          p.size = H() * 0.75
          p.hold = -1
          p.node.position.copyFrom(p.base)
          p.node.scaling.setAll(0.001)
          dropped++
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        } else for (const p of foxes.items) if (p.on) p.hold = p.t + 0.3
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
          fog.fire(tmp.set(at.x, 0.25, at.z), 2)
          motes.fire(tmp.set(at.x, 0.4, at.z), 2)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.95 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.6 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !foxes.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as raposinhas saltam UMA A UMA (espera 0,75 s, a cada 0,12 s: o ritmo do drip); voo 0,28 s
      if (volley >= 0) {
        volley += dt
        const idle = foxes.items.filter((p) => p.on && !leap.has(p))
        while (idle.length && volley >= 0.47 + volleyN * 0.12) {
          jump(idle.shift()!)
          volleyN++
        }
        if (!idle.length) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of foxes.items) {
        if (!p.on) continue
        const lp = leap.get(p)
        if (lp) {
          lp.t += dt
          const u = clamp01(lp.t / 0.28)
          const x = lp.from.x + (foe.x - lp.from.x) * u
          const z = lp.from.z + (foe.z - lp.from.z) * u
          const y = Math.sin(u * Math.PI) * H() * 0.9 + u * H() * 0.35
          p.node.position.set(x, y, z)
          p.node.rotation.set(-0.6 + u * 1.1, Math.atan2(foe.x - lp.from.x, foe.z - lp.from.z) + FACE.fox, 0)
          if (Math.random() < 0.7) motes.fire(tmp.set(x, y + p.size * 0.4, z), 1)
          if (u >= 1) {
            motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 18)
            chips.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
            fog.fire(tmp.set(foe.x, H() * 0.4, foe.z), 3)
            gusts.fire(foe.x, foe.z, 2.4)
            ctx.shake(0.1)
            leap.delete(p)
            foxes.hide(p)
            continue
          }
          alive = true
          continue
        }
        const live = grow(p, dt, 0.18, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        p.node.position.set(p.base.x, Math.abs(Math.sin(t * 6 + p.seed * 6)) * 0.05, p.base.z)
        p.node.rotation.set(0, face(p) + FACE.fox, 0)
        if (!live) foxes.hide(p)
        else alive = true
      }
      foxes.tick(t, 1.6 + 0.5 * Math.sin(t * 7))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      leap.clear()
      gusts.stop()
      foxes.stop()
      k.stop()
    },
    dispose() {
      foxes.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Círculo de Brasas ───────────────────────────
// Seis lanternas de pedra com fogo SOBEM do chão em roda em volta dela, girando devagar; atrás dela três caudas de
// raposa se abrem em leque (as caudas da raposa); três joias de fogo orbitam na altura do peito com espirais;
// arcos de proteção laranja/dourado finos→grossos e círculo de fogo no chão. Golpe recebido: tudo acende.

function raposaShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-rap-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NL = 6
  const lanterns = new Solids(k, URL.lantern, NL, "av-rap-hlant", { rim: RIM, rimGain: 1.0, grain: "fx_flame", vein: [2.2, 4.2] })
  // a cauda é quase toda fogo claro: rim baixo para o leque atrás dela não virar uma bola de luz
  const tails = new Solids(k, URL.tail, 3, "av-rap-htail", { rim: RIM, rimGain: 0.7, grain: "fx_flame", vein: [0.8, 1.6] })
  const jewels = new Solids(k, URL.jewel, 3, "av-rap-hjewel", { rim: GOLD, rimGain: 1.4, grain: "fx_flame", vein: [2.4, 4.4], spiral: true })
  const guard = [0, 1].map((i) => k.part(taperArc(scene, `av-rap-guard-${i}`, 1.95 + i * 0.25, 2.4, 0.04, 0.6), "ribbon", i ? GOLD : RAMP, { tex: k.tex("fx_flame", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const floor = fireFloor(k, "hfloor", 5.0)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = embers(k, "up", 100)
  const gusts = new Gusts(k, "av-rap-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flare = 0
  let moteT = 0

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.forEach((p, i) => {
      p.mesh.position.set(at.x, 0.2 + i * 0.15, at.z)
      p.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI + (i ? 0.18 : -0.12), 0)
    })
  }

  return {
    ready: Promise.all([lanterns.ready, tails.ready, jewels.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        lanterns.items.forEach((p, i) => {
          lanterns.use(p)
          p.yaw = facing + (i / NL) * Math.PI * 2 + Math.PI / NL
          p.size = H() * 0.62
          p.hold = -1
          p.t = -i * 0.06
          p.node.scaling.setAll(0.001)
        })
        tails.items.forEach((p, i) => {
          tails.use(p)
          p.roll = i - 1
          p.size = H() * 0.95
          p.hold = -1
          p.t = -0.15 - Math.abs(i - 1) * 0.08
          p.node.scaling.setAll(0.001)
        })
        jewels.items.forEach((p, i) => {
          jewels.use(p)
          p.yaw = (i / 3) * Math.PI * 2
          p.size = H() * 0.22
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        for (const p of guard) p.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        up.fire(tmp.set(at.x, 0.3, at.z), 24)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flare = 1
        up.fire(a.at, 16)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        lanterns.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        tails.items.forEach((p, i) => (p.hold = p.t - 0.3 + 0.9 + i * 0.05))
        jewels.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      lanterns.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.28, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = p.yaw + upT * 0.4
        p.node.position.set(at.x + Math.sin(ang) * 1.7, Math.sin(t * 2 + i) * 0.03, at.z + Math.cos(ang) * 1.7)
        // a janela do fogo virada para ela
        p.node.rotation.set(0, ang + Math.PI + FACE.lantern, 0)
        if (Math.random() < 0.25) up.fire(tmp.set(p.node.position.x, p.size * 0.75, p.node.position.z), 1)
        if (!live) lanterns.hide(p)
        else alive = true
      })
      // leque de caudas atrás dela (abre 0,3 s e balança)
      tails.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.3)
        const open = ease(clamp01(p.t / 0.4))
        p.node.position.set(at.x - Math.sin(facing) * 0.6, 0, at.z - Math.cos(facing) * 0.6)
        // rotation.y = facing: o x local fica de lado, e o z inclina a cauda para o lado (leque)
        p.node.rotation.set(0, facing + FACE.tail, p.roll * (0.2 + 0.75 * open) + Math.sin(t * 3 + p.seed * 5) * 0.06)
        if (!live) tails.hide(p)
        else alive = true
      })
      jewels.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw - upT * 1.6
        p.node.position.set(at.x + Math.sin(ang) * 1.05, H() * 0.5 + Math.sin(t * 3 + p.seed * 6) * 0.12, at.z + Math.cos(ang) * 1.05)
        p.inner.rotation.y += dt * 4
        if (!live) jewels.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.035
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 2)
      }
      lanterns.tick(t, 1.2 + flare * 1.4 + 0.25 * Math.sin(t * 7))
      tails.tick(t, 0.7 + flare * 1.0 + 0.15 * Math.sin(t * 5))
      jewels.tick(t, 1.4 + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      guard.forEach((p, i) => {
        const u = upT - 0.12 - i * 0.08
        p.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
        p.mesh.rotation.y += dt * (i ? -0.25 : 0.2)
        if (out >= 1) p.mesh.setEnabled(false)
      })
      floor.m.set(t, clamp01(upT / 0.5), 0.8 * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.6
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      lanterns.stop()
      tails.stop()
      jewels.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      lanterns.dispose()
      tails.dispose()
      jewels.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Coroa de Brasas ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo, 17/12): ergue a mão (RCast) com um pentagrama PEQUENO colado nela,
// girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: pentagrama embaixo dos pés DELE,
// oito caudas de fogo brotam em roda e se curvam para dentro (a coroa de brasas), a CABEÇA de kitsune gigante
// sobe do chão atrás dele e gira, cinco joias de fogo orbitam; tela um pouco escura, vento e fumaça; o dano sobe
// em parcelas.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto a cabeça nasce atrás do alvo (m) */
const BACK = 2.4

function raposaUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-rap-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  // o bronze da cabeça é escuro: a borda de fogo acende mais que nas outras peças
  const heads = new Solids(k, URL.head, 1, "av-rap-head", { rim: RIM, rimGain: 3.0, grain: "fx_flame", vein: [4, 7] })
  const tails = new Solids(k, URL.tail, 8, "av-rap-utail", { rim: RIM, rimGain: 1.0, grain: "fx_flame", vein: [2.2, 4.2] })
  const jewels = new Solids(k, URL.jewel, 5, "av-rap-ujewel", { rim: GOLD, rimGain: 1.5, grain: "fx_flame", vein: [2.4, 4.4], spiral: true })
  const hTex = sigilTex(scene, "av-rap-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-rap-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-rap-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-rap-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const floor = fireFloor(k, "ufloor", 1)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-rap-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? GOLD : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("fx_flame"), cap: 160, from: "#ffe6a0", to: "#5a1404", size: [0.15, 0.45], life: [0.6, 1.3], speed: [1.5, 4.5], gravity: -1.0, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("fx_flame"), cap: 40, from: "#ffe08a", to: "#5a1404", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const gusts = new Gusts(k, "av-rap-ugust", RIM, DUST, 3)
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

  const ringPos = (i: number, n: number, r: number, spin = 0) => {
    const ang = facing + (i / n) * Math.PI * 2 + spin
    return new Vector3(at.x + Math.sin(ang) * r, 0, at.z + Math.cos(ang) * r)
  }
  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.22
    hand.z += Math.cos(facing) * 0.22
    return hand
  }

  const fire = () => {
    boom = true
    const g = heads.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, olhando para quem lançou
    // o Brutamontes é enorme: a 1,5 m e 2,1× a cabeça sumia atrás dele
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.8
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    tails.items.forEach((c, i) => {
      tails.use(c)
      c.base.copyFrom(ringPos(i, 8, 2.6, 0.39))
      c.yaw = Math.atan2(at.x - c.base.x, at.z - c.base.z)
      c.size = H() * (0.8 + (i % 2) * 0.2)
      c.hold = 1.9 + i * 0.04
      c.t = -0.05 - i * 0.04
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    jewels.items.forEach((r, i) => {
      jewels.use(r)
      r.yaw = (i / 5) * Math.PI * 2
      r.size = H() * 0.36
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.5)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([heads.ready, tails.ready, jewels.ready]),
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
          floor.mesh.scaling.setAll(H() * (1.5 + 1.6 * ease(clamp01((rt - 0.85) / 0.4))))
          floor.mesh.rotation.y += dt * 1.2
          floor.m.set(t, fu, 0.85 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // caudas: brotam em roda e se curvam para DENTRO (a coroa de brasas fechando sobre ele)
      tails.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        const lean = ease(clamp01((p.t - 0.1) / 0.4)) * 0.35
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(lean, p.yaw + FACE.tail, Math.sin(t * 6 + p.seed * 5) * 0.06)
        if (Math.random() < 0.2) glow.fire(tmp.set(p.base.x, p.size * 0.8, p.base.z), 1)
        if (!live) tails.hide(p)
        else alive = true
      })
      // cabeça de kitsune: sobe do chão atrás do alvo, passa do tamanho e GIRA; solta brasas para o alto
      for (const p of heads.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const turn = Math.max(0, p.t - 0.6) * 2.4 * ease(clamp01((p.t - 0.6) / 0.4))
        p.node.rotation.set(0, p.yaw + FACE.head + turn, 0)
        // sobe do chão (a base do busto fica um pouco enterrada)
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.08 + Math.sin(t * 2.2) * 0.06, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.3) {
          puff = 0.03
          glow.fire(tmp.set(p.base.x, p.size * 0.85, p.base.z), 3)
        }
        if (!roar && p.t > 1.2) {
          roar = true
          glow.fire(tmp.set(p.base.x, p.size * 0.5, p.base.z), 50)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.3)
        }
        if (!live) heads.hide(p)
        else alive = true
      }
      // joias de fogo: orbitam a cabeça em alturas diferentes, girando no próprio eixo
      jewels.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.5 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.5 + (i % 3) * 0.4) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.inner.rotation.y += dt * 5
        if (!live) jewels.hide(p)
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
      }
      if (gusts.step(t, dt)) alive = true
      heads.tick(t, 2.4 + 0.6 * Math.sin(t * 5))
      tails.tick(t, 1.2 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      jewels.tick(t, 1.6 + 0.5 * Math.sin(t * 7))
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
      heads.stop()
      tails.stop()
      jewels.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      heads.dispose()
      tails.dispose()
      jewels.dispose()
      k.dispose()
    },
  }
}

/** Ficha da raposa base: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function raposaKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: raposaSlash }
  if (s.dash) s.dash = { ...s.dash, fx: raposaDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: raposaShield }
  if (s.ult) s.ult = { ...s.ult, fx: raposaUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "fx_flame", "zp_vortex"])] }
}

/** A raposa da classe base (registry.ts tira o "_jovem"): menino e menina, jovem e adulto. */
export const RAPOSA_SHOW_BODIES = ["raposa", "raposa_f", "raposa_adulto", "raposa_adulta"]
