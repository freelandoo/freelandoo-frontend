// features/meu-mundo/laminas/combat-av/kits/aurion.ts — Show na luta do deus AURION (jovem e adulto).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → os demais. Identidade (signatures.ts
// aurion: família solar, sol nas costas, cristais que sobem, invocação que CAI do céu; nomes "Sentença Solar",
// "Lâmina do Meio-Dia", "Passo do Invicto", "Égide de Mármore"; recipes.ts "Lanças do Sol"): peças próprias do Tripo
// (nº 93–97) de mármore e ouro com runas DOURADAS acesas — o espadão do sol (ponta para baixo), a lança de luz, o
// escudo-torre de mármore com o sol em relevo, o busto colossal do deus-juiz com a coroa de raios e o disco do sol.
// Tudo CAI do céu e crava (o Morkhan rompe do chão). 18/12 (Alex: "cada deus diferente"): coreografia própria —
// o juiz despenca do selo do céu EM CIMA do alvo; UM espadão colossal no Corte; lanças-pegadas na Investida; UM
// escudo-torre que cai na frente no Escudo.
// Fora do vampiro (lua/rosa/vinha), do Brasa, do Rochedo, das 3
// raposas, da Bruxa e do Morkhan (foice/mão/costela/vulto/medalhão). Ouro: brilho contido (nada de branco estourado).
// Motor comum em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh, tubeMesh } from "../geo"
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
// Refeito em 18/12 (Alex: cada deus diferente): UM espadão colossal cai do céu UMA vez, de pé, no alvo. Da mão sai o
// arco do golpe e um risco de luz corre pelo chão até o alvo; ali um PILAR de luz acende primeiro (a mira do
// meio-dia) e, 0,28 s depois, o espadão (2,2× a altura dele) despenca de 7 alturas e crava: onda de choque, terra
// voando, o selo do sol abre em anel no chão. Fica ~1,5 s e afunda. Nada dos lados, nada em X, nada voando.

function aurionSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-aur-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? AMBER : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 0.95 }, null))
  const trail = k.part(taperStrip(scene, "av-aur-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null)
  const pillar = k.part(tubeMesh(scene, "av-aur-spillar", 1, 1, 1, 20, 3), "shell", RIM, { tex: k.tex("zp_spark", true), scroll: [0.3, -5], fresnel: 0.6, noise: 0.35, gain: 1.5 }, null)
  const core = k.part(tubeMesh(scene, "av-aur-score", 1, 1, 1, 12, 2), "shell", [RAMP[1], RAMP[2], RAMP[2]], { tex: k.tex("zp_spark", true), scroll: [-0.6, -8], fresnel: 0.05, noise: 0.2, gain: 2.2 }, null)
  const sword = new Solids(k, URL.sword, 1, "av-aur-ssword", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.6, 2.8] })
  const ring = sigilFloor(k, "sring", 512, RAMP, "sun")
  const chips = shards(k, "chips", 60, DUST)
  const fog = smoke(k, "fog", 30, 1.2, DUST)
  const fire = sparks(k, "spark", 140)
  const burn = flare(k, "flare", 120)
  const dust = gilt(k, "gilt", 50)
  const gusts = new Gusts(k, "av-aur-sgust", RIM, DUST, 3)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let pillT = -1
  let ringT = -1
  let landed = false
  let flying = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, 0.05, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: sword.ready,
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
        flying = true
        trail.mesh.setEnabled(true)
        start.y = 0
        placeTrail()
        fire.fire(tmp.set(start.x, H() * 0.7, start.z), 14)
        burn.fire(tmp.set(start.x, H() * 0.7, start.z), 8)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        // a mira: o pilar de luz acende no alvo
        pillT = 0
        landed = false
        pillar.mesh.setEnabled(true)
        core.mesh.setEnabled(true)
        pillar.mesh.position.set(hit.x, 0, hit.z)
        core.mesh.position.set(hit.x, 0, hit.z)
        // o espadão: de pé, um pouco atrás do centro do alvo (a lâmina rente às costas dele), 0,28 s depois do pilar
        const p = sword.items[0]
        sword.use(p)
        p.base.set(hit.x + Math.sin(yaw) * 0.25, 0, hit.z + Math.cos(yaw) * 0.25)
        p.size = H() * 2.2
        p.hold = 1.3
        p.t = -0.28
        p.yaw = yaw + FACE.sword
        p.node.scaling.setAll(0.001)
        p.node.position.set(p.base.x, H() * 7, p.base.z)
        fire.fire(tmp.set(hit.x, 0.4, hit.z), 14)
        burn.fire(tmp.set(hit.x, 0.3, hit.z), 10)
        dust.fire(tmp.set(hit.x, H() * 2.5, hit.z), 10)
      }
    },
    track(_id: number, at: Vector3) {
      if (!flying) return
      head.copyFrom(at)
      placeTrail()
      puff -= 1 / 60
      if (puff <= 0) {
        puff = 0.05
        burn.fire(tmp.set(at.x, 0.2, at.z), 2)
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
      if (trailT >= 0) {
        if (!flying) trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.0)
        trail.m.set(t, 1, 0.8 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          trail.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      // o pilar: fino e tremendo enquanto mira; quando o espadão crava, abre num clarão e some
      if (pillT >= 0) {
        pillT += dt
        const lu = landed ? clamp01((pillT - 0.28) / 0.4) : 0
        const r = (landed ? 0.22 + 0.5 * Math.sin(Math.PI * Math.min(1, lu * 1.6)) : 0.16 + 0.04 * Math.sin(t * 45)) * clamp01(pillT / 0.08) * (H() / 1.8)
        const hgt = H() * 7
        pillar.mesh.scaling.set(Math.max(0.001, r), hgt, Math.max(0.001, r))
        core.mesh.scaling.set(Math.max(0.001, r * 0.45), hgt, Math.max(0.001, r * 0.45))
        pillar.m.set(t, 1, 0.85 * (1 - lu), lu)
        core.m.set(t, 1, 1 - lu, lu)
        if (lu >= 1) {
          pillar.mesh.setEnabled(false)
          core.mesh.setEnabled(false)
          pillT = -1
        } else alive = true
      }
      // o espadão: despenca em 0,2 s e crava de pé
      for (const p of sword.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => {
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          dust.fire(tmp.set(q.base.x, q.size * 0.6, q.base.z), 10)
        })
        if (drop(p, dt, H() * 7, 0.2, FLIP.sword, Math.sin(t * 7 + p.seed * 5) * 0.01 * (landed ? 1 : 0), 0)) {
          landed = true
          ringT = 0
          ring.mesh.setEnabled(true)
          ring.mesh.position.set(p.base.x, 0.05, p.base.z)
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 34)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 12)
          fire.fire(tmp.set(p.base.x, 0.5, p.base.z), 30)
          burn.fire(tmp.set(hit.x, H() * 0.6, hit.z), 22)
          dust.fire(tmp.set(hit.x, H() * 2, hit.z), 18)
          gusts.fire(p.base.x, p.base.z, 5.5)
          ctx.shake(0.42)
          ctx.hitStop(0.07)
        }
        if (landed && p.out === 0 && Math.random() < 0.25) burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * 0.4, p.size * (0.3 + Math.random() * 0.6), p.base.z), 1)
        if (!live) sword.hide(p)
        else alive = true
      }
      // o anel do sol no chão: abre rápido na batida e apaga
      if (ringT >= 0) {
        ringT += dt
        const out = clamp01((ringT - 0.7) / 0.9)
        ring.mesh.scaling.setAll(H() * (0.6 + 2.6 * ease(clamp01(ringT / 0.45))))
        ring.mesh.rotation.y += dt * 1.2
        ring.m.set(t, clamp01(ringT / 0.15), 0.9 * (1 - out), out)
        if (out >= 1) {
          ring.mesh.setEnabled(false)
          ringT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      sword.tick(t, (landed ? 1.1 : 1.6) + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      flying = false
      arcT = trailT = pillT = ringT = -1
      ring.mesh.setEnabled(false)
      pillar.mesh.setEnabled(false)
      core.mesh.setEnabled(false)
      sword.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      sword.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Passo do Invicto ───────────────────────────
// Refeito em 18/12: as lanças de luz cravam ATRÁS dele, uma por passo, como PEGADAS (esquerda, direita, coladas na
// linha, inclinadas para trás como se ficassem fincadas no arranque), com rastro dourado. Na chegada, as últimas
// cinco pegadas se SOLTAM do chão e voam pela linha, uma a uma no ritmo do dano em parcelas (drip), e atravessam o
// adversário. Nada cai em volta dele.

function aurionDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NP = 9
  const NF = 5
  const STEP = 0.55
  const prints = new Solids(k, URL.spear, NP, "av-aur-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const flies = new Solids(k, URL.spear, NF, "av-aur-dfly", { rim: AMBER, rimGain: 1.1, grain: "zp_spark", vein: [1.8, 3.0] })
  const trail = k.part(taperStrip(scene, "av-aur-dtrail", 0.03, 1.2), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.0 }, null)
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
  /** as pegadas, na ordem em que cravaram */
  const order: Piece[] = []
  const from = flies.items.map(() => new Vector3())
  const to = flies.items.map(() => new Vector3())
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let planted = 0
  let side = 1
  let puff = 0
  let volley = -1
  let volleyN = 0

  const plant = (d: number) => {
    const p = prints.take()
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    // pé esquerdo / pé direito: colado na linha
    p.base.set(start.x + fx * d + fz * side * 0.24, 0, start.z + fz * d - fx * side * 0.24)
    p.size = H() * 0.85
    p.hold = -1
    p.t = 0
    p.roll = side * 0.06
    p.yaw = yaw + FACE.spear
    p.node.position.set(p.base.x, H() * 2.2, p.base.z)
    p.node.scaling.setAll(0.001)
    const i = order.indexOf(p)
    if (i >= 0) order.splice(i, 1)
    order.push(p)
    side = -side
    planted++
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
    // uma pegada a cada passo, sempre ATRÁS dele (0,45 m para trás de onde ele está)
    while (planted < NP && len > 0.45 + planted * STEP) plant(planted * STEP + 0.1)
  }

  /** a n-ésima pegada (da mais nova para a mais velha) se solta e voa até o adversário */
  const launch = (n: number) => {
    const src = order[order.length - 1 - n]
    const p = flies.take()
    const i = flies.items.indexOf(p)
    if (src?.on) {
      from[i].set(src.base.x, 0.35, src.base.z)
      prints.hide(src)
    } else from[i].set(at.x - Math.sin(yaw) * (0.6 + n * STEP), 0.35, at.z - Math.cos(yaw) * (0.6 + n * STEP))
    const off = [0, 0.12, -0.12, 0.22, -0.22][n % 5]
    to[i].set(foe.x + Math.cos(yaw) * off, H() * (0.42 + 0.06 * (n % 3)), foe.z - Math.sin(yaw) * off)
    p.size = H() * 1.0
    p.hold = 0.5
    p.t = 0
    p.node.position.copyFrom(from[i])
    p.node.scaling.setAll(0.001)
    burn.fire(from[i], 6)
    chips.fire(from[i], 6)
  }

  return {
    ready: Promise.all([prints.ready, flies.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        planted = 0
        side = 1
        order.length = 0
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
        gusts.fire(at.x, at.z, 4.6)
        fog.fire(tmp.set(at.x, 0.3, at.z), 8)
        burn.fire(tmp.set(at.x, 0.5, at.z), 12)
        dust.fire(tmp.set(at.x, 1.8, at.z), 12)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // as que não voam afundam depois da rajada
        for (const p of prints.items) if (p.on) p.hold = p.t + (foeOn ? 1.1 : 0.35)
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        if (m === "impact") ctx.shake(0.16)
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
        if (u >= 1 && !prints.any() && !flies.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // as pegadas voam: espera e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NF && volley >= 0.33 + volleyN * 0.12) launch(volleyN++)
        if (volleyN >= NF) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      // pegadas: caem curtinho e cravam inclinadas para TRÁS (o topo volta para o caminho já feito)
      for (const p of prints.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 3))
        if (drop(p, dt, H() * 2.2, 0.12, FLIP.spear, p.roll, -0.38)) {
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 2)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 5)
          chips.fire(tmp.set(p.base.x, 0.2, p.base.z), 5)
          gusts.fire(p.base.x, p.base.z, 1.4)
        }
        if (p.out === 0 && Math.random() < 0.12) burn.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 1)
        if (!live) prints.hide(p)
        else alive = true
      }
      // as que voam: 0,16 s pela linha, ponta na frente, e ficam cravadas nele um instante
      flies.items.forEach((p, i) => {
        if (!p.on) return
        const was = p.t
        const live = grow(p, dt, 0.05)
        const u = clamp01(p.t / 0.16)
        const dx = to[i].x - from[i].x
        const dy = to[i].y - from[i].y
        const dz = to[i].z - from[i].z
        const flat = Math.max(0.001, Math.hypot(dx, dz))
        const dist = Math.hypot(flat, dy)
        // a ponta para no ponto do golpe: a base fica uma lança para trás
        const back = Math.min(dist, p.size * 0.8) / dist
        const e = u * u
        p.node.position.set(from[i].x + dx * (e - back * e), from[i].y + dy * (e - back * e), from[i].z + dz * (e - back * e))
        p.node.rotation.set(Math.PI / 2 - Math.atan2(dy, flat), Math.atan2(dx, dz), 0)
        if (was < 0.16 && p.t >= 0.16) {
          burn.fire(to[i], 12)
          motes.fire(to[i], 10)
          chips.fire(to[i], 8)
          gusts.fire(foe.x, foe.z, 2.2)
          ctx.shake(0.1)
        } else if (u < 1 && Math.random() < 0.6) burn.fire(tmp.copyFrom(p.node.position), 1)
        if (!live) flies.hide(p)
        else alive = true
      })
      prints.tick(t, 0.8 + 0.25 * Math.sin(t * 7))
      flies.tick(t, 1.2 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      order.length = 0
      gusts.stop()
      prints.stop()
      flies.stop()
      k.stop()
    },
    dispose() {
      prints.dispose()
      flies.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Égide de Mármore ───────────────────────────
// Refeito em 18/12: UM escudo-torre gigante (1,9× a altura dele) despenca do céu NA FRENTE dele e crava — poeira,
// terra voando, um anel de luz no chão onde bateu —; o disco do sol nasce ATRÁS da cabeça dele e gira devagar, como
// auréola. Golpe recebido: o escudo acende e treme. Nada em roda, nada em órbita, nada no chão parado.

function aurionShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const wall = new Solids(k, URL.shield, 1, "av-aur-hwall", { rim: RIM, rimGain: 0.7, grain: "zp_spark", vein: [1.2, 2.4] })
  const halo = new Solids(k, URL.sun, 1, "av-aur-hsun", { rim: AMBER, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const fall = k.part(taperStrip(scene, "av-aur-hfall", 0.02, 1.4), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-4, 0], tile: [2, 1], noise: 0.4, taper: 0.06, gain: 0.9 }, null)
  const ring = sigilFloor(k, "hring", 512, RAMP, "sun")
  const fog = smoke(k, "fog", 26, 1.1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const up = sparks(k, "up", 100)
  const burn = flare(k, "flare", 80)
  const dust = gilt(k, "gilt", 50)
  const gusts = new Gusts(k, "av-aur-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  const FRONT = 1.3
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let ringT = -1
  let landed = false
  let flash = 0
  let moteT = 0

  const front = (out: Vector3) => out.set(at.x + Math.sin(facing) * FRONT, 0, at.z + Math.cos(facing) * FRONT)

  return {
    ready: Promise.all([wall.ready, halo.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        landed = false
        const w = wall.items[0]
        wall.use(w)
        w.size = H() * 1.9
        w.hold = -1
        w.t = -0.06
        w.node.scaling.setAll(0.001)
        const s = halo.items[0]
        halo.use(s)
        s.size = H() * 0.6
        s.hold = -1
        s.t = -0.18
        s.node.scaling.setAll(0.001)
        fall.mesh.setEnabled(true)
        front(tmp)
        dust.fire(tmp.set(tmp.x, H() * 3, tmp.z), 12)
        up.fire(tmp.set(at.x, 0.3, at.z), 10)
      } else if (m === "hit") {
        flash = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        for (const p of wall.items) if (p.on) p.hold = Math.max(0, p.t - 0.05) + 0.7
        for (const p of halo.items) if (p.on) p.hold = Math.max(0, p.t - 0.35) + 0.6
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      // o escudo-torre: despenca em 0,22 s e crava de pé na frente dele, de cara para o adversário
      for (const p of wall.items) {
        if (!p.on) continue
        const was = p.t
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 6))
        front(tmp)
        const u = clamp01(p.t / 0.22)
        const sink = p.size * 0.1
        const y = p.t < 0 ? H() * 5 : H() * 5 * (1 - u * u) - sink * u - p.size * 0.6 * ease(p.out)
        const settle = landed ? Math.sin(Math.min(1, (p.t - 0.22) / 0.5) * Math.PI * 3) * 0.05 * (1 - clamp01((p.t - 0.22) / 0.5)) : 0
        p.node.position.set(tmp.x, y, tmp.z)
        p.node.rotation.set(-0.05 + settle, facing + FACE.shield, Math.sin(t * 9 + p.seed * 5) * 0.008 * (1 + flash * 5))
        if (was < 0.22 && p.t >= 0.22) {
          landed = true
          ringT = 0
          ring.mesh.setEnabled(true)
          ring.mesh.position.set(tmp.x, 0.05, tmp.z)
          chips.fire(tmp.set(tmp.x, 0.3, tmp.z), 26)
          fog.fire(tmp, 12)
          up.fire(tmp, 20)
          burn.fire(tmp, 14)
          gusts.fire(tmp.x, tmp.z, 4.4)
          ctx.shake(0.3)
          ctx.hitStop(0.04)
        }
        // o risco de luz da queda (some quando crava)
        const fu = landed ? clamp01((p.t - 0.22) / 0.3) : 0
        fall.mesh.position.set(tmp.x, Math.max(0, y) + p.size * 0.5, tmp.z)
        fall.mesh.rotation.set(-Math.PI / 2, facing, 0)
        fall.mesh.scaling.set(1, 1, H() * 4)
        fall.m.set(t, 1, p.t < 0 ? 0 : 0.8 * (1 - fu), fu, 1.05, 0)
        if (fu >= 1) fall.mesh.setEnabled(false)
        if (!live) wall.hide(p)
        else alive = true
      }
      // a auréola: o disco do sol atrás da cabeça dele, virado para trás (a câmera do escudo vê o relevo), girando devagar
      for (const p of halo.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.4, (q) => burn.fire(tmp.copyFrom(q.node.position), 6))
        const s = p.node.scaling.x
        p.node.position.set(at.x - Math.sin(facing) * 0.32, H() * 0.98 - s * 0.5 + Math.sin(t * 2.4) * 0.03, at.z - Math.cos(facing) * 0.32)
        p.node.rotation.set(0, facing + Math.PI + FACE.sun, 0)
        p.inner.rotation.x += dt * (0.9 + flash * 2)
        if (!live) halo.hide(p)
        else alive = true
      }
      if (ringT >= 0) {
        ringT += dt
        const out = clamp01((ringT - 0.5) / 0.6)
        ring.mesh.scaling.setAll(H() * (0.5 + 1.9 * ease(clamp01(ringT / 0.4))))
        ring.mesh.rotation.y += dt
        ring.m.set(t, clamp01(ringT / 0.12), 0.85 * (1 - out), out)
        if (out >= 1) {
          ring.mesh.setEnabled(false)
          ringT = -1
        } else alive = true
      }
      // faíscas subindo da borda do escudo e pó de ouro caindo em volta da auréola
      if (moteT <= 0 && landed && endT < 0.6) {
        moteT = 0.05
        front(tmp)
        const sx = Math.cos(facing) * (Math.random() - 0.5) * H() * 0.9
        const sz = -Math.sin(facing) * (Math.random() - 0.5) * H() * 0.9
        up.fire(tmp.set(tmp.x + sx, H() * (0.2 + Math.random() * 1.4), tmp.z + sz), 1)
        if (Math.random() < 0.35) dust.fire(tmp.set(at.x - Math.sin(facing) * 0.3, H() * 1.25, at.z - Math.cos(facing) * 0.3), 1)
      }
      wall.tick(t, 0.8 + flash * 1.4 + 0.2 * Math.sin(t * 5))
      halo.tick(t, 1.3 + flash + 0.3 * Math.sin(t * 4))
      if (gusts.step(t, dt)) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = ringT = -1
      ring.mesh.setEnabled(false)
      fall.mesh.setEnabled(false)
      wall.stop()
      halo.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wall.dispose()
      halo.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Sentença Solar ───────────────────────────
// Refeito em 18/12 (Alex: "o boneco do centro vem do céu e cai"; "outro levanta a mão e vem um pentagrama do céu"):
// ele ergue a mão (RCast) e um FIO de luz sobe da mão até o céu; lá em cima, sobre o adversário, acende o SELO DO SOL
// gigante, deitado, e começa a descer (câmera baixa, de baixo para cima). A 0,85 s o DEUS-JUIZ despenca do centro do
// selo como um meteoro, com o rastro de luz, e cai EM CIMA do adversário: onda de choque, cratera de poeira, o selo
// pousa no chão debaixo dele. O juiz ergue o espadão por cima da coroa e, a ~2,1 s, crava-o no condenado; no ritmo
// das parcelas do dano, lanças de luz chovem do céu nele; o disco do sol acende atrás da coroa como auréola. Câmera
// abre alta. Nada de gaiola em roda, nada orbitando.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 25, dist: 3.0, high: 0.35, look: 1.6, lead: 2.2, fov: 1.0 },
  // de baixo para cima: o fio sobe da mão e o selo acende no céu, sobre o alvo
  { t: 0.6, yaw: 18, dist: 3.4, high: 0.25, look: 2.6, lead: 3.6, fov: 1.14 },
  // aberta e alta: o juiz cai em cima dele
  { t: 1.0, yaw: 38, dist: 8.0, high: 2.6, look: 0.7, lead: 4.6, fov: 1.1 },
  { t: 2.9, yaw: 46, dist: 8.4, high: 2.9, look: 0.7, lead: 4.6, fov: 1.1 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** altura do selo do céu (em alturas do corpo) */
const SKY = 4.2
/** quanto o juiz cai atrás do centro do alvo (m): a cara rente a ele */
const JUDGE_BACK = 0.55

function aurionUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-aur-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const judges = new Solids(k, URL.judge, 1, "av-aur-judge", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [1.6, 2.8] })
  const swords = new Solids(k, URL.sword, 1, "av-aur-usword", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.6, 2.8] })
  const lances = new Solids(k, URL.spear, 5, "av-aur-ulance", { rim: AMBER, rimGain: 1.0, grain: "zp_spark", vein: [1.6, 2.8] })
  const halos = new Solids(k, URL.sun, 1, "av-aur-usun", { rim: AMBER, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.6], spiral: true })
  const sTex = sigilTex(scene, "av-aur-ssig", tier === "low" ? 512 : 1024, "sun")
  k.texs.push(sTex)
  const skySigil = k.part(quadMesh(scene, "av-aur-skysigil", 1), "radial", RIM, { tex: sTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const shock = sigilFloor(k, "ushock", 512, AMBER, "swords")
  const thread = k.part(tubeMesh(scene, "av-aur-uthread", 1, 1, 1, 12, 2), "shell", [RAMP[1], RAMP[2], RAMP[2]], { tex: k.tex("zp_spark", true), scroll: [0, -7], fresnel: 0.1, noise: 0.3, gain: 2.0 }, null)
  const streak = k.part(tubeMesh(scene, "av-aur-ustreak", 1, 0.35, 1, 18, 3), "shell", RIM, { tex: k.tex("zp_spark", true), scroll: [0.2, 6], fresnel: 0.8, noise: 0.4, gain: 1.6 }, null)
  const fog = smoke(k, "fog", 40, 1.4, DUST)
  const chips = shards(k, "chips", 70, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 180, from: "#ffe8b0", to: "#7a3a04", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#fff0b8", to: "#7a3a04", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const burn = flare(k, "flare", 220)
  const dust = gilt(k, "gilt", 90)
  const gusts = new Gusts(k, "av-aur-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const jb = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let landed = false
  let raised = false
  let verdict = false
  let dimK = 1
  let spark = 0
  let puff = 0
  let burstN = 0
  let shockT = -1

  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.12
    hand.z += Math.cos(facing) * 0.12
    return hand
  }
  /** altura do selo agora: acende alto, desce devagar até o juiz cair e depois pousa no chão debaixo dele */
  const sigilY = () => {
    if (rt < 1.0) return H() * (SKY + 0.6 - 0.6 * ease(clamp01((rt - 0.15) / 0.85)))
    return 0.07 + (H() * SKY - 0.07) * (1 - ease(clamp01((rt - 1.0) / 0.55)))
  }

  /** o juiz despenca do centro do selo */
  const fire = () => {
    boom = true
    const g = judges.take()
    jb.set(at.x + Math.sin(facing) * JUDGE_BACK, 0, at.z + Math.cos(facing) * JUDGE_BACK)
    g.base.copyFrom(jb)
    g.size = H() * 2.9
    g.hold = 2.3
    g.yaw = facing + Math.PI
    g.node.position.set(jb.x, H() * SKY, jb.z)
    g.node.scaling.setAll(0.001)
    streak.mesh.setEnabled(true)
    burstN = 0
    glow.fire(tmp.set(at.x, H() * SKY, at.z), 30)
    dust.fire(tmp.set(at.x, H() * SKY, at.z), 20)
    ctx.shake(0.12)
  }
  /** cai em cima dele: onda de choque, cratera de poeira */
  const land = () => {
    landed = true
    shockT = 0
    shock.mesh.setEnabled(true)
    shock.mesh.position.set(jb.x, 0.06, jb.z)
    glow.fire(tmp.set(at.x, 0.8, at.z), 50)
    burn.fire(tmp.set(at.x, 0.3, at.z), 34)
    fog.fire(tmp.set(jb.x, 0.3, jb.z), 18)
    chips.fire(tmp.set(jb.x, 0.4, jb.z), 40)
    dust.fire(tmp.set(jb.x, 2.5, jb.z), 24)
    gusts.fire(jb.x, jb.z, 7.5)
    ctx.shake(0.55)
    ctx.hitStop(0.09)
    const h = halos.take()
    h.size = H() * 1.0
    h.hold = 1.9
    h.t = -0.1
    h.node.scaling.setAll(0.001)
  }
  /** o juiz ergue o espadão por cima da coroa */
  const raise = () => {
    raised = true
    const c = swords.items[0]
    swords.use(c)
    c.base.set(at.x, 0, at.z)
    c.size = H() * 2.4
    c.hold = 1.3
    c.t = 0
    c.yaw = facing + FACE.sword
    c.node.scaling.setAll(0.001)
    glow.fire(tmp.set(jb.x, H() * 2.6, jb.z), 30)
  }
  /** uma lança de luz cai do céu no condenado */
  const lance = (n: number) => {
    const p = lances.take()
    const ang = facing + Math.PI + (n % 2 ? 1 : -1) * (0.5 + 0.35 * (n % 3))
    p.base.set(at.x + Math.sin(ang) * 0.55, 0, at.z + Math.cos(ang) * 0.55)
    p.size = H() * 1.2
    p.hold = 0.45
    p.t = 0
    p.roll = 0
    p.yaw = ang + Math.PI + FACE.spear
    p.node.position.set(p.base.x, H() * 4, p.base.z)
    p.node.scaling.setAll(0.001)
  }

  return {
    ready: Promise.all([judges.ready, swords.ready, lances.ready, halos.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        landed = false
        raised = false
        verdict = false
        shockT = -1
        thread.mesh.setEnabled(true)
        skySigil.mesh.setEnabled(true)
        skySigil.mesh.position.set(at.x, sigilY(), at.z)
        skySigil.mesh.scaling.setAll(0.001)
        shock.mesh.setEnabled(false)
        streak.mesh.setEnabled(false)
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
      // o fio de luz: da mão erguida até o selo do céu
      if (thread.mesh.isEnabled()) {
        const hu = clamp01((rt - 0.1) / 0.3)
        const hOut = clamp01((rt - 0.95) / 0.3)
        const h = handNow()
        const top = H() * SKY + H() * 0.6
        const len = Math.max(0.01, top - h.y)
        thread.mesh.position.set(h.x, h.y, h.z)
        // inclina do ombro até o centro do selo (sobre o alvo)
        const dx = at.x - h.x
        const dz = at.z - h.z
        const flat = Math.hypot(dx, dz)
        const full = Math.hypot(flat, len)
        thread.mesh.rotation.set(Math.atan2(flat, len), Math.atan2(dx, dz), 0)
        const r = 0.05 * (1 + 0.3 * Math.sin(t * 40))
        thread.mesh.scaling.set(r, full * hu, r)
        thread.m.set(t, hu, 1 - hOut, hOut)
        spark -= dt
        if (spark <= 0 && hOut < 1) {
          spark = 0.04
          hsparks.fire(h, 3)
        }
        if (hOut >= 1) thread.mesh.setEnabled(false)
      }
      // o selo do sol: acende no céu sobre ele, desce, e pousa no chão debaixo do juiz
      if (skySigil.mesh.isEnabled()) {
        const su = clamp01((rt - 0.25) / 0.4)
        const out = clamp01((rt - 3.3) / 0.7)
        skySigil.mesh.position.set(at.x, sigilY(), at.z)
        skySigil.mesh.scaling.setAll(H() * (2.6 - 0.4 * clamp01((rt - 1.0) / 0.55)) * (0.2 + 0.8 * backOut(su)))
        skySigil.mesh.rotation.y = rt * (rt < 1.0 ? 1.2 : 0.5)
        skySigil.m.set(t, su, 0.9 * (1 - out), out)
        if (out >= 1) skySigil.mesh.setEnabled(false)
      }
      // o juiz: meteoro do centro do selo até em cima dele (0,3 s, acelerando)
      for (const p of judges.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.12, (q) => {
          glow.fire(tmp.set(q.base.x, 1, q.base.z), 30)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
          dust.fire(tmp.set(q.base.x, q.size * 0.7, q.base.z), 16)
        })
        const u = clamp01(p.t / 0.3)
        const y = H() * SKY * (1 - u * u) - p.size * 0.06 * u - p.size * 0.5 * ease(p.out)
        // depois de cair: assenta (balança e afunda um nada); ao erguer o espadão, inclina para trás; ao cravar, para a frente
        const after = Math.max(0, p.t - 0.3)
        const bob = landed ? Math.sin(Math.min(1, after / 0.45) * Math.PI * 2.5) * 0.06 * (1 - clamp01(after / 0.45)) : 0
        const lean = -0.1 * Math.sin(Math.PI * clamp01((p.t - 0.75) / 0.6)) + 0.14 * Math.sin(Math.PI * clamp01((p.t - 1.2) / 0.6))
        p.node.position.set(p.base.x, y, p.base.z)
        p.node.rotation.set(lean + bob, p.yaw + FACE.judge, Math.sin(t * 1.3) * 0.02)
        if (!landed && p.t >= 0.3) land()
        if (landed && !raised && p.t > 0.65) raise()
        puff -= dt
        if (puff <= 0 && landed && p.out === 0) {
          puff = 0.05
          burn.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.7, p.size * 0.75, p.base.z), 1)
          if (Math.random() < 0.3) dust.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.95, p.base.z), 1)
        }
        // o rastro do meteoro: cone de luz do selo até o juiz, some na batida
        if (streak.mesh.isEnabled()) {
          const su = landed ? clamp01(after / 0.35) : 0
          const top = H() * SKY
          const bot = Math.max(0, y + p.size * 0.6)
          streak.mesh.position.set(p.base.x, bot, p.base.z)
          streak.mesh.scaling.set(H() * 0.55 * (1 + su), Math.max(0.01, top - bot + 0.3), H() * 0.55 * (1 + su))
          streak.m.set(t, 1, 0.9 * (1 - su), su)
          if (su >= 1) streak.mesh.setEnabled(false)
        }
        if (!live) judges.hide(p)
        else alive = true
      }
      // o espadão: sobe por cima da coroa do juiz, para no alto e cai cravando no condenado
      for (const p of swords.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.2, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8))
        const liftU = ease(clamp01(p.t / 0.45))
        const fu = clamp01((p.t - 0.6) / 0.18)
        const hiY = H() * 3.6
        const fromY = H() * 1.6
        const y = p.t < 0.6 ? fromY + (hiY - fromY) * liftU : hiY * (1 - fu * fu) - p.size * 0.14 * fu
        // sobe do juiz (atrás do alvo) e desce no alvo
        const k2 = p.t < 0.6 ? 1 - liftU * 0.5 : 0.5 * (1 - fu)
        const x = p.base.x + (jb.x - p.base.x) * k2
        const z = p.base.z + (jb.z - p.base.z) * k2
        p.node.position.set(x, y, z)
        p.inner.rotation.x = FLIP.sword
        p.node.rotation.set(Math.sin(t * 5) * 0.01, p.yaw, 0)
        if (!verdict && p.t >= 0.78) {
          verdict = true
          glow.fire(tmp.set(at.x, H() * 0.8, at.z), 44)
          burn.fire(tmp.set(at.x, 0.4, at.z), 26)
          chips.fire(tmp.set(at.x, 0.3, at.z), 30)
          fog.fire(tmp.set(at.x, 0.2, at.z), 10)
          gusts.fire(at.x, at.z, 5.5)
          ctx.shake(0.4)
        }
        if (!live) swords.hide(p)
        else alive = true
      }
      // sentença solar: no ritmo das parcelas do dano, lanças de luz chovem do céu nele (clarão a cada uma)
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          if (burstN % 2 === 0) lance(burstN / 2)
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.3
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.3 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 10)
          glow.fire(tmp, 5)
          ctx.shake(0.05)
          burstN++
        }
      }
      for (const p of lances.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.04)
        if (drop(p, dt, H() * 4, 0.14, FLIP.spear, 0, LEAN_IN)) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          burn.fire(tmp.set(at.x, H() * 0.5, at.z), 10)
        }
        if (!live) lances.hide(p)
        else alive = true
      }
      // a auréola: o disco do sol acende atrás da coroa do juiz e gira devagar
      for (const p of halos.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.4)
        const s = p.node.scaling.x
        const jy = H() * 2.9 * 0.82
        p.node.position.set(jb.x + Math.sin(facing) * 0.5, jy - s * 0.5, jb.z + Math.cos(facing) * 0.5)
        p.node.rotation.set(0, facing + FACE.sun + Math.PI, 0)
        p.inner.rotation.x += dt * 0.8
        if (!live) halos.hide(p)
        else alive = true
      }
      if (shockT >= 0) {
        shockT += dt
        const out = clamp01((shockT - 0.5) / 0.7)
        shock.mesh.scaling.setAll(H() * (1.0 + 4.0 * ease(clamp01(shockT / 0.5))))
        shock.mesh.rotation.y += dt * 0.6
        shock.m.set(t, clamp01(shockT / 0.1), 0.8 * (1 - out), out)
        if (out >= 1) {
          shock.mesh.setEnabled(false)
          shockT = -1
        }
      }
      if (gusts.step(t, dt)) alive = true
      judges.tick(t, 1.6 + 0.4 * Math.sin(t * 5))
      swords.tick(t, 1.2 + 0.3 * Math.sin(t * 6))
      lances.tick(t, 1.0 + 0.3 * Math.sin(t * 9))
      halos.tick(t, 1.2 + 0.4 * Math.sin(t * 4))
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
      shockT = -1
      skySigil.mesh.setEnabled(false)
      shock.mesh.setEnabled(false)
      thread.mesh.setEnabled(false)
      streak.mesh.setEnabled(false)
      judges.stop()
      swords.stop()
      lances.stop()
      halos.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      judges.dispose()
      swords.dispose()
      lances.dispose()
      halos.dispose()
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
