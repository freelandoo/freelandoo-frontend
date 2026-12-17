// features/meu-mundo/laminas/combat-av/kits/kragor.ts — Show na luta do deus KRAGOR (jovem e adulto).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → os demais. Identidade
// (signatures.ts kragor: família pedra, lava laranja, chifres nas costas, golpe smash, colunas que sobem girando
// 90°, selo de basalto; nomes "Punho de Basalto", "Golpe de Lava", "Carga do Touro", "Muralha de Basalto";
// recipes.ts "Colunata de Basalto"): peças próprias do Tripo (nº 98–102) de basalto negro com rachaduras de LAVA
// acesas — o chifre de touro, o punho fechado de basalto, o trecho de muralha com o touro em relevo, o ídolo-crânio
// de touro e o meteoro de magma. Movimento próprio: a terra RACHA (fenda de lava no chão), a peça sobe de dentro
// dela GIRANDO um quarto de volta (o parafuso de basalto) e só então bate (o Aurion cai do céu; o Morkhan rompe do
// chão reto). Fora do vampiro, do Brasa, do Rochedo (martelo/coluna), das 3 raposas, da Bruxa, do Morkhan
// (foice/mão/costela/vulto/medalhão) e do Aurion (espadão/lança/escudo-torre/juiz/sol). Lava laranja contida: nada
// de branco estourado. Motor comum em show-motor.ts.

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
  horn: `${SHOW_TRIPO}kragor-chifre-59f651.glb`,
  fist: `${SHOW_TRIPO}kragor-punho-373e1d.glb`,
  wall: `${SHOW_TRIPO}kragor-muralha-fc32bd.glb`,
  bull: `${SHOW_TRIPO}kragor-touro-98345c.glb`,
  magma: `${SHOW_TRIPO}kragor-magma-d65171.glb`,
}

// kragor.pal: #120a06 #6a3a1c #ff7a26 #ffc14d #fff0d0 — lava; o topo das rampas fica em laranja-claro (sem branco)
const RAMP: Ramp = ["#1a0804", "#ff6a14", "#ffc070"]
const RIM: Ramp = ["#200a04", "#ff7a26", "#ffcf8a"]
const DEEP: Ramp = ["#1a0402", "#d8360a", "#ff9a50"]
const DUST: Tone = { grain: "zp_spark", hi: "#ffb070", lo: "#2a1208", smokeHi: "#4a3a32", smokeLo: "#140c08" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó, que é
 * para onde o efeito quer que ela olhe. Conferido pelas 4 vistas no Blender e no jogo. No Babylon o +X do glTF vira
 * −X: peça com a cara em +X usa +π/2.
 */
// conferido pelas 4 vistas: o punho (dedos com as runas), a muralha (touro em relevo) e o ídolo (o rosto) olham para
// +X do arquivo; o chifre é um crescente no plano Y-Z com a ponta para +Z do arquivo (−Z no Babylon), então π vira a
// ponta para o yaw. A muralha fica com −π/2 de propósito (como o escudo do Aurion): a câmera do Escudo está atrás
// dele, e assim vê o touro em relevo, não o verso liso.
const FACE = { horn: Math.PI, fist: Math.PI / 2, wall: -Math.PI / 2, bull: Math.PI / 2 }
/** quarto de volta da subida (a assinatura: o basalto sobe girando, signatures.ts summon.turn) */
const TURN = Math.PI / 2

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Brasas de lava (voam e caem pesadas). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffc070", to: "#6a1a04", size: [0.06, 0.18], life: [0.4, 1.0], speed: [2, 6.5], gravity: -9, up: true, spin: 3, stretch: true }))
}
/** Jorro de lava: bolhas que sobem um pouco e caem (o magma da fenda). */
function lava(k: Kit, name: string, cap = 140) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffa040", to: "#5a1004", size: [0.14, 0.4], life: [0.4, 1.0], speed: [1.2, 3.6], gravity: -4.5, up: true, spin: 2 }))
}
/** Cinza quente subindo devagar. */
function ash(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ff9a50", to: "#2a0c04", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 1.2, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: SigilId = "hexgrid") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 1.05, ring: 0.04 }, null)
}
/**
 * A peça sobe de dentro da fenda GIRANDO um quarto de volta (o parafuso de basalto): de `depth` × tamanho abaixo do
 * chão até a base no chão, em `rise` s; o giro some junto com a subida. `face` = giro do arquivo (no inner), `lean`
 * = inclinação do topo para o yaw do nó. Devolve true no quadro em que termina de subir.
 */
function erupt(p: Piece, dt: number, rise: number, face: number, lean = 0, depth = 0.9, turn = TURN) {
  const was = p.t - dt
  const u = ease(clamp01(p.t / rise))
  p.node.position.set(p.base.x, -p.size * depth * (1 - u) - p.size * 0.04, p.base.z)
  p.node.rotation.set(lean, p.yaw + turn * (1 - u) * (p.roll >= 0 ? 1 : -1), 0)
  p.inner.rotation.y = face
  return was < rise && p.t >= rise
}

// ─────────────────────────── CORTE: Golpe de Lava ───────────────────────────
// Da mão saem dois arcos (lava e brasa funda) finos→grossos e o meteoro de magma voa rolando na linha do golpe. No
// alvo a terra RACHA (fenda de lava) e dois PUNHOS de basalto sobem DOS LADOS dele girando um quarto de volta (o
// corte é de perto: deuses são grandes, então 2,1 m para os lados); a 0,55 s os dois se inclinam para ele e batem
// (o smash), quatro chifres sobem atrás em parafuso. Fica ~2 s e afunda de volta na fenda.

function kragorSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-krg-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? DEEP : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.95 }, null))
  const trail = k.part(taperStrip(scene, "av-krg-trail", 0.02, 0.85), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null)
  const flyer = new Solids(k, URL.magma, 1, "av-krg-sfly", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.4] })
  const fists = new Solids(k, URL.fist, 2, "av-krg-sfist", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.6] })
  const horns = new Solids(k, URL.horn, 4, "av-krg-shorn", { rim: DEEP, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const crack = sigilFloor(k, "scrack", 512, DEEP, "cracks")
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "hexgrid")
  const chips = shards(k, "chips", 60, DUST)
  const fog = smoke(k, "fog", 26, 1.1, DUST)
  const fire = sparks(k, "spark", 120)
  const burn = lava(k, "lava", 120)
  const dust = ash(k, "ash", 40)
  const gusts = new Gusts(k, "av-krg-sgust", RIM, DUST, 4)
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
  let smashDone = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, fists.ready, horns.ready]),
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
        p.spin = 9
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
        smashDone = false
        // os dois punhos: DOS LADOS do alvo, subindo da fenda girando; olham para ele
        fists.items.forEach((p, i) => {
          fists.use(p)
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
        // chifres atrás e nos cantos de trás, ponta para cima, em parafuso
        horns.items.forEach((p, i) => {
          horns.use(p)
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
        crack.mesh.setEnabled(true)
        crack.mesh.position.set(hit.x, 0.05, hit.z)
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        fire.fire(tmp.set(hit.x, 0.6, hit.z), 26)
        burn.fire(tmp.set(hit.x, 0.3, hit.z), 20)
        chips.fire(tmp.set(hit.x, 0.3, hit.z), 20)
        gusts.fire(hit.x, hit.z, 4.2)
        ctx.shake(0.22)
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
      // o meteoro de magma voa rolando na linha do golpe, soltando lava
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.5, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.x += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          burn.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // punhos: sobem girando em 0,3 s; a 0,55 s se inclinam para ele e batem (o smash)
      for (const p of fists.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 5))
        const lean = ease(clamp01((p.t - 0.55) / 0.12)) * 0.42 - ease(clamp01((p.t - 0.85) / 0.4)) * 0.12
        if (erupt(p, dt, 0.3, FACE.fist, lean + Math.sin(t * 7 + p.seed * 5) * 0.012)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 16)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 5)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 14)
          gusts.fire(p.base.x, p.base.z, 2.4)
          ctx.shake(0.18)
        }
        if (!smashDone && p.t > 0.67) {
          smashDone = true
          fire.fire(tmp.set(hit.x, H() * 0.9, hit.z), 30)
          burn.fire(tmp.set(hit.x, H() * 0.6, hit.z), 24)
          chips.fire(tmp.set(hit.x, H() * 0.8, hit.z), 20)
          dust.fire(tmp.set(hit.x, H() * 1.2, hit.z), 16)
          gusts.fire(hit.x, hit.z, 3.4)
          ctx.shake(0.26)
        }
        if (!live) fists.hide(p)
        else alive = true
      }
      for (const p of horns.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (erupt(p, dt, 0.28, FACE.horn, 0.12)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
        }
        if (!live) horns.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.2) / 0.6)
        crack.mesh.scaling.setAll(H() * (1.2 + 2.0 * ease(clamp01(floorT / 0.25))))
        crack.m.set(t, clamp01(floorT / 0.2), 0.9 * (1 - out), out)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.4 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 0.8
        floor.m.set(t, clamp01(floorT / 0.3), 0.6 * (1 - out), out)
        if (out >= 1) {
          crack.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.2 + 0.3 * Math.sin(t * 8))
      fists.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      horns.tick(t, 0.8 + 0.25 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      crack.mesh.setEnabled(false)
      floor.mesh.setEnabled(false)
      flyer.stop()
      fists.stop()
      horns.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      fists.dispose()
      horns.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Carga do Touro ───────────────────────────
// Enquanto ele arranca, chifres de basalto rompem a terra pelo caminho (lados alternados) girando um quarto de
// volta, a ponta aberta para fora — o rastro do touro —, com rastro de lava no chão. Na chegada, os do caminho
// afundam e, um a um, no ritmo do dano em parcelas (drip), outros chifres rompem em volta do adversário (atrás e
// dos lados) e chifram: sobem rápidos inclinados para ele.

function kragorDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.horn, NV, "av-krg-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const hits = new Solids(k, URL.horn, NV, "av-krg-dhit", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.6, 2.8] })
  const trail = k.part(taperStrip(scene, "av-krg-dtrail", 0.03, 1.4), "ribbon", DEEP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const wake = k.part(taperStrip(scene, "av-krg-wake", 0.02, 1.0), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.7 }, null)
  const gusts = new Gusts(k, "av-krg-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const burn = lava(k, "lava", 200)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 50, DUST)
  const dust = ash(k, "ash", 40)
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
    p.roll = s
    // o topo abre para fora do caminho
    p.yaw = yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2)
    p.node.position.set(x, -p.size, z)
    p.node.scaling.setAll(0.001)
    dropped++
  }

  /** um chifre rompe em volta dele (atrás e dos lados: na frente tampa a câmera), inclinado para ele */
  const strike = (n: number) => {
    const p = hits.take()
    // yaw aponta dele para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.7, -1.7][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 1.0, 0, foe.z + Math.cos(ang) * 1.0)
    p.size = H() * 1.5
    p.hold = 0.75
    p.t = 0
    p.roll = n % 2 ? -1 : 1
    // o nó olha para o centro (o adversário): a inclinação deita o topo sobre ele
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
        burn.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        chips.fire(tmp.set(a.at.x, 0.3, a.at.z), 10)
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
        if (m === "impact") ctx.shake(0.22)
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
          burn.fire(tmp.set(at.x, 0.3, at.z), 2)
          motes.fire(tmp.set(at.x, 0.4, at.z), 1)
          chips.fire(tmp.set(at.x, 0.2, at.z), 1)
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
      // os chifres do adversário: espera e um a cada 0,12 s (o ritmo do drip)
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
        if (erupt(p, dt, 0.2, FACE.horn, 0.22)) {
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
          gusts.fire(p.base.x, p.base.z, 2.0)
        }
        if (p.out === 0 && Math.random() < 0.15) burn.fire(tmp.set(p.base.x, 0.2, p.base.z), 1)
        if (!live) path.hide(p)
        else alive = true
      }
      for (const p of hits.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (erupt(p, dt, 0.14, FACE.horn, 0.32, 0.9, TURN * 0.6)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          burn.fire(tmp.set(foe.x, H() * 0.4, foe.z), 12)
          motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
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

// ─────────────────────────── ESCUDO: Muralha de Basalto ───────────────────────────
// A terra racha em roda dele e quatro trechos de muralha de basalto com o touro em relevo sobem de lado (de quina) e
// GIRAM um quarto de volta até fecharem de frente para fora (na frente e dos lados: a câmera do escudo fica ATRÁS
// dele); selo de basalto no chão, um arco de lava atrás, três meteoros de magma orbitam rolando, cinza quente subindo.
// Golpe recebido: a lava das fendas acende e a muralha treme.

function kragorShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const walls = new Solids(k, URL.wall, NS, "av-krg-hwall", { rim: RIM, rimGain: 0.55, grain: "zp_spark", vein: [1.2, 2.2] })
  const rocks = new Solids(k, URL.magma, NG, "av-krg-hrock", { rim: DEEP, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const guard = k.part(taperArc(scene, "av-krg-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", DEEP, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "hexgrid")
  const crack = sigilFloor(k, "hcrack", 512, DEEP, "cracks")
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const burn = lava(k, "lava", 80)
  const dust = ash(k, "ash", 60)
  const chips = shards(k, "chips", 40, DUST)
  const gusts = new Gusts(k, "av-krg-hgust", RIM, DUST, 2)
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
    crack.mesh.position.set(at.x, 0.045, at.z)
    guard.mesh.position.set(at.x - Math.sin(facing) * 0.35, 0.25, at.z - Math.cos(facing) * 0.35)
    guard.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI, 0)
  }

  return {
    ready: Promise.all([walls.ready, rocks.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        walls.items.forEach((p, i) => {
          walls.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 1.0 : 1.1)
          p.hold = -1
          p.t = -i * 0.08
          p.node.scaling.setAll(0.001)
        })
        rocks.items.forEach((p, i) => {
          rocks.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.3
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        crack.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        up.fire(tmp.set(at.x, 0.3, at.z), 20)
        burn.fire(tmp.set(at.x, 0.3, at.z), 16)
        chips.fire(tmp.set(at.x, 0.3, at.z), 14)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.16)
      } else if (m === "hit") {
        flash = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
        chips.fire(a.at, 6)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        walls.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        rocks.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      // muralhas: sobem de quina da fenda e giram um quarto de volta até fecharem de frente para FORA
      walls.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.4
        const z = at.z + Math.cos(ang) * 1.4
        if (first && p.t > 0) {
          fog.fire(tmp.set(x, 0.2, z), 4)
          burn.fire(tmp.set(x, 0.2, z), 6)
          chips.fire(tmp.set(x, 0.3, z), 5)
        }
        const u = ease(clamp01(p.t / 0.45))
        p.node.position.set(x, -p.size * 0.5 * (1 - u), z)
        p.node.rotation.set(-0.06, ang + TURN * (1 - u) * (i % 2 ? -1 : 1), Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 5))
        p.inner.rotation.y = FACE.wall
        if (!live) walls.hide(p)
        else alive = true
      })
      // meteoros de magma em órbita (alturas alternadas), rolando
      rocks.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.3 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.x += dt * (i % 2 ? -3 : 3) * (1 + flash)
        if (!live) rocks.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.6, 0.1, at.z + Math.cos(a) * 1.6), 1)
        if (Math.random() < 0.4) burn.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.1, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.3) dust.fire(tmp.set(at.x + Math.sin(a) * 1.2, 0.3, at.z + Math.cos(a) * 1.2), 1)
      }
      walls.tick(t, 0.7 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      rocks.tick(t, 1.2 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      const u = upT - 0.12
      guard.m.set(t, clamp01(u), u < 0 ? 0 : 0.8 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
      if (out >= 1) guard.mesh.setEnabled(false)
      floor.mesh.scaling.setAll(H() * 1.8 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.6 + flash * 0.2) * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.6
      crack.mesh.scaling.setAll(H() * 2.4 * (0.4 + 0.6 * ease(clamp01(upT / 0.25))))
      crack.m.set(t, clamp01(upT / 0.25), (0.75 + flash * 0.25) * (1 - out), out)
      if (out >= 1) {
        floor.mesh.setEnabled(false)
        crack.mesh.setEnabled(false)
      }
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      walls.stop()
      rocks.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      walls.dispose()
      rocks.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Punho de Basalto ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan/Aurion, 17/12): ergue a mão (RCast) com um selo de
// basalto PEQUENO colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: a terra
// RACHA embaixo dos pés DELE (fenda de lava + selo), seis chifres sobem em roda girando em parafuso e se fecham sobre
// ele (a arena do touro), o ÍDOLO-TOURO de basalto sobe da lava atrás dele e, a 1,2 s, urra (inclina, lava dos
// olhos): o PUNHO de basalto gigante rompe a terra bem atrás do adversário num soco para cima e cai de volta;
// jorros de lava explodem nele no ritmo do dano em parcelas; quatro meteoros de magma orbitam o ídolo; tela um pouco
// escura, vento, cinza e poeira.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o ídolo nasce atrás do alvo (m) */
const BACK = 3.0
const NR = 6

function kragorUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const bulls = new Solids(k, URL.bull, 1, "av-krg-bull", { rim: RIM, rimGain: 1.5, grain: "zp_spark", vein: [1.6, 2.8] })
  const horns = new Solids(k, URL.horn, NR, "av-krg-uhorn", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.6] })
  const fists = new Solids(k, URL.fist, 1, "av-krg-ufist", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.6, 2.8] })
  const rocks = new Solids(k, URL.magma, 4, "av-krg-urock", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const hTex = sigilTex(scene, "av-krg-hsig", tier === "low" ? 256 : 512, "hexgrid")
  const fTex = sigilTex(scene, "av-krg-fsig", tier === "low" ? 512 : 1024, "hexgrid")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-krg-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 1.5, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-krg-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.0, ring: 0.04 }, null)
  const floor = sigilFloor(k, "ufloor", 1024, DEEP, "cracks")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-krg-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? DEEP : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null))
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const chips = shards(k, "chips", 80, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#ffb060", to: "#5a1404", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -4, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#ffc070", to: "#6a1a04", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const burn = lava(k, "lava", 220)
  const dust = ash(k, "ash", 80)
  const gusts = new Gusts(k, "av-krg-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let roared = false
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
    const g = bulls.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande, de cara para quem lançou
    g.base.set(at.x + Math.sin(facing) * BACK, 0, at.z + Math.cos(facing) * BACK)
    g.size = H() * 2.5
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.set(g.base.x, -g.size, g.base.z)
    g.node.scaling.setAll(0.001)
    // seis chifres em roda (o da frente fica de fora: tampava a câmera), subindo um a um em parafuso
    horns.items.forEach((c, i) => {
      horns.use(c)
      const ang = facing + Math.PI + (i - (NR - 1) / 2) * 0.95
      c.base.set(at.x + Math.sin(ang) * 1.5, 0, at.z + Math.cos(ang) * 1.5)
      c.size = H() * (1.3 + (i % 2) * 0.2)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - i * 0.08
      c.roll = i % 2 ? -1 : 1
      // o nó olha para o centro: a inclinação deita o topo sobre ele (a arena se fecha)
      c.yaw = ang + Math.PI
      c.node.position.set(c.base.x, -c.size, c.base.z)
      c.node.scaling.setAll(0.001)
    })
    rocks.items.forEach((r, i) => {
      rocks.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.34
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.6, at.z), 40)
    burn.fire(tmp.set(at.x, 0.3, at.z), 36)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    chips.fire(tmp.set(at.x, 0.4, at.z), 36)
    dust.fire(tmp.set(at.x, 0.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.45)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** o urro do ídolo: o punho de basalto gigante rompe a terra bem atrás do adversário num soco para cima */
  const punch = () => {
    roared = true
    const c = fists.take()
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
    ready: Promise.all([bulls.ready, horns.ready, fists.ready, rocks.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // a fenda nasce BEM embaixo dos pés do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        roared = false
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
        floorSigil.m.set(t, fu, 0.8 * (1 - out), out)
        if (floor.mesh.isEnabled()) {
          floor.mesh.scaling.setAll(H() * (1.8 + 2.0 * ease(clamp01((rt - 0.85) / 0.25))))
          floor.m.set(t, fu, 0.85 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // chifres: sobem da fenda em parafuso e se deitam sobre ele (a arena do touro)
      horns.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        const lean = 0.34 * ease(clamp01((p.t - 0.3) / 0.3))
        if (erupt(p, dt, 0.3, FACE.horn, lean + Math.sin(t * 6 + p.seed * 4) * 0.01)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          ctx.shake(0.06)
        }
        if (!live) horns.hide(p)
        else alive = true
      })
      // o punho: rompe num soco para cima (passa do chão), segura e afunda de volta
      for (const p of fists.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 10))
        const pop = Math.sin(Math.PI * clamp01((p.t - 0.18) / 0.5)) * p.size * 0.18
        const first = erupt(p, dt, 0.18, FACE.fist, -0.08, 1.0, TURN * 0.5)
        p.node.position.y += pop
        if (first) {
          chips.fire(tmp.set(p.base.x, 0.4, p.base.z), 36)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          burn.fire(tmp.set(p.base.x, 0.4, p.base.z), 30)
          glow.fire(tmp.set(at.x, H() * 0.8, at.z), 40)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.4)
        }
        if (!live) fists.hide(p)
        else alive = true
      }
      // jorros de lava explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 16)
          glow.fire(tmp, 6)
          chips.fire(tmp, 5)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o ídolo-touro: sobe da lava atrás do alvo e, a 1,2 s, urra (inclina para a frente) — o punho rompe
      for (const p of bulls.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 30)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          burn.fire(tmp.set(q.base.x, 0.4, q.base.z), 20)
        })
        const sway = Math.sin(Math.max(0, p.t - 0.7) * 1.4) * 0.08 * ease(clamp01((p.t - 0.7) / 0.4))
        const lean = 0.14 * Math.sin(Math.PI * clamp01((p.t - 1.1) / 0.7))
        erupt(p, dt, 0.7, FACE.bull, lean, 0.9, TURN * 0.5)
        p.node.rotation.y += sway * 0.5
        p.node.rotation.z = sway * 0.2
        const ex = p.base.x + Math.sin(p.yaw) * p.size * 0.25
        const ez = p.base.z + Math.cos(p.yaw) * p.size * 0.25
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.05
          burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.8, 0.2, p.base.z + (Math.random() - 0.5) * p.size * 0.4), 1)
          if (Math.random() < 0.3) dust.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.8, p.base.z), 1)
        }
        if (!roared && p.t > 1.2) {
          punch()
          glow.fire(tmp.set(ex, p.size * 0.6, ez), 40)
          burn.fire(tmp.set(ex, p.size * 0.55, ez), 24)
          dust.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
        }
        if (!live) bulls.hide(p)
        else alive = true
      }
      // meteoros de magma: orbitam o ídolo em alturas diferentes, rolando
      rocks.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.3 * p.roll
        const r = H() * 1.4
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.6 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.x += dt * 4 * p.roll
        if (!live) rocks.hide(p)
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
        dust.fire(tmp.set(at.x, 1.0, at.z), 16)
      }
      if (gusts.step(t, dt)) alive = true
      bulls.tick(t, 1.5 + 0.4 * Math.sin(t * 5))
      horns.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      fists.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      rocks.tick(t, 1.2 + 0.4 * Math.sin(t * 7))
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
      bulls.stop()
      horns.stop()
      fists.stop()
      rocks.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      bulls.dispose()
      horns.dispose()
      fists.dispose()
      rocks.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Kragor: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function kragorKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: kragorSlash }
  if (s.dash) s.dash = { ...s.dash, fx: kragorDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: kragorShield }
  if (s.ult) s.ult = { ...s.ult, fx: kragorUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** O deus Kragor (registry.ts tira o "_jovem"): jovem e adulto. */
export const KRAGOR_SHOW_BODIES = ["kragor"]
