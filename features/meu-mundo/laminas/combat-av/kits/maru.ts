// features/meu-mundo/laminas/combat-av/kits/maru.ts — Show na luta da deusa MARU (jovem e adulta).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → (Zephyra fica para o fim,
// tem ficha à mão) → Maru → os demais. Identidade (signatures.ts maru: família maré, crista nas costas, golpe
// wave, sobe água; nomes "Maré Centésima", "Corte da Ressaca", "Salto do Tritão", "Bolha da Maré"; recipes.ts
// "Redemoinho do Mar"): peças próprias do Tripo (nº 103–107) de coral teal e pérola com runas TURQUESA acesas — o
// tridente, o tentáculo de kraken, a concha-vieira, o leviatã-dragão do mar e o búzio. Movimento próprio: a água
// GIRA no chão (redemoinho), a peça sobe dela inclinada para TRÁS como a crista que se forma e QUEBRA para a frente
// como uma onda sobre o alvo, depois afunda de volta em espuma (o Kragor sobe girando da fenda; o Aurion cai do
// céu; o Morkhan rompe do chão reto). Fora das peças já usadas (vampiro, Brasa, Rochedo, raposas, Bruxa, Morkhan,
// Aurion, Kragor). Turquesa contido: nada de branco estourado. Motor comum em show-motor.ts.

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
  trident: `${SHOW_TRIPO}maru-tridente-5b9b34.glb`,
  tentacle: `${SHOW_TRIPO}maru-tentaculo-054c30.glb`,
  shell: `${SHOW_TRIPO}maru-concha-49c7dd.glb`,
  leviathan: `${SHOW_TRIPO}maru-leviata-5c9ccb.glb`,
  conch: `${SHOW_TRIPO}maru-buzio-285794.glb`,
}

// maru.pal: #021a24 #0c7f96 #35d9d0 #b8fff2 #ffffff — maré; o topo das rampas fica em turquesa-claro (sem branco)
const RAMP: Ramp = ["#021a24", "#0c9fb0", "#78eadf"]
const RIM: Ramp = ["#03202a", "#22c6c6", "#93f0e6"]
const DEEP: Ramp = ["#020e1a", "#0a5f8a", "#4cc4dc"]
const FOAM: Tone = { grain: "zp_spark", hi: "#8eeee6", lo: "#06303a", smokeHi: "#2c5e6a", smokeLo: "#061418" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: TODAS olham para +X do arquivo (o tridente e o tentáculo são chapas no plano Y-Z, a
 * concha tem o relevo em +X, o leviatã o rosto). No Babylon o +X do glTF vira −X: cara em +X usa +π/2. A concha fica
 * com −π/2 de propósito (como a muralha do Kragor): a câmera do Escudo está atrás dela e assim vê o relevo.
 */
const FACE = { trident: Math.PI / 2, tentacle: Math.PI / 2, shell: -Math.PI / 2, leviathan: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Borrifo: gotas que saltam e caem pesadas (turquesa, nunca branco). */
function spray(k: Kit, name: string, cap = 100) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#8eeee6", to: "#073a48", size: [0.06, 0.18], life: [0.5, 1.1], speed: [2.5, 6.5], gravity: -10, up: true, spin: 3, stretch: true }))
}
/** Espuma: bolhas gordas que sobem um pouco e caem (a crista da onda). */
function foam(k: Kit, name: string, cap = 140) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#62d6d2", to: "#04283a", size: [0.14, 0.4], life: [0.45, 1.1], speed: [1.4, 4.0], gravity: -6, up: true, spin: 2 }))
}
/** Névoa do mar subindo devagar. */
function mist(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#6edcd8", to: "#03202a", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 1.0, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: SigilId = "wave") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 1.0, ring: 0.04 }, null)
}
/** Redemoinho de água no chão (o anel de ondulação girando). */
// (18/12: sobre a areia clara o turquesa somado puxava para o branco — rampa mais funda e ganho menor)
const POOL: Ramp = ["#020c16", "#08507a", "#2a9cbc"]
function whirl(k: Kit, name: string, ramp: Ramp = POOL) {
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex: k.tex("fx_ripple"), noise: 0.4, gain: 0.75, ring: 0.1 }, null)
}
/** Pulso que vai e volta: 0 → amt → 0 entre `at` e `at + dur`. */
const pulse = (t: number, at: number, dur: number, amt: number) => amt * Math.sin(Math.PI * clamp01((t - at) / dur))

/**
 * A peça sobe de dentro da água inclinada para TRÁS (a crista se formando) e endireita em `rise` s; `lean` = inclinação
 * do topo para o yaw do nó (a quebra para a frente vem de fora, com `pulse`). Balança um pouco como na maré.
 * `face` = giro do arquivo (no inner). Devolve true no quadro em que termina de subir.
 */
function surge(p: Piece, dt: number, rise: number, face: number, lean = 0, depth = 0.85, back = 0.45) {
  const was = p.t - dt
  const u = ease(clamp01(p.t / rise))
  const bob = Math.sin(p.t * 2.2 + p.seed * 6) * 0.025
  p.node.position.set(p.base.x, -p.size * depth * (1 - u) - p.size * 0.05 + bob * p.size * 0.2, p.base.z)
  p.node.rotation.set(lean - back * (1 - u), p.yaw, Math.sin(p.t * 1.7 + p.seed * 4) * 0.03 * (p.roll >= 0 ? 1 : -1))
  p.inner.rotation.y = face
  return was < rise && p.t >= rise
}

// ─────────────────────────── CORTE: Corte da Ressaca ───────────────────────────
// Da mão saem dois arcos (maré e fundo) finos→grossos e o búzio voa rodando na linha do golpe, soltando espuma. No
// alvo a água GIRA (redemoinho + selo de onda) e dois TRIDENTES sobem DOS LADOS dele inclinados para trás (a crista);
// a 0,5 s quebram para a frente como a onda e espetam; quatro tentáculos sobem atrás e se curvam sobre ele. Fica ~2 s
// e afunda em espuma.

function maruSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-mru-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? DEEP : RAMP, { tex: k.tex("fx_ripple", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.95 }, null))
  const trail = k.part(taperStrip(scene, "av-mru-trail", 0.02, 0.85), "ribbon", RAMP, { tex: k.tex("fx_ripple", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null)
  const flyer = new Solids(k, URL.conch, 1, "av-mru-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.4] })
  const tridents = new Solids(k, URL.trident, 2, "av-mru-strid", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.6] })
  const tents = new Solids(k, URL.tentacle, 4, "av-mru-stent", { rim: DEEP, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const pool = whirl(k, "spool")
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "wave")
  const fog = smoke(k, "fog", 26, 1.1, FOAM)
  const drops = spray(k, "spray", 130)
  const froth = foam(k, "foam", 130)
  const haze = mist(k, "mist", 40)
  const gusts = new Gusts(k, "av-mru-sgust", RIM, FOAM, 4)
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
  let breakDone = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, tridents.ready, tents.ready]),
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
        p.size = H() * 0.38
        p.spin = 8
        fly = p
        flying = true
        drops.fire(start, 14)
        froth.fire(start, 8)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          flyer.hide(fly)
          fly = null
        }
        breakDone = false
        // os dois tridentes: DOS LADOS do alvo, subindo da água; olham para ele
        tridents.items.forEach((p, i) => {
          tridents.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.1, 0, hit.z + Math.cos(ang) * 2.1)
          p.size = H() * 1.9
          p.hold = 1.9 + i * 0.05
          p.t = -0.02 - i * 0.07
          p.roll = i ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
          p.node.position.set(p.base.x, -p.size, p.base.z)
        })
        // tentáculos atrás e nos cantos de trás, curvando-se sobre ele
        tents.items.forEach((p, i) => {
          tents.use(p)
          const ang = yaw + [0.55, -0.55, 1.15, -1.15][i]
          p.base.set(hit.x + Math.sin(ang) * 1.9, 0, hit.z + Math.cos(ang) * 1.9)
          p.size = H() * (1.1 + (i % 2) * 0.2)
          p.hold = 1.8 + i * 0.06
          p.t = -0.14 - i * 0.07
          p.roll = i % 2 ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
          p.node.position.set(p.base.x, -p.size, p.base.z)
        })
        floorT = 0
        pool.mesh.setEnabled(true)
        pool.mesh.position.set(hit.x, 0.05, hit.z)
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        drops.fire(tmp.set(hit.x, 0.6, hit.z), 26)
        froth.fire(tmp.set(hit.x, 0.3, hit.z), 20)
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
      // o búzio voa rodando na linha do golpe, soltando espuma
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.5, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.z += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          froth.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // tridentes: sobem inclinados para trás em 0,3 s; a 0,5 s quebram para a frente como a onda e espetam
      for (const p of tridents.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 5))
        const lean = pulse(p.t, 0.5, 0.5, 0.55) + ease(clamp01((p.t - 0.5) / 0.2)) * 0.1
        if (surge(p, dt, 0.3, FACE.trident, lean)) {
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 16)
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 14)
          gusts.fire(p.base.x, p.base.z, 2.4)
          ctx.shake(0.16)
        }
        if (!breakDone && p.t > 0.68) {
          breakDone = true
          drops.fire(tmp.set(hit.x, H() * 0.9, hit.z), 34)
          froth.fire(tmp.set(hit.x, H() * 0.6, hit.z), 26)
          haze.fire(tmp.set(hit.x, H() * 1.2, hit.z), 16)
          gusts.fire(hit.x, hit.z, 3.4)
          ctx.shake(0.24)
        }
        if (!live) tridents.hide(p)
        else alive = true
      }
      for (const p of tents.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (surge(p, dt, 0.3, FACE.tentacle, 0.1 + pulse(p.t, 0.45, 0.8, 0.3))) {
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
        }
        if (!live) tents.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        pool.mesh.scaling.setAll(H() * (1.2 + 2.0 * ease(clamp01(floorT / 0.3))))
        pool.mesh.rotation.y -= dt * 2.2
        pool.m.set(t, clamp01(floorT / 0.2), 0.85 * (1 - out), out)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.4 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 0.8
        floor.m.set(t, clamp01(floorT / 0.3), 0.6 * (1 - out), out)
        if (out >= 1) {
          pool.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.2 + 0.3 * Math.sin(t * 8))
      tridents.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      tents.tick(t, 0.8 + 0.25 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      pool.mesh.setEnabled(false)
      floor.mesh.setEnabled(false)
      flyer.stop()
      tridents.stop()
      tents.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      tridents.dispose()
      tents.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Salto do Tritão ───────────────────────────
// Enquanto ela arranca, tentáculos de kraken sobem da água pelo caminho (lados alternados), curvados para fora — a
// esteira do tritão —, com rastro de espuma no chão. Na chegada, os do caminho afundam e, um a um, no ritmo do dano
// em parcelas (drip), outros tentáculos sobem em volta do adversário (atrás e dos lados) e CHICOTEIAM: sobem
// inclinados para trás e quebram sobre ele como onda.

function maruDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.tentacle, NV, "av-mru-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const hits = new Solids(k, URL.tentacle, NV, "av-mru-dhit", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.6, 2.8] })
  const trail = k.part(taperStrip(scene, "av-mru-dtrail", 0.03, 1.4), "ribbon", DEEP, { tex: k.tex("fx_ripple", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const wake = k.part(taperStrip(scene, "av-mru-wake", 0.02, 1.0), "ribbon", RAMP, { tex: k.tex("fx_ripple", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.7 }, null)
  const gusts = new Gusts(k, "av-mru-dgust", RIM, FOAM, 8)
  const drops = spray(k, "spray", 140)
  const froth = foam(k, "foam", 200)
  const fog = smoke(k, "fog", 30, 1, FOAM)
  const haze = mist(k, "mist", 40)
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
    p.size = H() * 1.15
    p.hold = -1
    p.t = 0
    p.roll = s
    // a ponta enrolada abre para fora do caminho
    p.yaw = yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2)
    p.node.position.set(x, -p.size, z)
    p.node.scaling.setAll(0.001)
    dropped++
  }

  /** um tentáculo sobe em volta dela (atrás e dos lados: na frente tampa a câmera) e quebra sobre o adversário */
  const strike = (n: number) => {
    const p = hits.take()
    // yaw aponta dela para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.7, -1.7][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 1.0, 0, foe.z + Math.cos(ang) * 1.0)
    p.size = H() * 1.5
    p.hold = 0.75
    p.t = 0
    p.roll = n % 2 ? -1 : 1
    p.yaw = ang + Math.PI
    p.node.position.set(p.base.x, -p.size, p.base.z)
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
        froth.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        drops.fire(tmp.set(a.at.x, 0.3, a.at.z), 10)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        froth.fire(tmp.set(at.x, 0.5, at.z), 14)
        haze.fire(tmp.set(at.x, 1.8, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        for (const p of path.items) if (p.on) p.hold = p.t + 0.35
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        drops.fire(tmp.set(at.x, 0.8, at.z), 18)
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
          froth.fire(tmp.set(at.x, 0.3, at.z), 2)
          drops.fire(tmp.set(at.x, 0.3, at.z), 1)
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
      // os tentáculos do adversário: espera e um a cada 0,12 s (o ritmo do drip)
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
        if (surge(p, dt, 0.2, FACE.tentacle, 0.18, 0.85, 0.35)) {
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
          gusts.fire(p.base.x, p.base.z, 2.0)
        }
        if (p.out === 0 && Math.random() < 0.15) froth.fire(tmp.set(p.base.x, 0.2, p.base.z), 1)
        if (!live) path.hide(p)
        else alive = true
      }
      for (const p of hits.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        // sobe inclinado para trás e chicoteia sobre ele (a onda que quebra)
        if (surge(p, dt, 0.14, FACE.tentacle, 0.12 + pulse(p.t, 0.16, 0.5, 0.5), 0.85, 0.5)) {
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          froth.fire(tmp.set(foe.x, H() * 0.4, foe.z), 12)
          drops.fire(tmp.set(foe.x, H() * 0.6, foe.z), 10)
          gusts.fire(foe.x, foe.z, 2.4)
          ctx.shake(0.12)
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

// ─────────────────────────── ESCUDO: Bolha da Maré ───────────────────────────
// A água gira em roda dela (redemoinho + selo de onda) e quatro conchas-vieira sobem da água DEITADAS para trás e se
// erguem até fecharem de pé, de frente para fora (na frente e dos lados: a câmera do escudo fica ATRÁS dela); um arco
// de maré atrás, três búzios orbitam rodando, névoa do mar subindo. Golpe recebido: as runas acendem, as conchas
// balançam e espirra água.

function maruShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const shells = new Solids(k, URL.shell, NS, "av-mru-hshell", { rim: RIM, rimGain: 0.6, grain: "zp_spark", vein: [1.2, 2.2] })
  const conchs = new Solids(k, URL.conch, NG, "av-mru-hconch", { rim: DEEP, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const guard = k.part(taperArc(scene, "av-mru-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", DEEP, { tex: k.tex("fx_ripple", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "wave")
  const pool = whirl(k, "hpool")
  const fog = smoke(k, "fog", 24, 1, FOAM)
  const drops = spray(k, "spray", 100)
  const froth = foam(k, "foam", 80)
  const haze = mist(k, "mist", 60)
  const gusts = new Gusts(k, "av-mru-hgust", RIM, FOAM, 2)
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
    pool.mesh.position.set(at.x, 0.045, at.z)
    guard.mesh.position.set(at.x - Math.sin(facing) * 0.35, 0.25, at.z - Math.cos(facing) * 0.35)
    guard.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI, 0)
  }

  return {
    ready: Promise.all([shells.ready, conchs.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        shells.items.forEach((p, i) => {
          shells.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 0.95 : 1.05)
          p.hold = -1
          p.t = -i * 0.08
          p.node.scaling.setAll(0.001)
        })
        conchs.items.forEach((p, i) => {
          conchs.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.3
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        pool.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        drops.fire(tmp.set(at.x, 0.3, at.z), 20)
        froth.fire(tmp.set(at.x, 0.3, at.z), 16)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flash = 1
        drops.fire(a.at, 16)
        froth.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        shells.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        conchs.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      // conchas: sobem da água deitadas para trás e se erguem até ficarem de pé, de frente para FORA
      shells.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.4
        const z = at.z + Math.cos(ang) * 1.4
        if (first && p.t > 0) {
          drops.fire(tmp.set(x, 0.2, z), 6)
          froth.fire(tmp.set(x, 0.3, z), 6)
        }
        const u = ease(clamp01(p.t / 0.5))
        p.node.position.set(x, -p.size * 0.45 * (1 - u) + Math.sin(t * 2 + p.seed * 6) * 0.02, z)
        // deitada para trás (para longe dela) → de pé, levemente aberta para fora
        p.node.rotation.set(-0.06 + 1.0 * (1 - u), ang, Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 6))
        p.inner.rotation.y = FACE.shell
        if (!live) shells.hide(p)
        else alive = true
      })
      // búzios em órbita (alturas alternadas), rodando
      conchs.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.3 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.z += dt * (i % 2 ? -3 : 3) * (1 + flash)
        if (!live) conchs.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        haze.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 1)
        if (Math.random() < 0.35) froth.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.1, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.25) drops.fire(tmp.set(at.x + Math.sin(a) * 1.3, 0.2, at.z + Math.cos(a) * 1.3), 1)
      }
      shells.tick(t, 0.7 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      conchs.tick(t, 1.2 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      const u = upT - 0.12
      guard.m.set(t, clamp01(u), u < 0 ? 0 : 0.8 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
      if (out >= 1) guard.mesh.setEnabled(false)
      floor.mesh.scaling.setAll(H() * 1.8 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.6 + flash * 0.2) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.6
      pool.mesh.scaling.setAll(H() * 2.4 * (0.4 + 0.6 * ease(clamp01(upT / 0.3))))
      pool.mesh.rotation.y -= dt * 1.8
      pool.m.set(t, clamp01(upT / 0.25), (0.7 + flash * 0.25) * (1 - out), out)
      if (out >= 1) {
        floor.mesh.setEnabled(false)
        pool.mesh.setEnabled(false)
      }
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      shells.stop()
      conchs.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      shells.dispose()
      conchs.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Maré Centésima ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan/Aurion/Kragor, 17/12): ergue a mão (RCast) com um selo de
// onda PEQUENO colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: a água GIRA
// embaixo dos pés DELE (redemoinho + selo), seis tentáculos sobem em roda inclinados para trás e se fecham sobre ele
// como ondas quebrando, o LEVIATÃ sobe do mar atrás dele e, a 1,2 s, dá o bote (a cabeça quebra para a frente como
// a onda centésima): o TRIDENTE gigante sobe da água bem atrás do adversário numa estocada para cima e afunda;
// jorros de água explodem nele no ritmo do dano em parcelas; quatro búzios orbitam o leviatã; tela um pouco escura,
// vento, espuma e névoa.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o leviatã nasce atrás do alvo (m); 2,2× (o ídolo 2,5× do Kragor enchia a câmera aberta) */
const BACK = 3.2
const NR = 6

function maruUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const levs = new Solids(k, URL.leviathan, 1, "av-mru-lev", { rim: RIM, rimGain: 1.4, grain: "zp_spark", vein: [1.6, 2.8] })
  const tents = new Solids(k, URL.tentacle, NR, "av-mru-utent", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6] })
  const tridents = new Solids(k, URL.trident, 1, "av-mru-utrid", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.6, 2.8] })
  const conchs = new Solids(k, URL.conch, 4, "av-mru-uconch", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const hTex = sigilTex(scene, "av-mru-hsig", tier === "low" ? 256 : 512, "wave")
  const fTex = sigilTex(scene, "av-mru-fsig", tier === "low" ? 512 : 1024, "wave")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-mru-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 1.4, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-mru-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.0, ring: 0.04 }, null)
  const pool = whirl(k, "upool")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-mru-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? DEEP : RAMP, { tex: k.tex("fx_ripple", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null))
  const fog = smoke(k, "fog", 34, 1.3, FOAM)
  const drops = spray(k, "spray", 180)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#7ee8e0", to: "#053448", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -4, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#8eeee6", to: "#06303a", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const froth = foam(k, "foam", 220)
  const haze = mist(k, "mist", 80)
  const gusts = new Gusts(k, "av-mru-ugust", RIM, FOAM, 3)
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
    const g = levs.take()
    // atrás do alvo (dentro dele o Brutamontes tampava), de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.2
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.set(g.base.x, -g.size, g.base.z)
    g.node.scaling.setAll(0.001)
    // seis tentáculos em roda (o da frente fica de fora: tampava a câmera), subindo um a um
    tents.items.forEach((c, i) => {
      tents.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.5, 0, at.z + Math.cos(ang) * 1.5)
      c.size = H() * (1.3 + (i % 2) * 0.2)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.08
      c.roll = i % 2 ? -1 : 1
      // o nó olha para o centro: a quebra deita o topo sobre ele (o mar se fecha)
      c.yaw = ang + Math.PI
      c.node.position.set(c.base.x, -c.size, c.base.z)
      c.node.scaling.setAll(0.001)
    })
    conchs.items.forEach((r, i) => {
      conchs.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.32
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    pool.mesh.setEnabled(true)
    pool.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.6, at.z), 40)
    froth.fire(tmp.set(at.x, 0.3, at.z), 36)
    drops.fire(tmp.set(at.x, 0.4, at.z), 36)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    haze.fire(tmp.set(at.x, 0.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.42)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** o bote do leviatã: o tridente gigante sobe da água bem atrás do adversário numa estocada para cima */
  const thrust = () => {
    lunged = true
    const c = tridents.take()
    c.base.set(at.x + Math.sin(facing) * 0.9, 0, at.z + Math.cos(facing) * 0.9)
    c.size = H() * 2.2
    c.hold = 1.3
    c.t = 0
    c.roll = 1
    c.yaw = facing + Math.PI
    c.node.position.set(c.base.x, -c.size, c.base.z)
    c.node.scaling.setAll(0.001)
  }

  return {
    ready: Promise.all([levs.ready, tents.ready, tridents.ready, conchs.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // o redemoinho nasce BEM embaixo dos pés do adversário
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
        pool.mesh.setEnabled(false)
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
        floorSigil.m.set(t, fu, 0.8 * (1 - out), out)
        if (pool.mesh.isEnabled()) {
          pool.mesh.scaling.setAll(H() * (1.8 + 2.0 * ease(clamp01((rt - 0.85) / 0.3))))
          pool.mesh.rotation.y -= dt * 2.4
          pool.m.set(t, fu, 0.85 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          pool.mesh.setEnabled(false)
        }
      }
      // tentáculos: sobem da água inclinados para trás e quebram sobre ele (o mar se fecha)
      tents.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        const lean = 0.3 * ease(clamp01((p.t - 0.3) / 0.35)) + pulse(p.t, 0.3, 0.6, 0.2)
        if (surge(p, dt, 0.3, FACE.tentacle, lean)) {
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          ctx.shake(0.06)
        }
        if (!live) tents.hide(p)
        else alive = true
      })
      // o tridente: sobe numa estocada para cima (passa do chão), segura e afunda de volta
      for (const p of tridents.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 10))
        const pop = Math.sin(Math.PI * clamp01((p.t - 0.18) / 0.5)) * p.size * 0.18
        const first = surge(p, dt, 0.18, FACE.trident, -0.06, 1.0, 0.2)
        p.node.position.y += pop
        if (first) {
          drops.fire(tmp.set(p.base.x, 0.4, p.base.z), 36)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          froth.fire(tmp.set(p.base.x, 0.4, p.base.z), 30)
          glow.fire(tmp.set(at.x, H() * 0.8, at.z), 40)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.38)
        }
        if (!live) tridents.hide(p)
        else alive = true
      }
      // jorros de água explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          froth.fire(tmp, 16)
          drops.fire(tmp, 8)
          glow.fire(tmp, 5)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o leviatã: sobe do mar atrás do alvo e, a 1,2 s, dá o bote (a cabeça quebra para a frente) — o tridente sobe
      for (const p of levs.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 30)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          froth.fire(tmp.set(q.base.x, 0.4, q.base.z), 20)
        })
        const sway = Math.sin(Math.max(0, p.t - 0.7) * 1.4) * 0.08 * ease(clamp01((p.t - 0.7) / 0.4))
        const lean = pulse(p.t, 1.1, 0.8, 0.3)
        surge(p, dt, 0.7, FACE.leviathan, lean, 0.9, 0.35)
        p.node.rotation.y += sway * 0.5
        p.node.rotation.z = sway * 0.2
        const mx = p.base.x + Math.sin(p.yaw) * p.size * 0.3
        const mz = p.base.z + Math.cos(p.yaw) * p.size * 0.3
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.05
          froth.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.8, 0.2, p.base.z + (Math.random() - 0.5) * p.size * 0.4), 1)
          if (Math.random() < 0.3) haze.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.8, p.base.z), 1)
        }
        if (!lunged && p.t > 1.2) {
          thrust()
          glow.fire(tmp.set(mx, p.size * 0.6, mz), 40)
          drops.fire(tmp.set(mx, p.size * 0.55, mz), 30)
          haze.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
        }
        if (!live) levs.hide(p)
        else alive = true
      }
      // búzios: orbitam o leviatã em alturas diferentes, rodando
      conchs.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.3 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.6 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.z += dt * 4 * p.roll
        if (!live) conchs.hide(p)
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
        haze.fire(tmp.set(at.x, 1.0, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      levs.tick(t, 1.4 + 0.4 * Math.sin(t * 5))
      tents.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      tridents.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      conchs.tick(t, 1.2 + 0.4 * Math.sin(t * 7))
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
      pool.mesh.setEnabled(false)
      levs.stop()
      tents.stop()
      tridents.stop()
      conchs.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      levs.dispose()
      tents.dispose()
      tridents.dispose()
      conchs.dispose()
      k.dispose()
    },
  }
}

/** Ficha da Maru: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function maruKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: maruSlash }
  if (s.dash) s.dash = { ...s.dash, fx: maruDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: maruShield }
  if (s.ult) s.ult = { ...s.ult, fx: maruUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** A deusa Maru (registry.ts tira o "_jovem"): jovem e adulta. */
export const MARU_SHOW_BODIES = ["maru"]
