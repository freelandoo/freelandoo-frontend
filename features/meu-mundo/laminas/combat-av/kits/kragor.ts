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
// de branco estourado. Motor comum em show-motor.ts. 18/12 (Alex: "cada deus diferente"): tudo vem de BAIXO — o
// ídolo rompe debaixo do alvo, o punho num uppercut do chão, a crista de chifres na frente dele, o anel de muralha.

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
// Refeito em 18/12 (Alex: cada deus diferente): o golpe é um UPPERCUT DO CHÃO. Da mão saem os arcos do golpe e uma
// rachadura de lava corre pelo chão na linha; no alvo a terra estufa e racha e UM punho de basalto gigante rompe
// DEBAIXO dele num soco para cima (sobe além do chão, gira o quarto de volta do parafuso), pedras e lava voando para
// todo lado; fica um instante no alto e afunda de volta na fenda. Nada dos lados, nada em X.

function kragorSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-krg-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? DEEP : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.95 }, null))
  const rift = k.part(taperStrip(scene, "av-krg-rift", 0.05, 0.55), "ribbon", DEEP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.6, taper: 0.06, gain: 1.1 }, null)
  const fist = new Solids(k, URL.fist, 1, "av-krg-sfist", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.6, 2.8] })
  const stones = new Solids(k, URL.magma, 4, "av-krg-sstone", { rim: DEEP, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.4] })
  const crack = sigilFloor(k, "scrack", 512, DEEP, "cracks")
  const chips = shards(k, "chips", 70, DUST)
  const fog = smoke(k, "fog", 30, 1.2, DUST)
  const fire = sparks(k, "spark", 140)
  const burn = lava(k, "lava", 140)
  const dust = ash(k, "ash", 40)
  const gusts = new Gusts(k, "av-krg-sgust", RIM, DUST, 3)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  const vel = stones.items.map(() => new Vector3())
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let riftT = -1
  let floorT = -1
  let flying = false
  let puff = 0
  let punched = false

  const placeRift = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    rift.mesh.position.set(start.x, 0.045, start.z)
    rift.mesh.rotation.set(0, yaw, 0)
    rift.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([fist.ready, stones.ready]),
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
        const hand = t - castAt < 1.2 ? castHand : handOf(ctx, a.at, yaw, tmp)
        arcs.forEach((p, i) => {
          p.mesh.position.set(hand.x - Math.sin(yaw) * 0.6, hand.y - 1.2 - i * 0.2, hand.z - Math.cos(yaw) * 0.6)
          p.mesh.rotation.set(-1.1, yaw, i ? 0.35 : -0.25)
          p.mesh.setEnabled(true)
        })
        start.set(a.at.x, 0, a.at.z)
        head.copyFrom(start)
        arcT = 0
        riftT = 0
        flying = true
        rift.mesh.setEnabled(true)
        placeRift()
        fire.fire(hand, 12)
        chips.fire(tmp.set(start.x, 0.2, start.z), 8)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        riftT = Math.max(riftT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        head.copyFrom(hit)
        placeRift()
        // o chão estufa e racha; o punho vem 0,12 s depois
        floorT = 0
        crack.mesh.setEnabled(true)
        crack.mesh.position.set(hit.x, 0.05, hit.z)
        const p = fist.items[0]
        fist.use(p)
        p.base.copyFrom(hit)
        p.size = H() * 1.7
        p.hold = 0.55
        p.t = -0.12
        p.roll = 1
        p.yaw = yaw + Math.PI
        p.node.scaling.setAll(0.001)
        punched = false
        chips.fire(tmp.set(hit.x, 0.2, hit.z), 14)
        fog.fire(tmp.set(hit.x, 0.2, hit.z), 6)
        burn.fire(tmp.set(hit.x, 0.2, hit.z), 10)
        ctx.shake(0.12)
      }
    },
    track(_id: number, at: Vector3) {
      if (!flying) return
      head.set(at.x, 0, at.z)
      placeRift()
      puff -= 1 / 60
      if (puff <= 0) {
        puff = 0.04
        burn.fire(tmp.set(at.x, 0.1, at.z), 2)
        if (Math.random() < 0.5) chips.fire(tmp.set(at.x, 0.1, at.z), 1)
      }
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
      if (riftT >= 0) {
        if (!flying) riftT += dt
        const fade = clamp01((riftT - 0.5) / 1.2)
        rift.m.set(t, 1, 0.9 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          rift.mesh.setEnabled(false)
          riftT = -1
        } else alive = true
      }
      // o punho: rompe de baixo num soco para cima (0,16 s), passa do chão, segura no alto e volta para a fenda
      for (const p of fist.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.04, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8))
        const u = clamp01(p.t / 0.16)
        const up = backOut(u)
        const y = -p.size * 0.9 * (1 - up) + p.size * 0.18 * up - p.size * 0.9 * ease(p.out)
        p.node.position.set(p.base.x, y, p.base.z)
        p.node.rotation.set(0, p.yaw + TURN * (1 - ease(u)), Math.sin(t * 9) * 0.02)
        p.inner.rotation.y = FACE.fist
        if (!punched && p.t >= 0.1) {
          punched = true
          chips.fire(tmp.set(hit.x, 0.5, hit.z), 36)
          fire.fire(tmp.set(hit.x, H() * 0.7, hit.z), 30)
          burn.fire(tmp.set(hit.x, 0.4, hit.z), 26)
          fog.fire(tmp.set(hit.x, 0.3, hit.z), 12)
          dust.fire(tmp.set(hit.x, H() * 1.6, hit.z), 14)
          gusts.fire(hit.x, hit.z, 5)
          ctx.shake(0.42)
          ctx.hitStop(0.07)
          // pedras de magma arrancadas do chão voando para cima e para os lados
          stones.items.forEach((s, i) => {
            stones.use(s)
            const ang = yaw + Math.PI + (i - 1.5) * 0.9
            s.base.set(hit.x + Math.sin(ang) * 0.3, 0.3, hit.z + Math.cos(ang) * 0.3)
            s.size = H() * (0.22 + 0.06 * (i % 2))
            s.hold = 0.9
            s.spin = 6 + i * 2
            vel[i].set(Math.sin(ang) * (2.2 + i * 0.3), 6.5 + (i % 2) * 1.5, Math.cos(ang) * (2.2 + i * 0.3))
            s.node.position.copyFrom(s.base)
          })
        }
        if (!live) fist.hide(p)
        else alive = true
      }
      stones.items.forEach((s, i) => {
        if (!s.on) return
        const live = grow(s, dt, 0.05)
        vel[i].y -= 14 * dt
        s.base.addInPlace(tmp.copyFrom(vel[i]).scaleInPlace(dt))
        if (s.base.y < 0.05) {
          s.base.y = 0.05
          vel[i].set(vel[i].x * 0.3, Math.abs(vel[i].y) * 0.25, vel[i].z * 0.3)
        }
        s.node.position.copyFrom(s.base)
        s.inner.rotation.x += dt * s.spin
        s.inner.rotation.z += dt * s.spin * 0.6
        if (Math.random() < 0.3) burn.fire(tmp.copyFrom(s.base), 1)
        if (!live) stones.hide(s)
        else alive = true
      })
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.2) / 0.6)
        crack.mesh.scaling.setAll(H() * (0.6 + 1.8 * ease(clamp01(floorT / 0.2))))
        crack.m.set(t, clamp01(floorT / 0.15), 0.9 * (1 - out), out)
        if (out >= 1) {
          crack.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      fist.tick(t, 1.2 + 0.4 * Math.sin(t * 8))
      stones.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      flying = false
      arcT = riftT = floorT = -1
      crack.mesh.setEnabled(false)
      rift.mesh.setEnabled(false)
      fist.stop()
      stones.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      fist.dispose()
      stones.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Carga do Touro ───────────────────────────
// Refeito em 18/12: uma CRISTA de chifres corre NA FRENTE dele rasgando o chão — a barbatana do touro: chifres rompem
// a terra um passo à frente dele, ponta para a frente, e afundam quando ele passa, com rastro de lava atrás. Na
// chegada, no ritmo do dano em parcelas (drip), a terra estoura debaixo do adversário em jorros de lava que arremessam
// pedras de magma para cima. Nada cai nem sobe em volta dele.

function kragorDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NC = 7
  const NV = 5
  const crest = new Solids(k, URL.horn, NC, "av-krg-dcrest", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.4, 2.4] })
  const rocks = new Solids(k, URL.magma, NV, "av-krg-drock", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.6, 2.8] })
  const trail = k.part(taperStrip(scene, "av-krg-dtrail", 0.03, 1.2), "ribbon", DEEP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const tear = k.part(taperStrip(scene, "av-krg-tear", 0.45, 0.05), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-5, 0], tile: [2, 1], noise: 0.6, taper: 0.06, gain: 1.2 }, null)
  const gusts = new Gusts(k, "av-krg-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const burn = lava(k, "lava", 220)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 60, DUST)
  const dust = ash(k, "ash", 40)
  const start = new Vector3()
  const at = new Vector3()
  const last = new Vector3()
  const foe = new Vector3()
  const tmp = new Vector3()
  const vel = rocks.items.map(() => new Vector3())
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let puff = 0
  let volley = -1
  let volleyN = 0
  let n = 0

  /** um chifre da crista rompe 0,9 m à frente dele, ponta para a frente, e afunda logo */
  const horn = () => {
    const p = crest.take()
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    const d = 0.9 + (n % 2) * 0.25
    p.base.set(at.x + fx * d, 0, at.z + fz * d)
    p.size = H() * (0.75 + 0.15 * ((n * 7) % 3) / 2)
    p.hold = 0.12
    p.t = 0
    p.roll = n % 2 ? 1 : -1
    p.yaw = yaw
    p.node.scaling.setAll(0.001)
    p.node.position.set(p.base.x, -p.size, p.base.z)
    chips.fire(tmp.set(p.base.x, 0.15, p.base.z), 5)
    burn.fire(tmp.set(p.base.x, 0.1, p.base.z), 3)
    n++
  }

  /** a terra estoura debaixo dele: jorro de lava e uma pedra de magma arremessada */
  const geyser = (i: number) => {
    const s = rocks.take()
    const j = rocks.items.indexOf(s)
    const ang = yaw + Math.PI + (i - 2) * 0.7
    s.base.set(foe.x + Math.sin(ang) * 0.25, 0.2, foe.z + Math.cos(ang) * 0.25)
    s.size = H() * 0.3
    s.hold = 0.8
    s.t = 0
    s.spin = 5 + i
    vel[j].set(Math.sin(ang) * 1.6, 7 + (i % 2), Math.cos(ang) * 1.6)
    s.node.position.copyFrom(s.base)
    s.node.scaling.setAll(0.001)
    burn.fire(tmp.set(foe.x, 0.3, foe.z), 22)
    chips.fire(tmp.set(foe.x, 0.3, foe.z), 10)
    fog.fire(tmp.set(foe.x, 0.2, foe.z), 4)
    motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
    gusts.fire(foe.x, foe.z, 2.2)
    ctx.shake(0.12)
  }

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
    // o rasgo no chão vai NA FRENTE dele (da posição dele até a crista)
    tear.mesh.position.set(at.x, 0.05, at.z)
    tear.mesh.rotation.set(0, yaw, 0)
    tear.mesh.scaling.set(1, 1, 1.3)
    if (Math.hypot(at.x - last.x, at.z - last.z) > 0.32) {
      last.copyFrom(at)
      horn()
    }
  }

  return {
    ready: Promise.all([crest.ready, rocks.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        n = 0
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        last.copyFrom(a.at)
        trail.mesh.setEnabled(true)
        tear.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.4)
        burn.fire(tmp.set(a.at.x, 0.3, a.at.z), 12)
        place()
        horn()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        burn.fire(tmp.set(at.x, 0.4, at.z), 14)
        dust.fire(tmp.set(at.x, 1.8, at.z), 12)
        chips.fire(tmp.set(at.x, 0.6, at.z), 16)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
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
        tear.m.set(t, t, 1, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.04
          burn.fire(tmp.set(at.x + Math.sin(yaw) * 0.9, 0.2, at.z + Math.cos(yaw) * 0.9), 2)
          chips.fire(tmp.set(at.x + Math.sin(yaw) * 0.9, 0.15, at.z + Math.cos(yaw) * 0.9), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        const tu = clamp01(fadeT / 0.25)
        trail.m.set(t, 1, 0.9 * (1 - u * 0.5), u, 1.05, 0)
        tear.m.set(t, 1, 1 - tu, tu, 1.05, 0)
        if (tu >= 1) tear.mesh.setEnabled(false)
        if (u >= 1 && !crest.any() && !rocks.any()) {
          trail.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.33 + volleyN * 0.12) geyser(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      // a crista: cada chifre rompe rápido (0,08 s) girando o parafuso, segura um nada e afunda
      for (const p of crest.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.04)
        const u = clamp01(p.t / 0.08)
        const y = -p.size * 0.6 * (1 - ease(u)) - p.size * 0.15 - p.size * 0.6 * ease(p.out)
        p.node.position.set(p.base.x, y, p.base.z)
        p.node.rotation.set(0, p.yaw + TURN * 0.4 * (1 - u) * p.roll, -0.25)
        p.inner.rotation.y = FACE.horn
        if (!live) crest.hide(p)
        else alive = true
      }
      rocks.items.forEach((s, i) => {
        if (!s.on) return
        const live = grow(s, dt, 0.05)
        vel[i].y -= 14 * dt
        s.base.addInPlace(tmp.copyFrom(vel[i]).scaleInPlace(dt))
        if (s.base.y < 0.05) {
          s.base.y = 0.05
          vel[i].set(vel[i].x * 0.3, Math.abs(vel[i].y) * 0.25, vel[i].z * 0.3)
        }
        s.node.position.copyFrom(s.base)
        s.inner.rotation.x += dt * s.spin
        s.inner.rotation.y += dt * s.spin * 0.5
        if (Math.random() < 0.35) burn.fire(tmp.copyFrom(s.base), 1)
        if (!live) rocks.hide(s)
        else alive = true
      })
      crest.tick(t, 1.0 + 0.3 * Math.sin(t * 9))
      rocks.tick(t, 1.2 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      gusts.stop()
      crest.stop()
      rocks.stop()
      k.stop()
    },
    dispose() {
      crest.dispose()
      rocks.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Muralha de Basalto ───────────────────────────
// Refeito em 18/12: um ANEL COMPLETO de muralha (360°) sobe em volta dele — oito trechos de basalto com o touro em
// relevo rompem a fenda circular em sequência, girando o quarto de volta do parafuso, e fecham a roda virados para
// fora. Baixos (à altura do peito) para a câmera de trás ver por cima. A lava da fenda circular acende entre eles.
// Golpe recebido: a lava acende e a roda inteira treme. Nada em órbita.

function kragorShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 8
  const R = 1.45
  const walls = new Solids(k, URL.wall, NS, "av-krg-hwall", { rim: RIM, rimGain: 0.6, grain: "zp_spark", vein: [1.2, 2.4] })
  const crack = sigilFloor(k, "hcrack", 512, DEEP, "cracks")
  const fog = smoke(k, "fog", 30, 1, DUST)
  const up = sparks(k, "up", 100)
  const burn = lava(k, "lava", 100)
  const dust = ash(k, "ash", 60)
  const chips = shards(k, "chips", 50, DUST)
  const gusts = new Gusts(k, "av-krg-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let moteT = 0

  return {
    ready: walls.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        // em sequência, a partir da frente, alternando os dois lados até fechar atrás
        walls.items.forEach((p, i) => {
          walls.use(p)
          const k2 = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
          p.roll = (k2 / NS) * Math.PI * 2
          p.size = H() * 0.8
          p.hold = -1
          p.t = -Math.abs(k2) * 0.05
          p.node.scaling.setAll(0.001)
        })
        crack.mesh.setEnabled(true)
        crack.mesh.position.set(at.x, 0.045, at.z)
        fog.fire(tmp.set(at.x, 0.2, at.z), 12)
        chips.fire(tmp.set(at.x, 0.2, at.z), 14)
        burn.fire(tmp.set(at.x, 0.2, at.z), 14)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.22)
      } else if (m === "hit") {
        flash = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        walls.items.forEach((p, i) => (p.hold = Math.max(0, p.t - 0.3) + 0.9 + (i % 4) * 0.04))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      crack.mesh.position.set(at.x, 0.045, at.z)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      walls.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.04, (q) => fog.fire(tmp.set(q.node.position.x, 0.3, q.node.position.z), 4))
        const ang = facing + p.roll
        p.base.set(at.x + Math.sin(ang) * R, 0, at.z + Math.cos(ang) * R)
        if (first && p.t > 0) {
          chips.fire(tmp.set(p.base.x, 0.2, p.base.z), 6)
          burn.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
          ctx.shake(0.05)
        }
        // sobe girando da fenda e, ao sair, afunda de volta
        const u = ease(clamp01(p.t / 0.28))
        p.node.position.set(p.base.x, -p.size * 0.9 * (1 - u) - p.size * 0.05 - p.size * 0.8 * ease(p.out), p.base.z)
        p.node.rotation.set(0, ang + TURN * (1 - u) + Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 5), Math.sin(t * 11 + p.seed * 3) * 0.006 * flash * 4)
        p.inner.rotation.y = FACE.wall
        if (!live) walls.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        burn.fire(tmp.set(at.x + Math.sin(a) * R, 0.1, at.z + Math.cos(a) * R), 1)
        if (Math.random() < 0.4) up.fire(tmp.set(at.x + Math.sin(a) * R, H() * 0.7, at.z + Math.cos(a) * R), 1)
        if (Math.random() < 0.3) dust.fire(tmp.set(at.x + Math.sin(a) * R * 0.8, H() * 0.4, at.z + Math.cos(a) * R * 0.8), 1)
      }
      walls.tick(t, 0.8 + flash * 1.4 + 0.2 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      crack.mesh.scaling.setAll(H() * 2.1 * (0.4 + 0.6 * ease(clamp01(upT / 0.25))))
      crack.m.set(t, clamp01(upT / 0.25), (0.8 + flash * 0.2) * (1 - out), out)
      if (out >= 1) crack.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      crack.mesh.setEnabled(false)
      walls.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      walls.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Punho de Basalto ───────────────────────────
// Refeito em 18/12 (Alex: "em outro sai de baixo"; nada de selo desenhado): ele SOCA O CHÃO (XSmash) e uma RACHADURA
// DE LAVA corre do punho até o adversário, rasgando a terra, e abre um círculo rachado debaixo dele. A 0,85 s o
// ÍDOLO-TOURO de basalto rompe o chão DEBAIXO do adversário e o levanta nos chifres (sobe além do chão, gira o
// parafuso, ergue a cabeça e urra); no ritmo das parcelas do dano, jorros de lava estouram em volta e arremessam
// pedras de magma; o ídolo afunda de volta. Câmera LATERAL, rente ao chão, tremor forte. Nada em roda, nada orbitando.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 80, dist: 3.0, high: 0.45, look: 0.45, lead: 0.8, fov: 0.95 },
  // rente ao chão, de lado: a rachadura corre na tela até o alvo
  { t: 0.5, yaw: 92, dist: 4.6, high: 0.7, look: 0.1, lead: 1.8, fov: 1.05 },
  // o ídolo rompe de baixo dele: a câmera baixa olha para cima
  { t: 1.0, yaw: 98, dist: 6.6, high: 0.15, look: 1.0, lead: 2.8, fov: 1.12 },
  { t: 2.9, yaw: 102, dist: 7.2, high: 0.3, look: 1.0, lead: 2.8, fov: 1.12 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quando o punho bate no chão (s do relógio do Poder) */
const SLAM = 0.42

function kragorUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-krg-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const bulls = new Solids(k, URL.bull, 1, "av-krg-bull", { rim: RIM, rimGain: 1.5, grain: "zp_spark", vein: [1.6, 2.8] })
  const rocks = new Solids(k, URL.magma, 5, "av-krg-urock", { rim: DEEP, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const rift = k.part(taperStrip(scene, "av-krg-urift", 0.08, 0.6), "ribbon", DEEP, { tex: k.tex("zp_spark", true), scroll: [-4, 0], tile: [4, 1], noise: 0.65, taper: 0.04, gain: 1.3 }, null)
  const slamCrack = sigilFloor(k, "uslam", 512, DEEP, "cracks")
  const floor = sigilFloor(k, "ufloor", 1024, DEEP, "cracks")
  const fog = smoke(k, "fog", 40, 1.4, DUST)
  const chips = shards(k, "chips", 80, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 180, from: "#ffc070", to: "#6a1a04", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -6, up: true, spin: 2, stretch: true }))
  const burn = lava(k, "lava", 240)
  const dust = ash(k, "ash", 90)
  const gusts = new Gusts(k, "av-krg-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const fist = new Vector3()
  const head = new Vector3()
  const tmp = new Vector3()
  const vel = rocks.items.map(() => new Vector3())
  let facing = 0
  let t = 0
  let rt = -1
  let slammed = false
  let boom = false
  let roared = false
  let dimK = 1
  let puff = 0
  let burstN = 0
  let floorT = -1
  let slamT = -1

  const slam = () => {
    slammed = true
    slamT = 0
    fist.set(hero.x + Math.sin(facing) * 0.75, 0, hero.z + Math.cos(facing) * 0.75)
    head.copyFrom(fist)
    slamCrack.mesh.setEnabled(true)
    slamCrack.mesh.position.set(fist.x, 0.05, fist.z)
    rift.mesh.setEnabled(true)
    chips.fire(tmp.set(fist.x, 0.3, fist.z), 26)
    burn.fire(tmp.set(fist.x, 0.2, fist.z), 18)
    fog.fire(tmp.set(fist.x, 0.2, fist.z), 8)
    gusts.fire(fist.x, fist.z, 4)
    ctx.shake(0.35)
    ctx.hitStop(0.05)
  }

  /** o ídolo rompe o chão debaixo dele */
  const fire = () => {
    if (!slammed) slam()
    boom = true
    const g = bulls.take()
    g.base.set(at.x + Math.sin(facing) * 0.35, 0, at.z + Math.cos(facing) * 0.35)
    g.size = H() * 2.3
    g.hold = 2.0
    g.roll = 1
    g.yaw = facing + Math.PI
    g.node.position.set(g.base.x, -g.size, g.base.z)
    g.node.scaling.setAll(0.001)
    burstN = 0
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    burn.fire(tmp.set(at.x, 0.3, at.z), 40)
    fog.fire(tmp.set(at.x, 0.3, at.z), 16)
    chips.fire(tmp.set(at.x, 0.4, at.z), 44)
    dust.fire(tmp.set(at.x, 2.5, at.z), 24)
    gusts.fire(at.x, at.z, 7.5)
    ctx.shake(0.6)
    ctx.hitStop(0.09)
  }

  /** jorro de lava em volta dele, arremessando uma pedra de magma */
  const geyser = (i: number) => {
    const s = rocks.take()
    const j = rocks.items.indexOf(s)
    const ang = facing + Math.PI * 0.5 + i * 1.3
    s.base.set(at.x + Math.sin(ang) * 1.1, 0.2, at.z + Math.cos(ang) * 1.1)
    s.size = H() * 0.32
    s.hold = 0.9
    s.t = 0
    s.spin = 4 + i
    vel[j].set(Math.sin(ang) * 1.4, 8 + (i % 2), Math.cos(ang) * 1.4)
    s.node.position.copyFrom(s.base)
    s.node.scaling.setAll(0.001)
    burn.fire(tmp.copyFrom(s.base), 22)
    glow.fire(tmp.set(s.base.x, 0.6, s.base.z), 8)
    chips.fire(tmp.copyFrom(s.base), 8)
  }

  return {
    ready: Promise.all([bulls.ready, rocks.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        slammed = false
        boom = false
        roared = false
        floorT = -1
        slamT = -1
        floor.mesh.setEnabled(false)
        slamCrack.mesh.setEnabled(false)
        rift.mesh.setEnabled(false)
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt < 0) return
      if (!slammed && tr >= SLAM) slam()
      if (!boom && tr >= 0.85) fire()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      const want = rt < 3.4 ? 0.74 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 6 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      if (!slammed && rt >= SLAM) slam()
      // a rachadura de lava: corre do punho até ele em 0,4 s, rasgando a terra (pedras e lava na ponta)
      if (slamT >= 0) {
        slamT += dt
        const ru = clamp01(slamT / 0.4)
        const tx = fist.x + (at.x - fist.x) * ru
        const tz = fist.z + (at.z - fist.z) * ru
        const len = Math.max(0.05, Math.hypot(tx - fist.x, tz - fist.z))
        rift.mesh.position.set(fist.x, 0.05, fist.z)
        rift.mesh.rotation.set(0, Math.atan2(at.x - fist.x, at.z - fist.z), 0)
        rift.mesh.scaling.set(1.3, 1, len)
        const out = clamp01((slamT - 2.6) / 0.8)
        rift.m.set(t, 1, (1 - out), out, 1.05, 0)
        if (ru < 1) {
          puff -= dt
          if (puff <= 0) {
            puff = 0.03
            burn.fire(tmp.set(tx, 0.15, tz), 7)
            chips.fire(tmp.set(tx, 0.15, tz), 4)
            glow.fire(tmp.set(tx, 0.2, tz), 3)
            ctx.shake(0.08)
          }
        } else if (floorT < 0) {
          // chegou: o círculo rachado abre debaixo dele
          floorT = 0
          floor.mesh.setEnabled(true)
          floor.mesh.position.set(at.x, 0.055, at.z)
          burn.fire(tmp.set(at.x, 0.2, at.z), 16)
          chips.fire(tmp.set(at.x, 0.2, at.z), 14)
        }
        const so = clamp01((slamT - 0.6) / 0.5)
        slamCrack.mesh.scaling.setAll(H() * (0.5 + 0.5 * ease(clamp01(slamT / 0.15))))
        slamCrack.m.set(t, clamp01(slamT / 0.1), 0.9 * (1 - so), so)
        if (so >= 1) slamCrack.mesh.setEnabled(false)
        if (out >= 1) {
          rift.mesh.setEnabled(false)
          slamT = -1
        }
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((rt - 3.3) / 0.7)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.8 * ease(clamp01(floorT / 0.3))))
        floor.m.set(t, clamp01(floorT / 0.2), 0.85 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        }
      }
      // o ídolo: rompe de baixo (0,3 s), passa do chão erguendo-o nos chifres, gira o parafuso, ergue a cabeça e urra
      for (const p of bulls.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 30)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 10)
          chips.fire(tmp.set(q.base.x, 0.3, q.base.z), 20)
        })
        const u = clamp01(p.t / 0.3)
        const up = backOut(u)
        const lift = p.size * 0.12 * up * (1 - 0.6 * ease(clamp01((p.t - 0.5) / 0.6)))
        const y = -p.size * 1.0 * (1 - up) + lift - p.size * 1.0 * ease(p.out)
        const rear = -0.18 * Math.sin(Math.PI * clamp01((p.t - 0.55) / 0.8))
        p.node.position.set(p.base.x, y, p.base.z)
        p.node.rotation.set(rear, p.yaw + TURN * (1 - ease(u)), Math.sin(t * 13) * 0.015 * (1 - clamp01(p.t / 1.2)))
        p.inner.rotation.y = FACE.bull
        if (!roared && p.t > 0.6) {
          roared = true
          glow.fire(tmp.set(p.base.x, p.size * 0.8, p.base.z), 40)
          dust.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 20)
          gusts.fire(at.x, at.z, 6)
          ctx.shake(0.3)
        }
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.3) {
          puff = 0.05
          burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.6, p.size * (0.2 + Math.random() * 0.6), p.base.z), 1)
          if (Math.random() < 0.3) dust.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.9, p.base.z), 1)
        }
        if (!live) bulls.hide(p)
        else alive = true
      }
      // no ritmo das parcelas do dano: jorros de lava em volta dele (pedra de magma a cada dois)
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          if (burstN % 2 === 0) geyser(burstN / 2)
          const ang = Math.random() * Math.PI * 2
          const r = 0.2 + Math.random() * 0.4
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 12)
          glow.fire(tmp, 5)
          ctx.shake(0.07)
          burstN++
        }
      }
      rocks.items.forEach((s, i) => {
        if (!s.on) return
        const live = grow(s, dt, 0.05)
        vel[i].y -= 14 * dt
        s.base.addInPlace(tmp.copyFrom(vel[i]).scaleInPlace(dt))
        if (s.base.y < 0.05) {
          s.base.y = 0.05
          vel[i].set(vel[i].x * 0.3, Math.abs(vel[i].y) * 0.25, vel[i].z * 0.3)
        }
        s.node.position.copyFrom(s.base)
        s.inner.rotation.x += dt * s.spin
        s.inner.rotation.z += dt * s.spin * 0.7
        if (Math.random() < 0.35) burn.fire(tmp.copyFrom(s.base), 1)
        if (!live) rocks.hide(s)
        else alive = true
      })
      if (gusts.step(t, dt)) alive = true
      bulls.tick(t, 1.5 + 0.5 * Math.sin(t * 5))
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
      floorT = slamT = -1
      floor.mesh.setEnabled(false)
      slamCrack.mesh.setEnabled(false)
      rift.mesh.setEnabled(false)
      bulls.stop()
      rocks.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      bulls.dispose()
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
  if (s.ult) s.ult = { ...s.ult, fx: kragorUlt, own: { camera: ULT_CAMERA }, body: { clip: "XSmash", from: 0.18, to: 0.72 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** O deus Kragor (registry.ts tira o "_jovem"): jovem e adulto. */
export const KRAGOR_SHOW_BODIES = ["kragor"]
