// features/meu-mundo/laminas/combat-av/kits/noctis.ts — Show na luta do deus NOCTIS (jovem e adulto).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → Maru → Iris → Noctis → os demais
// (a Zephyra tem ficha à mão e fica para o fim). Identidade (signatures.ts noctis: família sombra, lua nas costas, golpe
// girando, sobem lâminas; nomes "Corredor da Lua", "Tiro de Prata", "Rastro Noturno", "Eclipse"): peças próprias do
// Tripo (nº 113–117) de aço negro e prata com runas azuis — a shuriken da lua, a kris ondulada, o espelho das fases, o
// lobo-deus uivando e a lua crescente. Movimento próprio: a peça nasce DEITADA no chão como a SOMBRA dela, numa poça
// escura que gira, e se LEVANTA pela base (passa um pouco e assenta) enquanto um crescente de prata varre por trás,
// fino → grosso (a Iris se materializa no ar; a Maru sobe da água; o Kragor sobe da fenda; o Aurion cai do céu; o
// Morkhan rompe do chão). Luar contido: azul e prata, nada soma em branco. Motor comum em show-motor.ts.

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
  star: `${SHOW_TRIPO}noctis-shuriken-849999.glb`,
  kris: `${SHOW_TRIPO}noctis-kris-15a2ff.glb`,
  mirror: `${SHOW_TRIPO}noctis-espelho-068814.glb`,
  wolf: `${SHOW_TRIPO}noctis-lobo-e0d33a.glb`,
  moon: `${SHOW_TRIPO}noctis-lua-ecc102.glb`,
}

// noctis.pal: #050a22 #2a3fa8 #8fa6ff #e0e6ff #ffffff — o topo de cada rampa fica abaixo do branco (luar contido)
const NIGHT: Ramp = ["#040818", "#2a3fa8", "#7f96f0"]
const SILVER: Ramp = ["#080c1c", "#56689e", "#b0bfec"]
const RIM: Ramp = ["#060a24", "#3d55d0", "#9fb2ff"]
/** a poça de sombra: quase preta, só a borda azul acende */
const SHADE: Ramp = ["#010208", "#0a1236", "#2c3f96"]
const MIST: Tone = { grain: "zp_spark", hi: "#9fb2ff", lo: "#0a1030", smokeHi: "#161c3c", smokeLo: "#04060f" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: o lobo tem o focinho em +X (+π/2 = de cara para o yaw); a lua é um crescente no plano
 * Y-Z com o lado bom em +X; o espelho é uma chapa com o vidro em ±X, o lado bom em +X — no Escudo fica −π/2 de
 * propósito (a câmera do escudo fica ATRÁS dele e vê o vidro). A kris vem de ponta para BAIXO: vira no `inner.x`.
 * A shuriken é uma chapa no plano X-Y (normal em Z): deita no `inner.x` = π/2.
 */
const FACE = { wolf: Math.PI / 2, moon: Math.PI / 2, mirror: -Math.PI / 2 }
const KRIS_FLIP = Math.PI

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Lascas de luar: azul e prata (uma Burst por cor; `fire` reparte, `one` escolhe). */
class Glints {
  private readonly b: Burst[]
  constructor(k: Kit, name: string, cap = 60, big = 1) {
    const cols: [string, string][] = [["#8fa6ff", "#0a1238"], ["#b4c2ee", "#10162e"]]
    this.b = cols.map(([from, to], i) => k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}-${i}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from, to, size: [0.05 * big, 0.15 * big], life: [0.45, 1.0], speed: [2.0, 5.5], gravity: -6, up: true, spin: 4, stretch: true })))
  }
  fire(at: Vector3, n: number) {
    const each = Math.max(1, Math.round(n / 2))
    for (const b of this.b) b.fire(at, each)
  }
  one(at: Vector3, n: number, i: number) {
    this.b[i % 2].fire(at, n)
  }
}
/** Poeira de luar subindo devagar. */
function motes(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#9fb2ff", to: "#060a24", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 1.0, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = NIGHT, id: SigilId = "moon") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 0.95, ring: 0.04 }, null)
}
/** Pulso que vai e volta: 0 → amt → 0 entre `at` e `at + dur`. */
const pulse = (t: number, at: number, dur: number, amt: number) => amt * Math.sin(Math.PI * clamp01((t - at) / dur))

/**
 * A sombra que se levanta (o movimento do Noctis): onde a peça vai nascer abre uma POÇA de sombra girando no chão
 * (quase preta, só a borda azul acende) e, por trás da peça, um CRESCENTE de prata varre de baixo para cima enquanto
 * ela se levanta (fino → grosso). `fire(x, z, tamanho, yaw)`; `step` devolve true enquanto algum está aceso.
 */
class Shadows {
  private readonly sets: { pool: ReturnType<Kit["part"]>; arc: ReturnType<Kit["part"]>; t: number; size: number }[]
  private i = 0
  constructor(k: Kit, tag: string, n: number) {
    this.sets = Array.from({ length: n }, (_, s) => {
      const pool = k.part(quadMesh(k.ctx.scene, `${tag}-pool-${s}`, 1), "radial", SHADE, { tex: k.tex("zp_vortex"), noise: 0.35, gain: 0.8, ring: 0.1 }, null)
      const arc = k.part(taperArc(k.ctx.scene, `${tag}-arc-${s}`, 1, 2.4, 0.02, 0.32), "ribbon", SILVER, { tex: k.tex("fx_rays", true), scroll: [-2, 0], noise: 0.4, taper: 0.06, gain: 0.75 }, null)
      pool.mesh.setEnabled(false)
      arc.mesh.setEnabled(false)
      return { pool, arc, t: -1, size: 1 }
    })
  }
  fire(x: number, z: number, size: number, yaw: number) {
    const s = this.sets[this.i++ % this.sets.length]
    s.t = 0
    s.size = size
    s.pool.mesh.position.set(x, 0.045 + (this.i % 5) * 0.002, z)
    s.pool.mesh.setEnabled(true)
    // o crescente em pé, no plano que contém o yaw (a peça se levanta nesse plano), centrado na base dela
    s.arc.mesh.position.set(x, 0.05, z)
    s.arc.mesh.rotation.set(-Math.PI / 2, yaw + Math.PI / 2, 0)
    s.arc.mesh.scaling.setAll(size * 0.9)
    s.arc.mesh.setEnabled(true)
  }
  step(t: number, dt: number) {
    let alive = false
    for (const s of this.sets) {
      if (s.t < 0) continue
      s.t += dt
      const out = clamp01((s.t - 0.9) / 0.7)
      s.pool.mesh.scaling.setAll(s.size * (0.4 + 0.9 * ease(clamp01(s.t / 0.3))))
      s.pool.mesh.rotation.y -= dt * 2.2
      s.pool.m.set(t, clamp01(s.t / 0.25), 0.7 * (1 - out), out)
      const u = s.t - 0.04
      const aOut = clamp01((u - 0.4) / 0.5)
      s.arc.m.set(t, clamp01(u / 0.35), u < 0 ? 0 : 0.8 * (1 - aOut), aOut, clamp01(u / 0.3) * 1.05, 1.6)
      if (aOut >= 1) s.arc.mesh.setEnabled(false)
      if (out >= 1) {
        s.pool.mesh.setEnabled(false)
        s.arc.mesh.setEnabled(false)
        s.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const s of this.sets) {
      s.t = -1
      s.pool.mesh.setEnabled(false)
      s.arc.mesh.setEnabled(false)
    }
  }
}

/**
 * A peça se levanta da sombra: nasce DEITADA no chão (o topo para longe do yaw, como a sombra dela) e gira pela base
 * até ficar de pé em `rise` s, passando um pouco e assentando (backOut). `lean` = inclinação final do topo para o yaw;
 * `face` = giro do arquivo (no inner, em volta do eixo vertical); `flip` = giro do arquivo no inner.x. Devolve true
 * no quadro em que termina de levantar.
 */
function standUp(p: Piece, dt: number, rise: number, face: number, lean = 0, flip = 0, y = 0) {
  const was = p.t - dt
  const u = backOut(clamp01(p.t / rise))
  const lie = -1.5
  const bob = Math.sin(p.t * 2.0 + p.seed * 6) * 0.03 * p.size * clamp01((p.t - rise) / 0.3)
  p.node.position.set(p.base.x, y + bob, p.base.z)
  p.node.rotation.set(lie + (lean - lie) * u, p.yaw, 0)
  p.inner.rotation.set(flip, face, 0)
  return was < rise && p.t >= rise
}

// ─────────────────────────── CORTE: Tiro de Prata ───────────────────────────
// Da mão saem dois arcos (azul e prata) finos→grossos e a SHURIKEN da lua voa deitada na linha do golpe, girando como
// uma serra, com rastro de luar. No alvo, a terra escurece em poças de sombra: duas KRIS ondaladas se levantam do chão
// DOS LADOS dele (deitadas para fora, como sombras) e a 0,5 s cortam em X; quatro kris se levantam atrás dele, uma a
// uma; selo da lua no chão. Fica ~2 s e se apaga em luar.

function noctisSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NB = 4
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-nct-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? SILVER : NIGHT, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = [NIGHT, SILVER].map((ramp, i) => k.part(taperStrip(scene, `av-nct-trail-${i}`, 0.015, 0.45), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.star, 1, "av-nct-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const blades = new Solids(k, URL.kris, 2, "av-nct-sblade", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const back = new Solids(k, URL.kris, NB, "av-nct-sback", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const floor = sigilFloor(k, "sfloor", 512, NIGHT, "moon")
  const shade = new Shadows(k, "av-nct-sshade", 6)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const glints = new Glints(k, "glints", 60)
  const haze = motes(k, "motes", 40)
  const gusts = new Gusts(k, "av-nct-sgust", RIM, MIST, 4)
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
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 0.5) * 0.14, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }

  return {
    ready: Promise.all([flyer.ready, blades.ready, back.ready]),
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
        p.size = H() * 0.6
        fly = p
        flying = true
        glints.fire(start, 12)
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
        // as duas kris: DOS LADOS do alvo, deitadas para fora; levantam com a ponta para ele
        blades.items.forEach((p, i) => {
          blades.use(p)
          const ang = yaw + (i ? -1.57 : 1.57)
          p.base.set(hit.x + Math.sin(ang) * 2.0, 0, hit.z + Math.cos(ang) * 2.0)
          p.size = H() * 1.8
          p.hold = 1.9 + i * 0.05
          p.t = -0.04 - i * 0.07
          p.roll = i ? -1 : 1
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
          shade.fire(p.base.x, p.base.z, p.size * 0.7, p.yaw)
        })
        // quatro kris atrás dele (e meio de lado), levantando uma a uma
        back.items.forEach((p, i) => {
          back.use(p)
          const ang = yaw + [0.35, -0.35, 0.95, -0.95][i]
          const r = 1.3 + (i % 2) * 0.3
          p.base.set(hit.x + Math.sin(ang) * r, 0, hit.z + Math.cos(ang) * r)
          p.size = H() * (1.0 + (i % 2) * 0.2)
          p.hold = 1.4 + i * 0.05
          p.t = -0.2 - i * 0.12
          p.roll = 0
          p.yaw = ang + Math.PI
          p.node.scaling.setAll(0.001)
        })
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        glints.fire(tmp.set(hit.x, 0.8, hit.z), 30)
        haze.fire(tmp.set(hit.x, 0.4, hit.z), 12)
        fog.fire(tmp.set(hit.x, 0.2, hit.z), 6)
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
      // a shuriken voa DEITADA girando como serra (a chapa do arquivo tem a normal em Z: deita no inner.x)
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.7, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.set(Math.PI / 2, 0, p.t * 22)
        puff -= dt
        if (puff <= 0) {
          puff = 0.04
          glints.fire(tmp.copyFrom(head), 3)
        }
        alive = true
      }
      // kris dos lados: levantam da sombra em 0,4 s; a 0,5 s cortam em X (o topo desce sobre ele)
      for (const p of blades.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => glints.fire(tmp.set(q.node.position.x, H() * 0.8, q.node.position.z), 12))
        const lean = pulse(p.t, 0.5, 0.45, 0.75) + ease(clamp01((p.t - 0.5) / 0.2)) * 0.1
        if (standUp(p, dt, 0.4, 0, lean, KRIS_FLIP)) {
          glints.fire(tmp.set(p.base.x, H() * 0.7, p.base.z), 18)
          gusts.fire(p.base.x, p.base.z, 2.2)
          ctx.shake(0.12)
        }
        if (!cutDone && p.t > 0.66) {
          cutDone = true
          glints.fire(tmp.set(hit.x, H() * 0.8, hit.z), 36)
          haze.fire(tmp.set(hit.x, H() * 1.1, hit.z), 14)
          gusts.fire(hit.x, hit.z, 3.2)
          ctx.shake(0.22)
        }
        if (!live) blades.hide(p)
        else alive = true
      }
      // kris de trás: cada uma abre a poça, levanta inclinada para ele e fica
      back.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.06, (q) => glints.one(tmp.set(q.base.x, 0.4, q.base.z), 8, i))
        if (first && p.t > 0) shade.fire(p.base.x, p.base.z, p.size * 0.6, p.yaw)
        if (standUp(p, dt, 0.35, 0, 0.22, KRIS_FLIP)) {
          glints.one(tmp.set(p.base.x, 0.3, p.base.z), 14, i)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 2)
          ctx.shake(0.06)
        }
        if (!live) back.hide(p)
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
      if (shade.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      blades.tick(t, 1.0 + 0.3 * Math.sin(t * 7))
      back.tick(t, 0.9 + 0.25 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      flyer.stop()
      blades.stop()
      back.stop()
      shade.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      blades.dispose()
      back.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Rastro Noturno ───────────────────────────
// Enquanto ele arranca, um rastro de sombra corre no chão e KRIS se levantam da sombra pelo caminho (lados alternados,
// deitadas para fora e erguidas). Na chegada as kris afundam e cinco SHURIKENS se levantam das poças em volta do
// adversário (atrás e dos lados), de pé girando como serras, e disparam nele uma a uma no ritmo do dano em parcelas.

function noctisDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.kris, NV, "av-nct-dpath", { rim: RIM, rimGain: 0.85, grain: "zp_spark", vein: [1.2, 2.2] })
  const shots = new Solids(k, URL.star, NV, "av-nct-dshot", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const trails = [SHADE, NIGHT].map((ramp, i) => k.part(taperStrip(scene, `av-nct-dtrail-${i}`, 0.03, i ? 0.5 : 1.2), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: i ? 0.8 : 0.9 }, null))
  const shade = new Shadows(k, "av-nct-dshade", 10)
  const gusts = new Gusts(k, "av-nct-dgust", RIM, MIST, 8)
  const glints = new Glints(k, "glints", 80)
  const fog = smoke(k, "fog", 26, 1, MIST)
  const haze = motes(k, "motes", 40)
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
      p.mesh.position.set(start.x, 0.04 + i * 0.004, start.z)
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
    p.size = H() * 0.75
    p.hold = -1
    p.t = 0
    p.roll = s
    // deitada para FORA do caminho: o nó olha para dentro (o topo levanta e fica inclinado para o caminho)
    p.yaw = yaw + (s > 0 ? -Math.PI / 2 : Math.PI / 2)
    p.node.scaling.setAll(0.001)
    shade.fire(x, z, p.size * 0.7, p.yaw)
    dropped++
  }

  /** uma shuriken se levanta da poça em volta dele (atrás e dos lados: na frente tampa a câmera) */
  const shoot = (n: number) => {
    const p = shots.take()
    // yaw aponta dele para o adversário: 0 = atrás do adversário
    const ang = yaw + [0, 0.9, -0.9, 1.6, -1.6][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 2.1, H() * (0.9 + (n % 2) * 0.35), foe.z + Math.cos(ang) * 2.1)
    p.size = H() * 0.6
    p.hold = 0.6
    p.t = 0
    p.roll = n
    p.yaw = ang + Math.PI
    p.node.scaling.setAll(0.001)
    shade.fire(p.base.x, p.base.z, p.size * 1.1, p.yaw)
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
        glints.fire(tmp.set(a.at.x, 0.6, a.at.z), 15)
        fog.fire(tmp.set(a.at.x, 0.2, a.at.z), 4)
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
        glints.fire(tmp.set(at.x, 0.9, at.z), 18)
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
          glints.fire(tmp.set(at.x, 0.4, at.z), 3)
          if (Math.random() < 0.4) fog.fire(tmp.set(at.x, 0.15, at.z), 1)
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
      // as shurikens do adversário: espera e uma a cada 0,12 s (o ritmo do drip)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.3 + volleyN * 0.12) shoot(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      if (shade.step(t, dt)) alive = true
      // kris do caminho: levantam da sombra inclinadas para o caminho
      path.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.05, (q) => glints.fire(tmp.set(q.base.x, q.size * 0.6, q.base.z), 10))
        if (standUp(p, dt, 0.3, 0, 0.25, KRIS_FLIP)) {
          glints.one(tmp.set(p.base.x, p.size * 0.8, p.base.z), 10, i)
          gusts.fire(p.base.x, p.base.z, 1.8)
        }
        if (!live) path.hide(p)
        else alive = true
      })
      // shurikens: levantam de pé (0,2 s) girando como serra, miram e disparam até ele em 0,12 s; somem nele em luar
      shots.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.1)
        const go = ease(clamp01((p.t - 0.22) / 0.12))
        const tx = foe.x
        const ty = H() * 0.6
        const tz = foe.z
        const dx = tx - p.base.x
        const dy = ty - p.base.y
        const dz = tz - p.base.z
        const up = ease(clamp01(p.t / 0.2))
        p.node.position.set(p.base.x + dx * go * 0.9, p.base.y * up + dy * go * 0.9 - p.size * 0.5, p.base.z + dz * go * 0.9)
        // o nó aponta para ele; a chapa fica de pé no plano do voo (normal para o lado) e gira no próprio eixo
        p.node.rotation.set(0, Math.atan2(dx, dz), 0)
        p.inner.rotation.set(0, Math.PI / 2, p.t * 26)
        if (go >= 1 && p.hold > 0.1) {
          p.hold = 0.05
          p.t = Math.max(p.t, 0.1)
          glints.one(tmp.set(tx, ty, tz), 16, i)
          haze.fire(tmp.set(tx, ty, tz), 4)
          gusts.fire(tx, tz, 2.0)
          ctx.shake(0.1)
        }
        if (!live) shots.hide(p)
        else alive = true
      })
      path.tick(t, 0.85 + 0.25 * Math.sin(t * 7))
      shots.tick(t, 1.0 + 0.4 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      gusts.stop()
      shade.stop()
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

// ─────────────────────────── ESCUDO: Eclipse ───────────────────────────
// A sombra se abre em volta dele; quatro ESPELHOS da lua se levantam do chão (deitados de cara para baixo, como
// sombras) na frente e dos lados (a câmera do escudo fica ATRÁS dele e vê o vidro), selo da lua no chão, um crescente
// de prata atrás, três luas crescentes orbitam girando, poeira de luar. Golpe recebido: as runas acendem, os espelhos
// tremem e soltam luar.

function noctisShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const NG = 3
  const mirrors = new Solids(k, URL.mirror, NS, "av-nct-hmirror", { rim: RIM, rimGain: 0.7, grain: "zp_spark", vein: [1.0, 1.8] })
  const moons = new Solids(k, URL.moon, NG, "av-nct-hmoon", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-nct-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", SILVER, { tex: k.tex("fx_rays", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.75 }, null)
  const floor = sigilFloor(k, "hfloor", 512, NIGHT, "moon")
  const shade = new Shadows(k, "av-nct-hshade", NS)
  const fog = smoke(k, "fog", 20, 1, MIST)
  const glints = new Glints(k, "glints", 50)
  const haze = motes(k, "motes", 60)
  const gusts = new Gusts(k, "av-nct-hgust", RIM, MIST, 2)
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
    ready: Promise.all([mirrors.ready, moons.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        mirrors.items.forEach((p, i) => {
          mirrors.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 0.95 : 1.05)
          p.hold = -1
          p.t = -0.1 - i * 0.08
          // o nó olha para FORA (o yaw do espelho): deitado para dentro, levanta para fora
          p.yaw = facing + ANG[i]
          p.base.set(at.x + Math.sin(p.yaw) * 1.4, 0, at.z + Math.cos(p.yaw) * 1.4)
          p.node.scaling.setAll(0.001)
        })
        moons.items.forEach((p, i) => {
          moons.use(p)
          p.yaw = (i / NG) * Math.PI * 2
          p.size = H() * 0.3
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        guard.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 8)
        glints.fire(tmp.set(at.x, 1.0, at.z), 24)
        gusts.fire(at.x, at.z, 4.4)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flash = 1
        glints.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        mirrors.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        moons.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      lay()
      for (const q of mirrors.items) q.base.set(at.x + Math.sin(q.yaw) * 1.4, 0, at.z + Math.cos(q.yaw) * 1.4)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      moteT -= dt
      let alive = false
      // espelhos: abrem a poça e se levantam, ficando de pé (o vidro para dentro: a câmera atrás dele o vê)
      mirrors.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.06, (q) => glints.fire(tmp.set(q.node.position.x, H() * 0.6, q.node.position.z), 10))
        if (first && p.t > 0) shade.fire(p.base.x, p.base.z, p.size * 0.8, p.yaw)
        if (standUp(p, dt, 0.5, FACE.mirror, -0.05, 0, 0.04)) {
          glints.one(tmp.set(p.base.x, H() * 0.5, p.base.z), 12, i)
          ctx.shake(0.05)
        }
        p.node.rotation.z = Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 6)
        if (!live) mirrors.hide(p)
        else alive = true
      })
      // luas em órbita (alturas alternadas), girando
      moons.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.3 + flash)
        const r = 0.95
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.y = FACE.moon + t * (i % 2 ? -1.6 : 1.6) * (1 + flash)
        if (!live) moons.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        haze.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 1)
        if (Math.random() < 0.3) glints.one(tmp.set(at.x + Math.sin(a) * 1.4, 0.3, at.z + Math.cos(a) * 1.4), 1, Math.floor(Math.random() * 2))
      }
      mirrors.tick(t, 0.75 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      moons.tick(t, 1.1 + flash + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      if (shade.step(t, dt)) alive = true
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
      mirrors.stop()
      moons.stop()
      shade.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      mirrors.dispose()
      moons.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Corredor da Lua ───────────────────────────
// Padrão aprovado pelo Alex (Brasa/Rochedo/raposas/Morkhan/Aurion/Kragor/Maru/Iris, 17–18/12): ergue a mão (RCast)
// com um selo da lua PEQUENO colado nela, girando, câmera perto sobre o ombro até 0,7 s; a câmera vira para o
// oponente: a terra escurece e seis KRIS se levantam da sombra em DUAS FILEIRAS atrás dele — o corredor — inclinadas
// para dentro; no fim do corredor o LOBO-deus se levanta da sombra e, a 1,2 s, uiva (ergue o focinho): a SHURIKEN
// gigante se levanta da sombra bem atrás do adversário, de pé, girando como serra; luar explode nele no ritmo do dano
// em parcelas; quatro luas crescentes orbitam o lobo; tela um pouco escura, vento e poeira de luar.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** quanto o lobo nasce atrás do alvo (m): no fim do corredor (a lição do ídolo do Kragor: não encher a câmera) */
const BACK = 3.6
const NR = 6

function noctisUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const wolves = new Solids(k, URL.wolf, 1, "av-nct-wolf", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  const blades = new Solids(k, URL.kris, NR, "av-nct-ublade", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.2, 2.2] })
  const stars = new Solids(k, URL.star, 1, "av-nct-ustar", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.4, 2.6] })
  const moons = new Solids(k, URL.moon, 4, "av-nct-umoon", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.4], spiral: true })
  const hTex = sigilTex(scene, "av-nct-hsig", tier === "low" ? 256 : 512, "moon")
  const fTex = sigilTex(scene, "av-nct-fsig", tier === "low" ? 512 : 1024, "moon")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-nct-hsigil", 1, true), "radial", SILVER, { tex: hTex, noise: 0.1, gain: 1.2, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-nct-fsigil", 1), "radial", NIGHT, { tex: fTex, noise: 0.1, gain: 0.95, ring: 0.04 }, null)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-nct-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.7), "ribbon", i ? SILVER : NIGHT, { tex: k.tex("fx_rays", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.8 }, null))
  const shade = new Shadows(k, "av-nct-ushade", 9)
  const fog = smoke(k, "fog", 30, 1.3, MIST)
  const glints = new Glints(k, "glints", 120, 1.4)
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#b4c2ee", to: "#0a1030", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const haze = motes(k, "motes", 80)
  const gusts = new Gusts(k, "av-nct-ugust", RIM, MIST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let howled = false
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
    const fx = Math.sin(facing)
    const fz = Math.cos(facing)
    const g = wolves.take()
    // no fim do corredor, atrás do alvo, de cara para quem lançou
    g.base.set(at.x + fx * BACK, 0, at.z + fz * BACK)
    g.size = H() * 2.0
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.scaling.setAll(0.001)
    shade.fire(g.base.x, g.base.z, g.size * 0.9, g.yaw)
    // o corredor: seis kris em duas fileiras atrás dele, inclinadas para dentro, levantando uma a uma
    blades.items.forEach((c, i) => {
      blades.use(c)
      const s = i % 2 ? 1 : -1
      const along = 0.1 + Math.floor(i / 2) * 1.15
      c.base.set(at.x + fx * along + fz * s * 1.35, 0, at.z + fz * along - fx * s * 1.35)
      c.size = H() * (1.3 + (i % 2) * 0.15)
      c.hold = 2.0 + i * 0.04
      c.t = -0.05 - Math.floor(i / 2) * 0.12 - (i % 2) * 0.05
      c.roll = s
      // o nó olha para o eixo do corredor: o topo se inclina para dentro
      c.yaw = Math.atan2(-fz * s, fx * s)
      c.node.scaling.setAll(0.001)
    })
    moons.items.forEach((r, i) => {
      moons.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.32
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    glints.fire(tmp.set(at.x, 0.8, at.z), 50)
    fog.fire(tmp.set(at.x, 0.3, at.z), 12)
    haze.fire(tmp.set(at.x, 0.5, at.z), 24)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.4)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  /** o uivo do lobo: a shuriken gigante se levanta da sombra bem atrás do adversário, de pé, girando como serra */
  const howl = () => {
    howled = true
    const c = stars.take()
    c.base.set(at.x + Math.sin(facing) * 0.9, 0, at.z + Math.cos(facing) * 0.9)
    c.size = H() * 1.9
    c.hold = 1.3
    c.t = 0
    c.roll = 1
    c.yaw = facing + Math.PI
    c.node.scaling.setAll(0.001)
    shade.fire(c.base.x, c.base.z, c.size * 0.8, c.yaw)
  }

  return {
    ready: Promise.all([wolves.ready, blades.ready, stars.ready, moons.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        // a sombra se abre BEM em cima do adversário
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        gust2 = false
        howled = false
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
      // kris do corredor: cada uma abre a poça, levanta e se inclina para dentro
      blades.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.06, (q) => glints.one(tmp.set(q.base.x, H() * 0.8, q.base.z), 10, i))
        if (first && p.t > 0) shade.fire(p.base.x, p.base.z, p.size * 0.6, p.yaw)
        const lean = 0.3 * ease(clamp01((p.t - 0.4) / 0.35)) + pulse(p.t, 0.4, 0.6, 0.2)
        if (standUp(p, dt, 0.4, 0, lean, KRIS_FLIP)) {
          glints.one(tmp.set(p.base.x, H() * 0.6, p.base.z), 12, i)
          ctx.shake(0.05)
        }
        if (!live) blades.hide(p)
        else alive = true
      })
      // a shuriken gigante: levanta da sombra de pé e gira como serra, subindo um pouco; depois afunda
      for (const p of stars.items) {
        if (!p.on) continue
        const was = p.t - dt
        const live = grow(p, dt, 0.08, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 8))
        const up = backOut(clamp01(p.t / 0.35))
        p.node.position.set(p.base.x, -p.size * 0.5 * (1 - up) + p.size * 0.12 * up, p.base.z)
        p.node.rotation.set(0, p.yaw, 0)
        p.inner.rotation.set(0, Math.PI / 2, p.t * 14)
        if (was < 0.3 && p.t >= 0.3) {
          glints.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 60)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          haze.fire(tmp.set(at.x, H() * 0.8, at.z), 20)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.38)
        }
        if (!live) stars.hide(p)
        else alive = true
      }
      // luar explode nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - 0.85
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          glints.one(tmp, 14, burstN)
          glints.one(tmp, 6, burstN + 1)
          ctx.shake(0.06)
          burstN++
        }
      }
      // o lobo: levanta da sombra no fim do corredor e, a 1,2 s, uiva (o focinho sobe: inclina o topo para trás)
      for (const p of wolves.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.08, (q) => {
          glints.fire(tmp.set(q.base.x, q.size * 0.5, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const lean = -pulse(p.t, 1.1, 0.9, 0.3)
        standUp(p, dt, 0.7, FACE.wolf, lean)
        const sway = Math.sin(Math.max(0, p.t - 0.7) * 1.4) * 0.05 * ease(clamp01((p.t - 0.7) / 0.4))
        p.node.rotation.z = sway
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.4) {
          puff = 0.06
          glints.one(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * (0.3 + Math.random() * 0.5), p.base.z + (Math.random() - 0.5) * p.size * 0.6), 1, Math.floor(t * 5))
          if (Math.random() < 0.3) haze.fire(tmp.set(p.base.x + (Math.random() - 0.5) * p.size, p.size * 0.8, p.base.z), 1)
        }
        if (!howled && p.t > 1.2) {
          howl()
          const mx = p.base.x + Math.sin(p.yaw) * p.size * 0.4
          const mz = p.base.z + Math.cos(p.yaw) * p.size * 0.4
          glints.fire(tmp.set(mx, p.size * 0.8, mz), 30)
          haze.fire(tmp.set(p.base.x, p.size * 0.9, p.base.z), 16)
          gusts.fire(p.base.x, p.base.z, 4)
        }
        if (!live) wolves.hide(p)
        else alive = true
      }
      // luas: orbitam o lobo em alturas diferentes, girando
      moons.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * BACK
        const cz = at.z + Math.cos(facing) * BACK
        const ang = p.yaw + (rt - 0.85) * 1.3 * p.roll
        const r = H() * 1.6
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.7 + (i % 2) * 0.6) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang, 0)
        p.inner.rotation.y = FACE.moon + t * 2 * p.roll
        if (!live) moons.hide(p)
        else alive = true
      })
      if (boom) {
        const u = rt - 0.85
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.1
          s.mesh.position.y = 0.2 + Math.min(1, Math.max(0, v) / 0.6) * (1.0 + i * 0.7)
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
      if (shade.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      wolves.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      blades.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
      stars.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      moons.tick(t, 1.1 + 0.4 * Math.sin(t * 7))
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
      wolves.stop()
      blades.stop()
      stars.stop()
      moons.stop()
      shade.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wolves.dispose()
      blades.dispose()
      stars.dispose()
      moons.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Noctis: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function noctisKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: noctisSlash }
  if (s.dash) s.dash = { ...s.dash, fx: noctisDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: noctisShield }
  if (s.ult) s.ult = { ...s.ult, fx: noctisUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_rays", "zp_spark", "zp_vortex", "fx_ripple"])] }
}

/** O deus Noctis (registry.ts tira o "_jovem"): jovem e adulto. */
export const NOCTIS_SHOW_BODIES = ["noctis"]
