// features/meu-mundo/laminas/combat-av/kits/manopla.ts — Show na luta da raposa da linha MANOPLA (raposa_manopla e
// raposa_manopla_f, jovem e adulto).
//
// Ordem do Alex (17/12): depois da raposa base, a Manopla, o mesmo esqueminha. Identidade (signatures.ts
// line_manopla: família gear, manoplas de latão com cristal verde → mecha de mão e canhão, atira com as MÃOS,
// engrenagem, tiro largo, gêiser de vapor da caldeira): peças próprias do Tripo (nº 77–81) em latão e bronze com
// cristal e runas VERDES acesas — manopla mecânica gigante, engrenagem com núcleo de cristal, canhão de latão,
// caldeira a vapor monumental e chaminé de vapor com válvula. Fora do vampiro (lua/rosa/vinha), do Brasa
// (garra/diabrete/placa/crânio/roda), do Rochedo (martelo/coluna/asa/runa/cristal) e da raposa base
// (cauda/cabeça/raposinha/lanterna/joia). Motor comum em show-motor.ts.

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
  fist: `${SHOW_TRIPO}manopla-punho-e92f9e.glb`,
  gear: `${SHOW_TRIPO}manopla-engrenagem-d8baa6.glb`,
  cannon: `${SHOW_TRIPO}manopla-canhao-548dcd.glb`,
  boiler: `${SHOW_TRIPO}manopla-caldeira-1b64f7.glb`,
  vent: `${SHOW_TRIPO}manopla-chamine-8d20be.glb`,
}

// line_manopla.pal: #140c02 #8a5a14 #e0a83a #7dff5a #f4ffe8 — energia verde do cristal; o latão nos arcos de fora
const RAMP: Ramp = ["#061a04", "#3fd02a", "#d8ffc0"]
const RIM: Ramp = ["#082806", "#5cff3c", "#eaffd8"]
const BRASS: Ramp = ["#140c02", "#c8901e", "#ffeaa8"]
const DUST: Tone = { grain: "zp_spark", hi: "#c8ff9a", lo: "#2a1a04", smokeHi: "#5a5e52", smokeLo: "#16140e" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * na folha do Blender das peças da Manopla.
 */
// manopla: dedos e runas para −X do arquivo (no gancho do Corte o punho lidera para o alvo); engrenagem fina em X
// (o disco fica no plano YZ: rotation.y = direção já faz rolar como roda, eixo = x local); canhão e bico da chaminé
// inclinam para −Z do arquivo (π: apontam para o alvo)
const FACE = { fist: 0, gear: 0, cannon: Math.PI, boiler: 0, vent: Math.PI }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas verdes do cristal (voam e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#eaffc8", to: "#1a5a08", size: [0.06, 0.2], life: [0.35, 0.9], speed: [2, 6], gravity: -7, up: true, spin: 3, stretch: true }))
}
/** Vapor da caldeira: jato branco-acinzentado que SOBE em coluna (o gêiser da linha). */
function steam(k: Kit, name: string, cap = 60, big = 1) {
  const b = k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.smokeTex(), cap, from: "#e6eee0", to: "#3a4036", size: [0.5 * big, 1.5 * big], life: [0.7, 1.4], speed: [4, 8], gravity: 2.2, smoke: true, up: true, spin: 0.6 }))
  b.ps.direction1.set(-0.18, 1, -0.18)
  b.ps.direction2.set(0.18, 1, 0.18)
  return b
}
/** Círculo de engrenagem no chão (selo "gear", girando). */
function gearFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP) {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, "gear")
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.15, gain: 1.3, ring: 0.04 }, null)
}

// ─────────────────────────── CORTE: Soco-Canhão ───────────────────────────
// Da manopla saem dois arcos (verde e latão) finos→grossos e uma engrenagem voa girando na linha do golpe. No
// alvo, uma MANOPLA mecânica gigante sobe do chão ao lado dele num gancho (uppercut) por cima dele, solta um jato
// de vapor pelo punho; engrenagem de luz no chão, faíscas e pressão de ar. Fica ~1,1 s e afunda.

function manoplaSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-man-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-man-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? BRASS : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-man-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const hook = k.part(taperArc(scene, "av-man-hook", 1.8, 2.6, 0.05, 1.1), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.4, 0], noise: 0.45, taper: 0.06, gain: 1.6 }, null)
  const gears = new Solids(k, URL.gear, 1, "av-man-sgear", { rim: RIM, grain: "zp_spark", vein: [2.2, 4], spiral: true })
  const fists = new Solids(k, URL.fist, 1, "av-man-sfist", { rim: RIM, rimGain: 0.5, grain: "zp_spark", vein: [2.2, 4.2] })
  const floor = gearFloor(k, "sfloor")
  const chips = shards(k, "chips", 40, DUST)
  const fog = smoke(k, "fog", 22, 1, DUST)
  const fire = sparks(k, "spark", 90)
  const jet = steam(k, "jet", 50)
  const gusts = new Gusts(k, "av-man-sgust", RIM, DUST, 4)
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
  let hookT = -1
  let flying = false
  let puff = 0
  let jetted = false
  let p2 = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([gears.ready, fists.ready]),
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
        const p = gears.take()
        p.hold = -1
        p.size = H() * 0.42
        p.spin = 14
        p.base.copyFrom(start)
        fly = p
        flying = true
        fire.fire(start, 14)
        jet.fire(start, 4)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          gears.hide(fly)
          fly = null
        }
        // ao LADO do alvo (atrás dele o Brutamontes tampa): sobe do chão e dá o gancho por cima dele
        const c = fists.take()
        c.base.set(hit.x + Math.cos(yaw) * 2.0, 0, hit.z - Math.sin(yaw) * 2.0)
        c.yaw = yaw
        c.size = H() * 2.5
        c.hold = 2.1
        c.node.position.copyFrom(c.base)
        c.node.scaling.setAll(0.001)
        jetted = false
        p2 = false
        hookT = 0
        hook.mesh.setEnabled(true)
        hook.mesh.position.set(hit.x, 0.3, hit.z)
        hook.mesh.rotation.set(-Math.PI / 2 + 0.2, yaw + Math.PI, 0)
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.05, hit.z)
        chips.fire(tmp.set(c.base.x, 0.4, c.base.z), 30)
        fog.fire(tmp.set(c.base.x, 0.2, c.base.z), 8)
        fire.fire(tmp.set(hit.x, 0.6, hit.z), 30)
        gusts.fire(hit.x, hit.z, 4.2)
        ctx.shake(0.32)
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
      for (const p of gears.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.2, head.y - p.size * 0.5), head.z)
        // a engrenagem voa de pé, rodando como roda na linha do golpe
        p.node.rotation.set(0, yaw + FACE.gear, 0)
        p.inner.rotation.x += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          fire.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      for (const p of fists.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.12, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 6))
        // gancho: nasce inclinada para fora (+x local), sobe varrendo por cima do alvo (0,08–0,36 s) e balança
        // 2 ganchos: o 1º (0,06–0,36 s), volta e repete (1,0–1,3 s), cada um com jato de vapor no punho
        const sw = backOut(clamp01((p.t - 0.06) / 0.3)) - 0.85 * ease(clamp01((p.t - 0.7) / 0.25)) + 0.85 * backOut(clamp01((p.t - 1.0) / 0.3))
        const roll = -0.7 + sw * 1.2 + Math.sin(p.t * 4) * 0.05 * clamp01(p.t - 1.4)
        p.node.position.set(p.base.x, -p.size * 0.35 * (1 - ease(clamp01(p.t / 0.2))), p.base.z)
        p.node.rotation.set(0, p.yaw + FACE.fist, roll)
        if ((!jetted && p.t > 0.34) || (jetted && !p2 && p.t > 1.28)) {
          if (jetted) p2 = true
          jetted = true
          const tip = -Math.sin(roll) * p.size * 0.9
          tmp.set(p.base.x + Math.cos(p.yaw) * tip, Math.cos(roll) * p.size * 0.9, p.base.z - Math.sin(p.yaw) * tip)
          jet.fire(tmp, 16)
          fire.fire(tmp, 24)
          ctx.shake(0.18)
        }
        if (!live) fists.hide(p)
        else alive = true
      }
      if (hookT >= 0) {
        hookT += dt
        const u = clamp01((hookT - 0.06) / 0.3)
        const fade = clamp01((hookT - 0.6) / 1.0)
        hook.m.set(t, u, u <= 0 ? 0 : 0.95 * (1 - fade), fade, u * 1.05, 1.6)
        if (fade >= 1) {
          hook.mesh.setEnabled(false)
          hookT = -1
        } else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.6 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 1.6
        floor.m.set(t, clamp01(floorT / 0.3), 0.9 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      gears.tick(t, 1.4 + 0.4 * Math.sin(t * 8))
      fists.tick(t, 0.8 + 0.3 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = hookT = -1
      floor.mesh.setEnabled(false)
      hook.mesh.setEnabled(false)
      gears.stop()
      fists.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      gears.dispose()
      fists.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Arranque a Vapor ───────────────────────────
// Enquanto ela arranca, chaminés de vapor de latão brotam do chão pelo caminho (lados alternados) soltando jatos
// de vapor, com rastro verde. Na chegada, cada chaminé ESTOURA uma engrenagem girando que voa no adversário, uma a
// uma, no ritmo do dano em parcelas (drip), e estoura em faíscas verdes.

function manoplaDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-man-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const vents = new Solids(k, URL.vent, NV, "av-man-dvent", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [2.6, 4.8] })
  const gears = new Solids(k, URL.gear, NV, "av-man-dgear", { rim: RIM, rimGain: 2.0, grain: "zp_spark", vein: [3, 5.4] })
  const trail = k.part(taperStrip(scene, "av-man-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const wake = k.part(taperStrip(scene, "av-man-wake", 0.02, 1.0), "ribbon", BRASS, { tex: k.tex("zp_spark", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-man-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const jet = steam(k, "jet", 90, 0.9)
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
  let volley = -1
  let volleyN = 0
  /** cada engrenagem em voo: de onde sai (o bico da chaminé) e o relógio dela */
  const shot = new Map<Piece, { from: Vector3; t: number }>()
  /** chaminés que já atiraram */
  const fired = new Set<Piece>()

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
    const p = vents.take()
    p.base.set(x, 0, z)
    p.yaw = yaw
    p.size = H() * 0.85
    p.hold = -1
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    dropped++
    fog.fire(tmp.set(x, 0.2, z), 3)
    motes.fire(tmp.set(x, 0.4, z), 6)
    jet.fire(tmp.set(x, p.size * 0.6, z), 6)
    gusts.fire(x, z, 2.0)
  }

  const shoot = (v: Piece) => {
    fired.add(v)
    const g = gears.take()
    g.size = H() * 0.32
    g.hold = -1
    g.spin = 16
    const from = new Vector3(v.base.x, v.size * 0.95, v.base.z)
    shot.set(g, { from, t: 0 })
    g.node.position.copyFrom(from)
    jet.fire(from, 10)
    motes.fire(from, 10)
    v.hold = v.t + 0.5
  }

  return {
    ready: Promise.all([vents.ready, gears.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        dropped = 0
        side = 1
        shot.clear()
        fired.clear()
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        trail.mesh.setEnabled(true)
        wake.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.4)
        jet.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        jet.fire(tmp.set(at.x, 0.4, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // se ela parou antes de largar todas, as que faltam brotam em volta do adversário
        while (dropped < NV && foeOn) {
          const ang = yaw + Math.PI + (dropped - 2) * 0.7
          sprout(foe.x + Math.sin(ang) * 2.4, foe.z + Math.cos(ang) * 2.4)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        } else for (const p of vents.items) if (p.on) p.hold = p.t + 0.3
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
        if (u >= 1 && !vents.any() && !gears.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as chaminés atiram UMA A UMA (espera 0,75 s, a cada 0,12 s: o ritmo do drip); voo 0,28 s
      if (volley >= 0) {
        volley += dt
        const idle = vents.items.filter((p) => p.on && !fired.has(p))
        while (idle.length && volley >= 0.47 + volleyN * 0.12) {
          shoot(idle.shift()!)
          volleyN++
        }
        if (!idle.length) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of vents.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.18, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        p.node.position.set(p.base.x, Math.abs(Math.sin(t * 9 + p.seed * 6)) * 0.03, p.base.z)
        const tx = foeOn ? foe.x : at.x + Math.sin(yaw) * 3
        const tz = foeOn ? foe.z : at.z + Math.cos(yaw) * 3
        p.node.rotation.set(0, Math.atan2(tx - p.base.x, tz - p.base.z) + FACE.vent, 0)
        // jato de vapor contínuo pelo bico
        if (p.out === 0 && Math.random() < 0.35) jet.fire(tmp.set(p.base.x, p.size * 0.95, p.base.z), 1)
        if (!live) vents.hide(p)
        else alive = true
      }
      for (const p of gears.items) {
        if (!p.on) continue
        const sh = shot.get(p)
        if (!sh) {
          gears.hide(p)
          continue
        }
        sh.t += dt
        const u = clamp01(sh.t / 0.28)
        const s = Math.min(1, sh.t / 0.06) * p.size
        p.node.scaling.set(s, s, s)
        const x = sh.from.x + (foe.x - sh.from.x) * u
        const z = sh.from.z + (foe.z - sh.from.z) * u
        const y = sh.from.y + (H() * 0.5 - sh.from.y) * u + Math.sin(u * Math.PI) * H() * 0.5
        p.node.position.set(x, y - p.size * 0.5, z)
        p.node.rotation.set(0, Math.atan2(foe.x - sh.from.x, foe.z - sh.from.z) + FACE.gear, 0)
        p.inner.rotation.x += dt * p.spin
        if (Math.random() < 0.7) motes.fire(tmp.set(x, y, z), 1)
        if (u >= 1) {
          motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 18)
          chips.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
          jet.fire(tmp.set(foe.x, H() * 0.4, foe.z), 4)
          gusts.fire(foe.x, foe.z, 2.4)
          ctx.shake(0.1)
          shot.delete(p)
          gears.hide(p)
          continue
        }
        alive = true
      }
      vents.tick(t, 1.1 + 0.3 * Math.sin(t * 7))
      gears.tick(t, 1.8 + 0.5 * Math.sin(t * 9))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      shot.clear()
      fired.clear()
      gusts.stop()
      vents.stop()
      gears.stop()
      k.stop()
    },
    dispose() {
      vents.dispose()
      gears.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Manoplas em Cruz ───────────────────────────
// Duas manoplas mecânicas gigantes SOBEM do chão à frente dela e se cruzam em X (a guarda); atrás, uma engrenagem
// grande de pé gira como um halo; três engrenagens pequenas orbitam na altura do peito com espirais; arcos verde e
// latão finos→grossos e a engrenagem de luz no chão. Golpe recebido: tudo acende e solta vapor.

function manoplaShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-man-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const fists = new Solids(k, URL.fist, 2, "av-man-hfist", { rim: RIM, rimGain: 0.6, grain: "zp_spark", vein: [2.4, 4.4] })
  // a engrenagem grande fica DEITADA acima da cabeça (de pé atrás dela virava um clarão na frente da câmera)
  const halo = new Solids(k, URL.gear, 1, "av-man-hhalo", { rim: BRASS, rimGain: 0.5, grain: "zp_spark", vein: [1.4, 2.6] })
  const gears = new Solids(k, URL.gear, 3, "av-man-hgear", { rim: RIM, rimGain: 1.4, grain: "zp_spark", vein: [2.4, 4.4], spiral: true })
  const guard = [0, 1].map((i) => k.part(taperArc(scene, `av-man-guard-${i}`, 1.95 + i * 0.25, 2.4, 0.04, 0.6), "ribbon", i ? BRASS : RAMP, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const floor = gearFloor(k, "hfloor", 512, BRASS)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const jet = steam(k, "jet", 50)
  const gusts = new Gusts(k, "av-man-hgust", RIM, DUST, 2)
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
    floor.mesh.scaling.setAll(H() * 2.0)
    guard.forEach((p, i) => {
      p.mesh.position.set(at.x, 0.2 + i * 0.15, at.z)
      p.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI + (i ? 0.18 : -0.12), 0)
    })
  }

  return {
    ready: Promise.all([fists.ready, halo.ready, gears.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        fists.items.forEach((p, i) => {
          fists.use(p)
          p.roll = i ? 1 : -1
          p.size = H() * 1.4
          p.hold = -1
          p.t = -i * 0.08
          p.node.scaling.setAll(0.001)
        })
        halo.items.forEach((p) => {
          halo.use(p)
          p.size = H() * 0.55
          p.hold = -1
          p.t = -0.2
          p.node.scaling.setAll(0.001)
        })
        gears.items.forEach((p, i) => {
          gears.use(p)
          p.yaw = (i / 3) * Math.PI * 2
          p.size = H() * 0.24
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        for (const p of guard) p.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        up.fire(tmp.set(at.x, 0.3, at.z), 24)
        jet.fire(tmp.set(at.x, 0.3, at.z), 10)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flare = 1
        up.fire(a.at, 16)
        jet.fire(a.at, 6)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        fists.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        halo.items.forEach((p) => (p.hold = p.t - 0.3 + 1.0))
        gears.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      const fx = Math.sin(facing)
      const fz = Math.cos(facing)
      // as duas manoplas: sobem à frente dela, uma de cada lado, e se inclinam uma para a outra até cruzar em X
      fists.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.26, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const cross = ease(clamp01((p.t - 0.15) / 0.35))
        const off = 0.75 * p.roll
        p.node.position.set(at.x + fx * 1.35 + fz * off, Math.sin(t * 2 + p.seed * 5) * 0.02, at.z + fz * 1.35 - fx * off)
        // rotation.z > 0 deita a ponta para −x local: a da direita (+x) deita para dentro com z > 0
        p.node.rotation.set(0, facing + FACE.fist, p.roll * (0.1 + 0.32 * cross) + Math.sin(t * 3 + p.seed * 5) * 0.03)
        if (!live) fists.hide(p)
        else alive = true
      })
      // halo: engrenagem grande de pé atrás dela, girando no próprio eixo
      halo.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.32)
        // deitada (z = π/2: o eixo x local fica de pé) acima da cabeça, girando como uma coroa
        p.node.position.set(at.x, H() * 1.05 + Math.sin(t * 2) * 0.04, at.z)
        p.node.rotation.set(0, facing + FACE.gear, Math.PI / 2)
        p.inner.rotation.x += dt * (0.9 + flare * 3)
        if (!live) halo.hide(p)
        else alive = true
      })
      gears.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw - upT * 1.6
        p.node.position.set(at.x + Math.sin(ang) * 1.15, H() * 0.5 + Math.sin(t * 3 + p.seed * 6) * 0.12, at.z + Math.cos(ang) * 1.15)
        p.node.rotation.set(0, ang + FACE.gear, 0)
        p.inner.rotation.x += dt * 5
        if (!live) gears.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.035
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 2)
        if (Math.random() < 0.15) jet.fire(tmp.set(at.x + fx * 0.95, H() * 0.9, at.z + fz * 0.95), 1)
      }
      fists.tick(t, 0.6 + flare * 1.2 + 0.15 * Math.sin(t * 7))
      halo.tick(t, 0.5 + flare * 0.8 + 0.1 * Math.sin(t * 5))
      gears.tick(t, 1.4 + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      guard.forEach((p, i) => {
        const u = upT - 0.12 - i * 0.08
        p.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
        p.mesh.rotation.y += dt * (i ? -0.25 : 0.2)
        if (out >= 1) p.mesh.setEnabled(false)
      })
      floor.m.set(t, clamp01(upT / 0.5), 0.3 * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.7
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      fists.stop()
      halo.stop()
      gears.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      fists.dispose()
      halo.dispose()
      gears.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Caldeira de Latão ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposa, 17/12): ergue a mão (RCast) com um pentagrama PEQUENO colado nela,
// girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: pentagrama embaixo dos pés DELE,
// quatro chaminés brotam em roda soltando gêiseres de vapor, quatro canhões de latão sobem por fora e disparam
// raios verdes nele, a CALDEIRA monumental sobe do chão atrás dele e gira com a fornalha verde acesa e vapor
// pelas chaminés, cinco engrenagens orbitam; tela um pouco escura, vento e fumaça; o dano sobe em parcelas.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto a caldeira nasce atrás do alvo (m) */
const BACK = 2.6
const NC = 4

function manoplaUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-man-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const boilers = new Solids(k, URL.boiler, 1, "av-man-boiler", { rim: RIM, rimGain: 2.6, grain: "zp_spark", vein: [4, 7] })
  const vents = new Solids(k, URL.vent, 4, "av-man-uvent", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [2.4, 4.4] })
  const cannons = new Solids(k, URL.cannon, NC, "av-man-ucannon", { rim: RIM, rimGain: 1.4, grain: "zp_spark", vein: [2.6, 4.8] })
  const gears = new Solids(k, URL.gear, 5, "av-man-ugear", { rim: BRASS, rimGain: 1.3, grain: "zp_spark", vein: [2.4, 4.4], spiral: true })
  const hTex = sigilTex(scene, "av-man-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-man-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-man-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-man-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const floor = gearFloor(k, "ufloor", 1024, BRASS)
  const bolts = Array.from({ length: NC }, (_, i) => k.part(taperStrip(scene, `av-man-bolt-${i}`, 0.05, 0.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-8, 0], tile: [2, 1], noise: 0.4, taper: 0.05, gain: 1.8 }, null))
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-man-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? BRASS : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const geyser = steam(k, "geyser", 160, 1.4)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#eaffc8", to: "#1a5a08", size: [0.12, 0.4], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#eaffc8", to: "#1a5a08", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const gusts = new Gusts(k, "av-man-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  const boltT = new Array<number>(NC).fill(-1)
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let roar = false
  let dimK = 1
  let spark = 0
  let puff = 0
  let shotN = 0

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
  /** boca do canhão: o sino do arquivo fica em cima, inclinado para −Z (≈ 0, 0,9, −0,3 da peça de 1 m) */
  const MUZZLE = new Vector3(0, 0.9, -0.32)
  const muzzle = (p: Piece, out: Vector3) => {
    p.node.computeWorldMatrix(true)
    return Vector3.TransformCoordinatesToRef(MUZZLE, p.node.getWorldMatrix(), out)
  }

  const fire = () => {
    boom = true
    const g = boilers.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, olhando para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.7
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    vents.items.forEach((c, i) => {
      vents.use(c)
      c.base.copyFrom(ringPos(i, 4, 1.9, Math.PI / 4))
      c.yaw = Math.atan2(at.x - c.base.x, at.z - c.base.z)
      c.size = H() * 0.75
      c.hold = 1.9 + i * 0.05
      c.t = -0.05 - i * 0.06
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    cannons.items.forEach((c, i) => {
      cannons.use(c)
      // por fora, dois de cada LADO (na frente tampavam a câmera; atrás fica a caldeira)
      const ang = facing + (i < 2 ? 1 : -1) * (Math.PI / 2 + (i % 2 ? 0.45 : -0.15))
      c.base.set(at.x + Math.sin(ang) * 3.2, 0, at.z + Math.cos(ang) * 3.2)
      c.yaw = Math.atan2(at.x - c.base.x, at.z - c.base.z)
      c.size = H() * 0.95
      c.hold = 2.0 + i * 0.04
      c.t = -0.15 - i * 0.07
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    gears.items.forEach((r, i) => {
      gears.use(r)
      r.yaw = (i / 5) * Math.PI * 2
      r.size = H() * 0.4
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    shotN = 0
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    geyser.fire(tmp.set(at.x, 0.3, at.z), 20)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.5)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([boilers.ready, vents.ready, cannons.ready, gears.ready]),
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
        boltT.fill(-1)
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        floorSigil.mesh.position.set(at.x, 0.06, at.z)
        floorSigil.mesh.setEnabled(false)
        floor.mesh.setEnabled(false)
        for (const b of bolts) b.mesh.setEnabled(false)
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
          floor.m.set(t, fu, 0.8 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // chaminés: brotam em roda e soltam GÊISERES de vapor (pulsando)
      vents.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0, p.yaw + FACE.vent, Math.sin(t * 14 + p.seed * 5) * 0.02)
        if (p.out === 0 && p.t > 0.2 && Math.sin(t * 5 + p.seed * 6) > -0.2 && Math.random() < 0.7) geyser.fire(tmp.set(p.base.x, p.size * 0.95, p.base.z), 1)
        if (!live) vents.hide(p)
        else alive = true
      })
      // canhões: sobem inclinados para o alvo e disparam raios verdes um depois do outro
      cannons.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.22, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 4))
        // o arquivo já vem inclinado; um pouco mais para o alvo (x < 0 deita o topo para −z local)
        const lean = -0.3 * ease(clamp01(p.t / 0.35))
        const kick = boltT[i] >= 0 ? Math.max(0, 1 - boltT[i] / 0.15) * 0.15 : 0
        p.node.position.set(p.base.x - Math.sin(p.yaw) * kick, 0, p.base.z - Math.cos(p.yaw) * kick)
        p.node.rotation.set(lean, p.yaw + FACE.cannon, 0)
        if (!live) cannons.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        while (shotN < 12 && u >= 0.55 + shotN * 0.17) {
          const i = shotN % NC
          const c = cannons.items[i]
          if (c.on && c.out === 0) {
            boltT[i] = 0
            const b = bolts[i]
            muzzle(c, tmp)
            b.mesh.setEnabled(true)
            b.mesh.position.copyFrom(tmp)
            const dx = at.x - tmp.x
            const dz = at.z - tmp.z
            const dy = H() * 0.5 - tmp.y
            const len = Math.hypot(dx, dy, dz)
            b.mesh.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), Math.PI / 2)
            b.mesh.scaling.set(1, 1, len)
            glow.fire(tmp, 8)
            geyser.fire(tmp, 2)
            glow.fire(tmp.set(at.x, H() * 0.5, at.z), 10)
            ctx.shake(0.08)
          }
          shotN++
        }
      }
      bolts.forEach((b, i) => {
        if (boltT[i] < 0) return
        boltT[i] += dt
        const u = clamp01(boltT[i] / 0.25)
        b.m.set(t, 1, 0.95 * (1 - u), u, 1.05, 0)
        if (u >= 1) {
          b.mesh.setEnabled(false)
          boltT[i] = -1
        } else alive = true
      })
      // caldeira: sobe do chão atrás do alvo, passa do tamanho e GIRA; vapor pelas chaminés de cima
      for (const p of boilers.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          geyser.fire(tmp.set(q.base.x, 0.4, q.base.z), 20)
        })
        const turn = Math.max(0, p.t - 0.6) * 1.8 * ease(clamp01((p.t - 0.6) / 0.4))
        p.node.rotation.set(0, p.yaw + FACE.boiler + turn, 0)
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.04 + Math.sin(t * 2.2) * 0.05, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.03
          geyser.fire(tmp.set(p.base.x, p.size * 0.98, p.base.z), 2)
        }
        if (!roar && p.t > 1.2) {
          roar = true
          geyser.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 40)
          glow.fire(tmp.set(p.base.x, p.size * 0.5, p.base.z), 50)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.3)
        }
        if (!live) boilers.hide(p)
        else alive = true
      }
      // engrenagens: orbitam a caldeira em alturas diferentes, girando no próprio eixo
      gears.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.5 * p.roll
        const r = H() * 1.45
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.5 + (i % 3) * 0.45) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.gear, 0)
        p.inner.rotation.x += dt * 5 * p.roll
        if (!live) gears.hide(p)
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
        geyser.fire(tmp.set(at.x, 0.3, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      boilers.tick(t, 2.4 + 0.6 * Math.sin(t * 5))
      vents.tick(t, 1.2 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      cannons.tick(t, 1.4 + 0.5 * Math.sin(t * 8))
      gears.tick(t, 1.5 + 0.5 * Math.sin(t * 7))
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
      boltT.fill(-1)
      floor.mesh.setEnabled(false)
      for (const b of bolts) b.mesh.setEnabled(false)
      boilers.stop()
      vents.stop()
      cannons.stop()
      gears.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      boilers.dispose()
      vents.dispose()
      cannons.dispose()
      gears.dispose()
      k.dispose()
    },
  }
}

/** Ficha da Manopla: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function manoplaKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: manoplaSlash }
  if (s.dash) s.dash = { ...s.dash, fx: manoplaDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: manoplaShield }
  if (s.ult) s.ult = { ...s.ult, fx: manoplaUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** A raposa da linha Manopla (registry.ts tira o "_jovem"): menino e menina, jovem e adulto. */
export const MANOPLA_SHOW_BODIES = ["raposa_manopla", "raposa_manopla_f"]
