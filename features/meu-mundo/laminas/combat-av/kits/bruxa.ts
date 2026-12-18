// features/meu-mundo/laminas/combat-av/kits/bruxa.ts — Show na luta da raposa da linha BRUXA (raposa_bruxa e
// raposa_bruxa_f, jovem e adulto).
//
// Ordem do Alex (17/12): depois da Manopla, a Bruxa, o mesmo esqueminha. Identidade (signatures.ts line_bruxa:
// família verdant, raposinha de chapéu → fera de juba com cristal verde no peito, de cajado — raízes, chuva de
// cristal, fogo-fátuo, círculo da bruxa, pedra-runa): peças próprias do Tripo (nº 83–87) com runas VERDES acesas —
// raiz retorcida, lança de cristal esmeralda com filigrana âmbar, trio de cogumelos de bruxa, menir druida com
// pentagrama e a árvore-bruxa de rosto e coração de cristal. Fora do vampiro (lua/rosa/vinha), do Brasa
// (garra/diabrete/placa/crânio/roda), do Rochedo (martelo/coluna/asa/runa/cristal-ametista), da raposa base
// (cauda/cabeça/raposinha/lanterna/joia) e da Manopla (manopla/engrenagem/canhão/cabeça oni/chaminé).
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
  root: `${SHOW_TRIPO}bruxa-raiz-758811.glb`,
  crystal: `${SHOW_TRIPO}bruxa-cristal-0c91fe.glb`,
  shroom: `${SHOW_TRIPO}bruxa-cogumelo-d092fe.glb`,
  stone: `${SHOW_TRIPO}bruxa-menir-7e7359.glb`,
  tree: `${SHOW_TRIPO}bruxa-arvore-3ca555.glb`,
}

// line_bruxa.pal: #061404 #1f6b1a #5ff04a #ffb02e #fff6d8 — verde da raiz/cristal; o âmbar nos arcos de fora
const RAMP: Ramp = ["#061404", "#2fc81e", "#d8ffc0"]
const RIM: Ramp = ["#082806", "#5ff04a", "#eaffd8"]
const AMBER: Ramp = ["#1a0c02", "#ffb02e", "#fff6d8"]
const DUST: Tone = { grain: "zp_spark", hi: "#c8ff9a", lo: "#1f1a08", smokeHi: "#4a5a44", smokeLo: "#10160c" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * NO JOGO (a folha do Blender enganou na cabeça da Manopla).
 */
// menir: o pentagrama fica em −Z do arquivo (conferido no jogo: π o vira para ela)
const FACE = { root: 0, crystal: 0, shroom: 0, stone: Math.PI, tree: 0 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas verdes de cristal (voam e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#eaffc8", to: "#1a5a08", size: [0.06, 0.2], life: [0.35, 0.9], speed: [2, 6], gravity: -7, up: true, spin: 3, stretch: true }))
}
/** Fogo-fátuo: brilho verde-âmbar que boia e some devagar (sem gravidade). */
function wisp(k: Kit, name: string, cap = 120) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#f4ffd0", to: "#2a7a10", size: [0.14, 0.42], life: [0.4, 1.0], speed: [0.3, 1.4], gravity: 0.6, up: true, spin: 2 }))
}
/** Folhas secas caindo em roda (a floresta da bruxa). */
function leaves(k: Kit, name: string, cap = 50) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("fx_leaf"), cap, from: "#c8ff7a", to: "#3a5a10", size: [0.12, 0.28], life: [0.9, 1.8], speed: [0.6, 2.2], gravity: -1.2, up: true, spin: 4 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: "pentagram" | "hexagram" | "octagram" = "pentagram") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.15, gain: 1.3, ring: 0.04 }, null)
}
/** Raiz: nasce do chão, cresce, se inclina para o ponto (tx, tz) e chicoteia; o topo "deita" para +z local. */
function lashRoot(p: Piece, tx: number, tz: number, lean: number, t: number) {
  const yaw = Math.atan2(tx - p.base.x, tz - p.base.z)
  const whip = Math.sin(t * 5 + p.seed * 6) * 0.08
  p.node.position.set(p.base.x, -p.size * 0.3 * (1 - ease(clamp01(p.t / 0.25))), p.base.z)
  p.node.rotation.set(lean + whip, yaw + FACE.root, Math.sin(t * 3.3 + p.seed * 4) * 0.06)
}

// ─────────────────────────── CORTE: Chuva de Cristal ───────────────────────────
// Da mão saem dois arcos (verde e âmbar) finos→grossos e uma lança de cristal voa girando na linha do golpe. No
// alvo, hexagrama verde no chão, lanças de cristal CHOVEM do céu uma a uma em volta dele e cravam no chão, e três
// raízes rompem a terra dos lados e de trás, se inclinam sobre ele e chicoteiam. Fica ~2 s e afunda.

const RAIN = 6

function bruxaSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-bru-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-bru-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? AMBER : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-bru-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const flyer = new Solids(k, URL.crystal, 1, "av-bru-sfly", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const rain = new Solids(k, URL.crystal, RAIN, "av-bru-srain", { rim: RIM, rimGain: 1.4, grain: "zp_spark", vein: [2.4, 4.4] })
  const roots = new Solids(k, URL.root, 3, "av-bru-sroot", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [2.2, 4.2] })
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "hexagram")
  const chips = shards(k, "chips", 50, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const fire = sparks(k, "spark", 120)
  const glow = wisp(k, "glow", 80)
  const leaf = leaves(k, "leaf", 40)
  const gusts = new Gusts(k, "av-bru-sgust", RIM, DUST, 4)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const landed = new Set<Piece>()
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

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, rain.ready, roots.ready]),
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
        p.size = H() * 0.55
        p.spin = 12
        fly = p
        flying = true
        fire.fire(start, 14)
        glow.fire(start, 8)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          flyer.hide(fly)
          fly = null
        }
        // a chuva: cada lança nasce no alto e cai numa hora (0,05 s + 0,09 s cada), em volta do alvo
        landed.clear()
        rain.items.forEach((p, i) => {
          rain.use(p)
          // dos LADOS do alvo (o corte é de perto: o que cai entre ela e ele some atrás dela)
          const ang = yaw + [1.57, -1.57, 2.2, -2.2, 1.0, -1.0][i]
          const r = 1.3 + (i % 3) * 0.3
          p.base.set(hit.x + Math.sin(ang) * r, 0, hit.z + Math.cos(ang) * r)
          p.size = H() * (1.0 + (i % 2) * 0.25)
          p.hold = 1.9 + i * 0.05
          p.t = -0.05 - i * 0.09
          p.roll = (Math.random() - 0.5) * 0.5
          p.yaw = Math.random() * Math.PI * 2
          p.node.scaling.setAll(0.001)
        })
        // raízes dos lados e de trás (na frente tampam a câmera)
        roots.items.forEach((p, i) => {
          roots.use(p)
          const ang = yaw + [Math.PI / 2, -Math.PI / 2, Math.PI][i]
          p.base.set(hit.x + Math.sin(ang) * 1.9, 0, hit.z + Math.cos(ang) * 1.9)
          p.size = H() * (i === 2 ? 2.2 : 1.9)
          p.hold = 1.8 + i * 0.06
          p.t = -0.1 - i * 0.07
          p.node.scaling.setAll(0.001)
          p.node.position.copyFrom(p.base)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.05, hit.z)
        fire.fire(tmp.set(hit.x, 0.6, hit.z), 30)
        glow.fire(tmp.set(hit.x, 0.8, hit.z), 20)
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
      // a lança voa deitada na linha do golpe (ponta para o alvo), girando no próprio eixo
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x - Math.sin(yaw) * p.size * 0.5, Math.max(0.5, head.y), head.z - Math.cos(yaw) * p.size * 0.5)
        p.node.rotation.set(Math.PI / 2, yaw + FACE.crystal, 0)
        p.inner.rotation.y += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          glow.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // chuva de cristal: cai de 3,2× a altura e crava inclinada no chão; estoura faíscas e lascas ao cravar
      for (const p of rain.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => chips.fire(tmp.set(q.base.x, 0.2, q.base.z), 4))
        const f = clamp01(p.t / 0.22)
        const y = H() * 3.2 + (-p.size * 0.22 - H() * 3.2) * f * f
        p.node.position.set(p.base.x, p.t < 0 ? -50 : y, p.base.z)
        p.node.rotation.set(p.roll, p.yaw + FACE.crystal, p.roll * 0.6)
        if (p.t >= 0.22 && !landed.has(p)) {
          landed.add(p)
          chips.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          fire.fire(tmp.set(p.base.x, 0.3, p.base.z), 14)
          glow.fire(tmp.set(p.base.x, 0.4, p.base.z), 6)
          fog.fire(tmp.set(p.base.x, 0.15, p.base.z), 2)
          ctx.shake(0.1)
        }
        if (!live) rain.hide(p)
        else alive = true
      }
      // raízes: rompem, crescem e se inclinam por cima do alvo, chicoteando
      for (const p of roots.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 5))
        if (p.t > 0 && p.t - dt <= 0) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 14)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 5)
          leaf.fire(tmp.set(p.base.x, 1.0, p.base.z), 6)
        }
        lashRoot(p, hit.x, hit.z, 0.55 * ease(clamp01((p.t - 0.15) / 0.3)), t)
        if (!live) roots.hide(p)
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
      rain.tick(t, 1.4 + 0.4 * Math.sin(t * 7))
      roots.tick(t, 0.9 + 0.3 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      flyer.stop()
      rain.stop()
      roots.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      rain.dispose()
      roots.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Pulo do Fogo-Fátuo ───────────────────────────
// Enquanto ela arranca, cogumelos de bruxa brotam do chão pelo caminho (lados alternados) soltando brilho verde,
// com rastro verde e âmbar. Na chegada, cada cogumelo se ENCOLHE e solta um fogo-fátuo (lasca de cristal envolta
// em brilho) que dá um PULO alto até o adversário, um a um, no ritmo do dano em parcelas (drip), e estoura.

function bruxaDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-bru-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const shrooms = new Solids(k, URL.shroom, NV, "av-bru-dshroom", { rim: RIM, rimGain: 0.6, grain: "zp_spark", vein: [2, 3.6] })
  const wisps = new Solids(k, URL.crystal, NV, "av-bru-dwisp", { rim: RIM, rimGain: 2.2, grain: "zp_spark", vein: [3.4, 6] })
  const trail = k.part(taperStrip(scene, "av-bru-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const wake = k.part(taperStrip(scene, "av-bru-wake", 0.02, 1.0), "ribbon", AMBER, { tex: k.tex("zp_spark", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-bru-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const glow = wisp(k, "glow", 200)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const leaf = leaves(k, "leaf", 40)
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
  /** cada fogo-fátuo em voo: de onde sai (o chapéu do cogumelo) e o relógio dele */
  const shot = new Map<Piece, { from: Vector3; t: number }>()
  /** cogumelos que já soltaram o fogo-fátuo, e quando */
  const fired = new Map<Piece, number>()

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
    const p = shrooms.take()
    p.base.set(x, 0, z)
    p.yaw = Math.random() * Math.PI * 2
    p.size = H() * 0.6
    p.hold = -1
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    dropped++
    fog.fire(tmp.set(x, 0.2, z), 3)
    glow.fire(tmp.set(x, 0.5, z), 6)
    leaf.fire(tmp.set(x, 0.4, z), 3)
    gusts.fire(x, z, 2.0)
  }

  const shoot = (v: Piece) => {
    fired.set(v, v.t)
    const g = wisps.take()
    g.size = H() * 0.28
    g.hold = -1
    g.spin = 14
    const from = new Vector3(v.base.x, v.size * 0.85, v.base.z)
    shot.set(g, { from, t: 0 })
    g.node.position.copyFrom(from)
    glow.fire(from, 12)
    motes.fire(from, 8)
    v.hold = v.t + 0.5
  }

  return {
    ready: Promise.all([shrooms.ready, wisps.ready]),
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
        glow.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        glow.fire(tmp.set(at.x, 0.5, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // se ela parou antes de largar todos, os que faltam brotam em volta do adversário
        while (dropped < NV && foeOn) {
          const ang = yaw + Math.PI + (dropped - 2) * 0.7
          sprout(foe.x + Math.sin(ang) * 2.4, foe.z + Math.cos(ang) * 2.4)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        } else for (const p of shrooms.items) if (p.on) p.hold = p.t + 0.3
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
          glow.fire(tmp.set(at.x, 0.4, at.z), 2)
          motes.fire(tmp.set(at.x, 0.4, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.95 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.6 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !shrooms.any() && !wisps.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // os cogumelos soltam UM A UM (espera 0,75 s, a cada 0,12 s: o ritmo do drip); pulo 0,34 s
      if (volley >= 0) {
        volley += dt
        const idle = shrooms.items.filter((p) => p.on && !fired.has(p))
        while (idle.length && volley >= 0.41 + volleyN * 0.12) {
          shoot(idle.shift()!)
          volleyN++
        }
        if (!idle.length) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of shrooms.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.18, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        // respira; ao soltar o fogo-fátuo se encolhe (achata) e volta como mola
        const at0 = fired.get(p)
        const sq = at0 == null ? 0 : Math.sin(Math.PI * clamp01((p.t - at0) / 0.3)) * 0.35
        const s = p.node.scaling.x
        p.node.scaling.set(s * (1 + sq * 0.5), s * (1 - sq + Math.sin(t * 4 + p.seed * 6) * 0.03), s * (1 + sq * 0.5))
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0, p.yaw + FACE.shroom, Math.sin(t * 2 + p.seed * 5) * 0.04)
        if (p.out === 0 && Math.random() < 0.25) glow.fire(tmp.set(p.base.x + (Math.random() - 0.5) * 0.5, p.size * 0.8, p.base.z + (Math.random() - 0.5) * 0.5), 1)
        if (!live) shrooms.hide(p)
        else alive = true
      }
      for (const p of wisps.items) {
        if (!p.on) continue
        const sh = shot.get(p)
        if (!sh) {
          wisps.hide(p)
          continue
        }
        sh.t += dt
        const u = clamp01(sh.t / 0.34)
        const s = Math.min(1, sh.t / 0.06) * p.size
        p.node.scaling.set(s, s, s)
        const x = sh.from.x + (foe.x - sh.from.x) * u
        const z = sh.from.z + (foe.z - sh.from.z) * u
        const y = sh.from.y + (H() * 0.5 - sh.from.y) * u + Math.sin(u * Math.PI) * H() * 0.95
        p.node.position.set(x, y - p.size * 0.5, z)
        p.node.rotation.set(0, Math.atan2(foe.x - sh.from.x, foe.z - sh.from.z) + FACE.crystal, 0)
        p.inner.rotation.y += dt * p.spin
        glow.fire(tmp.set(x, y, z), 2)
        if (Math.random() < 0.5) motes.fire(tmp.set(x, y, z), 1)
        if (u >= 1) {
          glow.fire(tmp.set(foe.x, H() * 0.5, foe.z), 20)
          motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 16)
          chips.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
          gusts.fire(foe.x, foe.z, 2.4)
          ctx.shake(0.1)
          shot.delete(p)
          wisps.hide(p)
          continue
        }
        alive = true
      }
      shrooms.tick(t, 1.6 + 0.4 * Math.sin(t * 7))
      wisps.tick(t, 2.2 + 0.6 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      shot.clear()
      fired.clear()
      gusts.stop()
      shrooms.stop()
      wisps.stop()
      k.stop()
    },
    dispose() {
      shrooms.dispose()
      wisps.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Círculo da Bruxa ───────────────────────────
// Quatro menires druidas sobem do chão em roda (dos lados e atrás: na frente tampam a câmera), virados para ela,
// com as runas verdes acesas; PENTAGRAMA verde no chão embaixo dela, um arco âmbar atrás, três lanças de cristal
// orbitam girando no próprio eixo e folhas caem em roda. Golpe recebido: tudo acende.

function bruxaShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-bru-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const stones = new Solids(k, URL.stone, NS, "av-bru-hstone", { rim: RIM, rimGain: 0.45, grain: "zp_spark", vein: [2.2, 4.0] })
  const gems = new Solids(k, URL.crystal, NG, "av-bru-hgem", { rim: RIM, rimGain: 1.8, grain: "zp_spark", vein: [3, 5.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-bru-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", AMBER, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "pentagram")
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const glow = wisp(k, "glow", 80)
  const leaf = leaves(k, "leaf", 50)
  const gusts = new Gusts(k, "av-bru-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  // na frente e dos lados: a câmera do escudo fica ATRÁS dela (atrás os menires tampavam tudo)
  const ANG = [0.7, -0.7, 1.7, -1.7]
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
    ready: Promise.all([stones.ready, gems.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        stones.items.forEach((p, i) => {
          stones.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 0.8 : 0.95)
          p.hold = -1
          p.t = -i * 0.08
          p.node.scaling.setAll(0.001)
        })
        gems.items.forEach((p, i) => {
          gems.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.42
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        up.fire(tmp.set(at.x, 0.3, at.z), 20)
        glow.fire(tmp.set(at.x, 0.4, at.z), 14)
        leaf.fire(tmp.set(at.x, 1.5, at.z), 10)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flare = 1
        up.fire(a.at, 16)
        glow.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        stones.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        gems.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      // menires: sobem do chão (rompendo a terra) em roda, virados para ela, tremendo de leve
      stones.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.9
        const z = at.z + Math.cos(ang) * 1.9
        if (first && p.t > 0) {
          fog.fire(tmp.set(x, 0.2, z), 4)
          up.fire(tmp.set(x, 0.3, z), 6)
        }
        p.node.position.set(x, -p.size * 0.4 * (1 - ease(clamp01(p.t / 0.35))), z)
        p.node.rotation.set(-0.06, Math.atan2(at.x - x, at.z - z) + FACE.stone, Math.sin(t * 9 + p.seed * 5) * 0.008 * (1 + flare * 4))
        if (!live) stones.hide(p)
        else alive = true
      })
      // lanças de cristal em órbita (alturas alternadas), girando no próprio eixo
      gems.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.4 + flare)
        const r = 1.25
        const y = H() * (0.35 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0.25, ang + FACE.crystal, 0)
        p.inner.rotation.y += dt * (i % 2 ? -5 : 5) * (1 + flare)
        if (!live) gems.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.6, 0.1, at.z + Math.cos(a) * 1.6), 1)
        if (Math.random() < 0.4) glow.fire(tmp.set(at.x + Math.sin(a) * 1.2, H() * (0.3 + Math.random() * 0.8), at.z + Math.cos(a) * 1.2), 1)
        if (Math.random() < 0.15) leaf.fire(tmp.set(at.x + Math.sin(a) * 1.4, H() * 1.6, at.z + Math.cos(a) * 1.4), 1)
      }
      stones.tick(t, 0.8 + flare * 1.4 + 0.2 * Math.sin(t * 5))
      gems.tick(t, 1.8 + flare + 0.4 * Math.sin(t * 6))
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
      stones.stop()
      gems.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      stones.dispose()
      gems.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Feitiço da Raiz Verde ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposa/Manopla, 17/12): ergue a mão (RCast) com um pentagrama PEQUENO
// colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: pentagrama embaixo
// dos pés DELE, seis raízes rompem em roda e se fecham por cima dele (a gaiola de raízes), a ÁRVORE-BRUXA de rosto
// sobe do chão atrás dele, balança os galhos e ruge com brilho verde pela boca, lanças de cristal CHOVEM nele no
// ritmo do dano em parcelas, quatro cristais orbitam a árvore; tela um pouco escura, vento, folhas e fumaça.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto a árvore nasce atrás do alvo (m) */
const BACK = 2.6
const NR = 6
const NDROP = 6

function bruxaUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-bru-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const trees = new Solids(k, URL.tree, 1, "av-bru-tree", { rim: RIM, rimGain: 3.0, grain: "zp_spark", vein: [4, 7] })
  const roots = new Solids(k, URL.root, NR, "av-bru-uroot", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [2.4, 4.6] })
  const drops = new Solids(k, URL.crystal, NDROP, "av-bru-udrop", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [2.8, 5] })
  const gems = new Solids(k, URL.crystal, 4, "av-bru-ugem", { rim: AMBER, rimGain: 1.3, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const hTex = sigilTex(scene, "av-bru-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-bru-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-bru-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-bru-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const floor = sigilFloor(k, "ufloor", 1024, AMBER, "octagram")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-bru-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? AMBER : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const chips = shards(k, "chips", 60, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#eaffc8", to: "#1a5a08", size: [0.12, 0.4], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#eaffc8", to: "#1a5a08", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const fairy = wisp(k, "fairy", 140)
  const leaf = leaves(k, "leaf", 70)
  const gusts = new Gusts(k, "av-bru-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  const fell = new Set<Piece>()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let roar = false
  let dimK = 1
  let spark = 0
  let puff = 0
  let dropN = 0

  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.22
    hand.z += Math.cos(facing) * 0.22
    return hand
  }

  const fire = () => {
    boom = true
    const g = trees.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.3
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    // a gaiola: seis raízes em roda (a da frente fica de fora: tampava a câmera)
    roots.items.forEach((c, i) => {
      roots.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.6, 0, at.z + Math.cos(ang) * 1.6)
      c.size = H() * (1.5 + (i % 2) * 0.3)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.06
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    gems.items.forEach((r, i) => {
      gems.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.5
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    dropN = 0
    fell.clear()
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    chips.fire(tmp.set(at.x, 0.4, at.z), 30)
    leaf.fire(tmp.set(at.x, 2.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.5)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([trees.ready, roots.ready, drops.ready, gems.ready]),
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
      // raízes: rompem em roda e se FECHAM por cima dele (a gaiola), chicoteando
      roots.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.22, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        if (p.t > 0 && p.t - dt <= 0) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
        }
        lashRoot(p, at.x, at.z, 0.25 + 0.45 * ease(clamp01((p.t - 0.3) / 0.5)), t)
        if (!live) roots.hide(p)
        else alive = true
      })
      // chuva de cristal no ritmo das parcelas do dano: cai do alto em cima dele e estilhaça
      if (boom) {
        const u = rt - 0.85
        while (dropN < 10 && u >= 0.55 + dropN * 0.17) {
          const p = drops.take()
          const ang = Math.random() * Math.PI * 2
          const r = 0.2 + Math.random() * 0.45
          p.base.set(at.x + Math.sin(ang) * r, 0, at.z + Math.cos(ang) * r)
          p.size = H() * 0.6
          p.hold = -1
          p.roll = (Math.random() - 0.5) * 0.4
          p.yaw = Math.random() * Math.PI * 2
          fell.delete(p)
          dropN++
        }
      }
      for (const p of drops.items) {
        if (!p.on) continue
        p.t += dt
        const f = clamp01(p.t / 0.2)
        const s = Math.min(1, p.t / 0.05) * p.size
        p.node.scaling.set(s, s, s)
        const top = H() * 3.4
        const y = top + (H() * 0.55 - top) * f * f
        p.node.position.set(p.base.x, y, p.base.z)
        p.node.rotation.set(p.roll, p.yaw + FACE.crystal, 0)
        if (f >= 1 && !fell.has(p)) {
          fell.add(p)
          tmp.set(p.base.x, H() * 0.6, p.base.z)
          chips.fire(tmp, 10)
          glow.fire(tmp, 12)
          fairy.fire(tmp, 4)
          ctx.shake(0.08)
          drops.hide(p)
          continue
        }
        alive = true
      }
      // árvore-bruxa: sobe do chão atrás do alvo, balança os galhos e ruge com brilho verde pela boca
      for (const p of trees.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          leaf.fire(tmp.set(q.base.x, q.size * 0.7, q.base.z), 16)
        })
        const sway = Math.sin(Math.max(0, p.t - 0.5) * 1.8) * 0.18 * ease(clamp01((p.t - 0.5) / 0.4))
        const lean = 0.12 * Math.sin(Math.PI * clamp01((p.t - 1.1) / 0.7))
        p.node.rotation.set(lean, p.yaw + FACE.tree + sway * 0.5, sway * 0.35)
        const mx = p.base.x + Math.sin(p.yaw) * p.size * 0.18
        const mz = p.base.z + Math.cos(p.yaw) * p.size * 0.18
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.03, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.04
          fairy.fire(tmp.set(mx, p.size * 0.6, mz), 1)
          if (Math.random() < 0.3) leaf.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.9, p.base.z), 1)
        }
        if (!roar && p.t > 1.2) {
          roar = true
          glow.fire(tmp.set(mx, p.size * 0.6, mz), 60)
          fairy.fire(tmp.set(mx, p.size * 0.6, mz), 24)
          leaf.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.3)
        }
        if (!live) trees.hide(p)
        else alive = true
      }
      // cristais: orbitam a árvore em alturas diferentes, girando no próprio eixo
      gems.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.4 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.6 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0.3 * p.roll, ang + FACE.crystal, 0)
        p.inner.rotation.y += dt * 5 * p.roll
        if (!live) gems.hide(p)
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
        leaf.fire(tmp.set(at.x, 2.5, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      trees.tick(t, 2.4 + 0.6 * Math.sin(t * 5))
      roots.tick(t, 1.1 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      drops.tick(t, 1.8 + 0.4 * Math.sin(t * 9))
      gems.tick(t, 1.5 + 0.5 * Math.sin(t * 7))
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
      trees.stop()
      roots.stop()
      drops.stop()
      gems.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      trees.dispose()
      roots.dispose()
      drops.dispose()
      gems.dispose()
      k.dispose()
    },
  }
}

/** Ficha da Bruxa: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function bruxaKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: bruxaSlash }
  if (s.dash) s.dash = { ...s.dash, fx: bruxaDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: bruxaShield }
  if (s.ult) s.ult = { ...s.ult, fx: bruxaUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark", "fx_leaf"])] }
}

/** A raposa da linha Bruxa (registry.ts tira o "_jovem"): menino e menina, jovem e adulto. */
export const BRUXA_SHOW_BODIES = ["raposa_bruxa", "raposa_bruxa_f"]
