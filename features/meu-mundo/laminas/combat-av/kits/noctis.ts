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
// Deuses diferentes (18/12, Alex: "cada um com uma particularidade"): coreografia só dele — o lobo sai da SOMBRA do
// adversário (que se estica para trás) e salta nele, com o halo da lua de pé nas costas do Noctis e a tela em noite,
// câmera atrás do alvo olhando para o Noctis; shuriken que ricocheteia 3 vezes e kris que sai da sombra e apunhala no
// Corte; shurikens em órbita disparadas juntas na Investida; espelhos que piscam no Escudo.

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

// ─────────────────────────── CORTE: Tiro de Prata ───────────────────────────
// Deuses diferentes (18/12): da mão saem dois arcos e a SHURIKEN da lua voa deitada girando como serra. No alvo ela
// RICOCHETEIA 3 vezes em zigue-zague em volta dele (cada corda raspa o corpo: corte + faísca em cada quique, em alturas
// alternadas) e sobe se apagando; então a sombra DELE se abre atrás (meio de lado, para a câmera ver) e uma KRIS se
// levanta dela e o apunhala pelas costas. Selo da lua no chão.

/** ângulos dos quiques em volta do alvo (0 = atrás dele, visto de quem lançou); cada corda passa a ~0,5 m do meio */
const RICO = [Math.PI + 0.3, Math.PI + 2.9, Math.PI + 5.5, Math.PI + 8.1]
const RICO_R = 2.2
const RICO_SEG = 0.2

function noctisSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-nct-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? SILVER : NIGHT, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = [NIGHT, SILVER].map((ramp, i) => k.part(taperStrip(scene, `av-nct-trail-${i}`, 0.015, 0.45), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.star, 1, "av-nct-sfly", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.3, 2.4] })
  // o rastro de cada corda do ricochete: fita de prata DE PÉ (lê de longe, da câmera atrás dele)
  const zig = RICO.slice(1).map((_, i) => k.part(taperStrip(scene, `av-nct-zig-${i}`, 0.03, 0.42), "ribbon", i % 2 ? NIGHT : SILVER, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [2, 1], noise: 0.4, taper: 0.06, gain: 1.1, twoSided: true }, null))
  const zigT = zig.map(() => -1)
  const stab = new Solids(k, URL.kris, 1, "av-nct-sstab", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.2, 2.2] })
  const floor = sigilFloor(k, "sfloor", 512, NIGHT, "moon")
  const shade = new Shadows(k, "av-nct-sshade", 3)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const glints = new Glints(k, "glints", 70)
  const haze = motes(k, "motes", 40)
  const gusts = new Gusts(k, "av-nct-sgust", RIM, MIST, 5)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  const pts = RICO.map(() => new Vector3())
  let fly: Piece | null = null
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let floorT = -1
  let flying = false
  let ricoT = -1
  let ricoN = 0
  let cutN = 0
  let stabbed = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 0.5) * 0.14, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }

  /** a kris sai da sombra dele atrás (meio de lado) */
  const rise = () => {
    const p = stab.take()
    const ang = yaw + 0.95
    p.base.set(hit.x + Math.sin(ang) * 1.4, 0, hit.z + Math.cos(ang) * 1.4)
    p.size = H() * 1.5
    p.hold = 0.9
    p.t = 0
    p.yaw = ang + Math.PI
    p.node.scaling.setAll(0.001)
    stabbed = false
    shade.fire(p.base.x, p.base.z, p.size * 0.8, p.yaw)
    fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
  }

  return {
    ready: Promise.all([flyer.ready, stab.ready]),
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
        ricoT = -1
        for (const p of trails) p.mesh.setEnabled(true)
        placeTrail()
        const p = flyer.take()
        p.hold = -1
        p.size = H() * 0.85
        fly = p
        flying = true
        glints.fire(start, 12)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        RICO.forEach((th, i) => {
          const ang = yaw + th
          pts[i].set(hit.x + Math.sin(ang) * RICO_R, H() * (i % 2 ? 1.15 : 0.75), hit.z + Math.cos(ang) * RICO_R)
        })
        ricoT = 0
        ricoN = 0
        cutN = 0
        floorT = 0
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        glints.fire(tmp.set(hit.x, 0.8, hit.z), 24)
        haze.fire(tmp.set(hit.x, 0.4, hit.z), 10)
        gusts.fire(hit.x, hit.z, 3.6)
        ctx.shake(0.16)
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
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        if (flying) {
          // voo até o alvo: deitada girando como serra
          p.node.position.set(head.x, Math.max(0.7, head.y) - p.size * 0.5, head.z)
          p.node.rotation.set(0, yaw, 0)
        } else if (ricoT >= 0) {
          // o ricochete: da frente dele, de quique em quique (cordas que raspam o corpo)
          ricoT += dt
          const seg = Math.min(RICO.length - 2, Math.floor(ricoT / RICO_SEG))
          const u = clamp01((ricoT - seg * RICO_SEG) / RICO_SEG)
          const a0 = ricoT < RICO_SEG ? head : pts[seg]
          const a1 = pts[seg + 1]
          const ay = ricoT < RICO_SEG ? Math.max(0.7, head.y) : a0.y
          const x = a0.x + (a1.x - a0.x) * u
          const z = a0.z + (a1.z - a0.z) * u
          const y = ay + (a1.y - ay) * u
          p.node.position.set(x, y - p.size * 0.5, z)
          const sy = Math.atan2(a1.x - a0.x, a1.z - a0.z)
          p.node.rotation.set(0, sy, (seg % 2 ? 0.35 : -0.35))
          const zg = zig[seg]
          if (zigT[seg] < 0) {
            zigT[seg] = 0
            zg.mesh.setEnabled(true)
          }
          const hz = Math.hypot(x - a0.x, z - a0.z)
          zg.mesh.position.set(a0.x, ay, a0.z)
          zg.mesh.rotation.set(Math.atan2(-(y - ay), hz), sy, Math.PI / 2)
          zg.mesh.scaling.set(1, 1, Math.max(0.05, Math.hypot(hz, y - ay)))
          if (cutN <= seg && u >= 0.5) {
            cutN = seg + 1
            glints.fire(tmp.set(x, y, z), 26)
            gusts.fire(hit.x, hit.z, 2.6)
            ctx.shake(0.16)
            ctx.hitStop(0.03)
          }
          while (ricoN < RICO.length - 1 && ricoT >= (ricoN + 1) * RICO_SEG) {
            const q = pts[ricoN + 1]
            glints.one(q, 18, ricoN)
            haze.fire(q, 4)
            ricoN++
            ctx.shake(0.07)
          }
          if (ricoT >= (RICO.length - 1) * RICO_SEG) {
            // depois do último quique sobe girando e se apaga em luar
            const up = ricoT - (RICO.length - 1) * RICO_SEG
            const last = pts[RICO.length - 1]
            p.node.position.set(last.x, last.y - p.size * 0.5 + up * 4, last.z)
            const f = 1 - clamp01(up / 0.35)
            p.node.scaling.setAll(Math.max(0.001, p.size * f))
            if (up >= 0.35) {
              flyer.hide(p)
              fly = null
              ricoT = -1
              rise()
            }
          }
        }
        p.inner.rotation.set(Math.PI / 2, 0, p.t * 24)
        puff -= dt
        if (puff <= 0) {
          puff = 0.035
          glints.fire(tmp.copyFrom(p.node.position).addInPlaceFromFloats(0, p.size * 0.5, 0), 3)
        }
        alive = true
      }
      zig.forEach((zg, i) => {
        if (zigT[i] < 0) return
        zigT[i] += dt
        const fade = clamp01((zigT[i] - RICO_SEG - 0.3) / 0.5)
        zg.m.set(t, 1, 0.9 * (1 - fade), fade, 1.05, 0)
        if (fade >= 1) {
          zg.mesh.setEnabled(false)
          zigT[i] = -1
        } else alive = true
      })
      // a kris: levanta da sombra (0,3 s), recua o topo e apunhala (o topo desce sobre ele), fica e afunda
      for (const p of stab.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.06, (q) => glints.fire(tmp.set(q.base.x, H() * 0.6, q.base.z), 12))
        const lean = -pulse(p.t, 0.3, 0.22, 0.35) + ease(clamp01((p.t - 0.42) / 0.1)) * 0.85
        standUp(p, dt, 0.3, 0, lean, KRIS_FLIP)
        if (!stabbed && p.t > 0.52) {
          stabbed = true
          glints.fire(tmp.set(hit.x, H() * 0.75, hit.z), 44)
          haze.fire(tmp.set(hit.x, H() * 1.0, hit.z), 14)
          fog.fire(tmp.set(hit.x, 0.3, hit.z), 4)
          gusts.fire(hit.x, hit.z, 3.4)
          ctx.shake(0.26)
          ctx.hitStop(0.06)
        }
        if (!live) stab.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 2.0) / 0.6)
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
      flyer.tick(t, 1.2 + 0.3 * Math.sin(t * 8))
      stab.tick(t, 1.1 + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = ricoT = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      zig.forEach((zg, i) => {
        zg.mesh.setEnabled(false)
        zigT[i] = -1
      })
      flyer.stop()
      stab.stop()
      shade.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      stab.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Rastro Noturno ───────────────────────────
// Deuses diferentes (18/12): enquanto ele arranca, um rastro de sombra corre no chão e cinco SHURIKENS nascem uma a
// uma e ORBITAM o Noctis, deitadas e girando como serras (sobem e descem em volta dele). Na chegada param no lugar,
// viram de pé para o adversário e disparam TODAS nele, uma a cada 0,12 s (o ritmo do dano em parcelas).

const NV = 5

function noctisDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const shots = new Solids(k, URL.star, NV, "av-nct-dshot", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.6] })
  const trails = [SHADE, NIGHT].map((ramp, i) => k.part(taperStrip(scene, `av-nct-dtrail-${i}`, 0.03, i ? 0.5 : 1.2), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: i ? 0.8 : 0.9 }, null))
  const ring = k.part(taperArc(scene, "av-nct-dring", 1, 5.6, 0.02, 0.22), "ribbon", SILVER, { tex: k.tex("fx_rays", true), scroll: [-3, 0], noise: 0.4, taper: 0.06, gain: 0.7 }, null)
  const gusts = new Gusts(k, "av-nct-dgust", RIM, MIST, 8)
  const glints = new Glints(k, "glints", 90)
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
  let orbT = -1
  let orbA = 0
  let fadeT = -1
  let born = 0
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
  }

  /** onde a shuriken i está na órbita agora (o meio dela) */
  const orbit = (p: Piece, i: number, out: Vector3) => {
    const ang = p.yaw + orbA
    const r = 1.25 + 0.1 * Math.sin(orbT * 3 + i)
    return out.set(at.x + Math.sin(ang) * r, H() * (0.55 + 0.18 * Math.sin(ang * 2 + i * 1.3)), at.z + Math.cos(ang) * r)
  }

  return {
    ready: shots.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        orbT = 0
        orbA = 0
        born = 0
        t = 0
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        for (const p of trails) p.mesh.setEnabled(true)
        ring.mesh.setEnabled(true)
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
        if (foeOn) {
          volley = 0
          volleyN = 0
        } else for (const p of shots.items) if (p.on) p.hold = p.t + 0.2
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
      if (orbT >= 0) {
        orbT += dt
        orbA += dt * 5.2 * (on ? 1 : Math.max(0.25, 1 - fadeT * 1.5))
      }
      // as shurikens nascem uma a uma na órbita (uma a cada 0,12 s)
      while (on && born < NV && orbT >= born * 0.12) {
        const p = shots.take()
        p.yaw = (born / NV) * Math.PI * 2
        p.size = H() * 0.5
        p.hold = -1
        p.roll = 0
        p.spin = -1
        p.node.scaling.setAll(0.001)
        orbit(p, born, tmp)
        glints.one(tmp, 10, born)
        born++
      }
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
        if (u >= 1 && !shots.any()) {
          for (const p of trails) p.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // o anel de luar da órbita, girando com elas
      if (ring.mesh.isEnabled()) {
        const out = on ? 0 : clamp01(fadeT / 0.6)
        ring.mesh.position.set(at.x, H() * 0.55, at.z)
        ring.mesh.rotation.set(0, orbA, 0)
        ring.mesh.scaling.setAll(1.25)
        ring.m.set(t, clamp01(orbT / 0.3), 0.6 * (1 - out), out, 1.05, 0)
        if (out >= 1) ring.mesh.setEnabled(false)
      }
      // a rajada: cada uma solta da órbita a 0,6 s + 0,12·n e chega nele em 0,15 s (o drip: 0,75 + 0,12·n)
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.6 + volleyN * 0.12) {
          const p = shots.items.find((q) => q.on && q.spin < 0)
          volleyN++
          if (!p) continue
          p.spin = 0
          p.base.copyFrom(p.node.position).addInPlaceFromFloats(0, p.size * 0.5, 0)
        }
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      shots.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.12)
        if (p.spin < 0) {
          // na órbita: deitada, girando; depois da chegada fica parada (a órbita desacelera) esperando a vez
          orbit(p, i, tmp)
          p.node.position.set(tmp.x, tmp.y - p.size * 0.5, tmp.z)
          p.node.rotation.set(0, p.yaw + orbA + Math.PI / 2, 0)
          p.inner.rotation.set(Math.PI / 2, 0, p.t * 24)
        } else {
          // disparo: de pé no plano do voo, até o peito dele
          p.spin += dt
          const go = ease(clamp01(p.spin / 0.15))
          const dx = foe.x - p.base.x
          const dy = H() * 0.65 - p.base.y
          const dz = foe.z - p.base.z
          p.node.position.set(p.base.x + dx * go * 0.9, p.base.y + dy * go * 0.9 - p.size * 0.5, p.base.z + dz * go * 0.9)
          p.node.rotation.set(0, Math.atan2(dx, dz), 0)
          p.inner.rotation.set(0, Math.PI / 2, p.t * 28)
          if (go >= 1 && p.hold < 0) {
            p.hold = p.t - 0.12 + 0.05
            tmp.set(foe.x, H() * 0.65, foe.z)
            glints.one(tmp, 18, i)
            haze.fire(tmp, 4)
            gusts.fire(foe.x, foe.z, 2.0)
            ctx.shake(0.1)
          }
        }
        if (!live) shots.hide(p)
        else alive = true
      })
      if (shots.any()) alive = true
      shots.tick(t, 1.0 + 0.4 * Math.sin(t * 11))
      if (!alive) orbT = -1
      return alive
    },
    stop() {
      on = false
      fadeT = volley = orbT = -1
      for (const p of trails) p.mesh.setEnabled(false)
      ring.mesh.setEnabled(false)
      gusts.stop()
      shots.stop()
      k.stop()
    },
    dispose() {
      shots.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Eclipse ───────────────────────────
// Deuses diferentes (18/12): os ESPELHOS das fases PISCAM — cada um aparece num lugar em volta dele com um clarão de
// prata, fica um instante e some, e reaparece em outro (nunca nas costas: tampariam a câmera do escudo). Golpe
// recebido: piscam mais rápido e soltam luar. Selo da lua no chão e o crescente de prata atrás.

const NS = 4
/** lugares possíveis em volta dele (0 = de frente para onde olha) */
const BLINK = [0, 0.55, -0.55, 1.1, -1.1, 1.6, -1.6, 2.1, -2.1, 0.3, -0.3, 0.85, -0.85, 1.35, -1.35]
const CYCLE = 0.62

function noctisShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const mirrors = new Solids(k, URL.mirror, NS, "av-nct-hmirror", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.0, 1.9] })
  const guard = k.part(taperArc(scene, "av-nct-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", SILVER, { tex: k.tex("fx_rays", true), scroll: [-0.8, 0], noise: 0.45, taper: 0.06, gain: 0.75 }, null)
  const floor = sigilFloor(k, "hfloor", 512, NIGHT, "moon")
  const fog = smoke(k, "fog", 20, 1, MIST)
  const glints = new Glints(k, "glints", 70)
  const haze = motes(k, "motes", 60)
  const gusts = new Gusts(k, "av-nct-hgust", RIM, MIST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  const cyc = [-1, -1, -1, -1]
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let bt = 0
  let flash = 0
  let moteT = 0

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.mesh.position.set(at.x - Math.sin(facing) * 0.35, 0.25, at.z - Math.cos(facing) * 0.35)
    guard.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI, 0)
  }

  return {
    ready: mirrors.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        bt = 0
        cyc.fill(-1)
        mirrors.items.forEach((p) => {
          mirrors.use(p)
          p.hold = -1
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
      flash = Math.max(0, flash - dt * 2.5)
      bt += dt * (1 + flash * 1.6)
      moteT -= dt
      let alive = false
      // cada espelho: aparece (0,07 s, clarão), fica, some (0,08 s) e volta em outro lugar no ciclo seguinte
      mirrors.items.forEach((p, i) => {
        if (!p.on) return
        p.t += dt
        const local = bt - i * (CYCLE / NS) - 0.1
        if (local < 0) return
        const c = Math.floor(local / CYCLE)
        const u = local - c * CYCLE
        if (c !== cyc[i]) {
          cyc[i] = c
          if (endT >= 0) {
            mirrors.hide(p)
            return
          }
          const pick = BLINK[(i * 4 + c * 7 + Math.floor(p.seed * 5)) % BLINK.length]
          p.yaw = facing + pick
          p.size = H() * (0.95 + 0.15 * ((i + c) % 2))
          p.roll = 0
          glints.one(tmp.set(at.x + Math.sin(p.yaw) * 1.4, H() * 0.6, at.z + Math.cos(p.yaw) * 1.4), 14, i + c)
          haze.fire(tmp, 2)
        }
        const s = u < 0.07 ? backOut(u / 0.07) : u < 0.5 ? 1 : u < 0.58 ? 1 - ease((u - 0.5) / 0.08) : 0
        p.base.set(at.x + Math.sin(p.yaw) * 1.4, 0, at.z + Math.cos(p.yaw) * 1.4)
        p.node.scaling.setAll(Math.max(0.001, s * p.size))
        p.node.position.set(p.base.x, 0.04, p.base.z)
        p.node.rotation.set(-0.05, p.yaw, Math.sin(t * 9 + p.seed * 5) * 0.006 * (1 + flash * 6))
        p.inner.rotation.set(0, FACE.mirror, 0)
        if (u >= 0.5 && u - dt * (1 + flash * 1.6) < 0.5) glints.one(tmp.set(p.base.x, H() * 0.5, p.base.z), 6, i)
        alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        haze.fire(tmp.set(at.x + Math.sin(a) * 1.5, 0.1, at.z + Math.cos(a) * 1.5), 1)
        if (Math.random() < 0.3) glints.one(tmp.set(at.x + Math.sin(a) * 1.4, 0.3, at.z + Math.cos(a) * 1.4), 1, Math.floor(Math.random() * 2))
      }
      mirrors.tick(t, 0.9 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.6) / 0.6)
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
      gusts.stop()
      k.stop()
    },
    dispose() {
      mirrors.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Corredor da Lua ───────────────────────────
// Deuses diferentes (18/12): ergue a mão (RCast) e o HALO da lua crescente se acende de pé nas COSTAS dele (selo da
// lua grande, vertical, e o crescente do Tripo atrás da cabeça); a tela vira NOITE. A 0,85 s a câmera corta para trás
// do adversário, olhando para o Noctis: a SOMBRA do adversário se ESTICA no chão para trás (na direção da câmera) e,
// na ponta dela, o LOBO-deus se levanta da própria sombra (deitado como ela, ergue-se pela base), se agacha e SALTA
// por cima da sombra no adversário e MORDE (~1,9 s, dentro da tomada; clarão, tremor); fica cravado e afunda de volta na sombra dele.
// Luar explode nele no ritmo das parcelas do dano.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 28, dist: 2.9, high: 1.05, look: 0.85, lead: 0.2, fov: 0.92 },
  { t: 0.68, yaw: 36, dist: 3.3, high: 1.1, look: 0.9, lead: 0.4, fov: 0.95 },
  { t: 0.95, yaw: 142, dist: 6.6, high: 1.9, look: 0.6, lead: 2.8, fov: 1.06 },
  { t: 2.7, yaw: 152, dist: 6.0, high: 1.7, look: 0.6, lead: 2.6, fov: 1.06 },
  { t: 3.3, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** até onde a sombra do adversário se estica para trás dele (m) — o lobo nasce na ponta */
const STRETCH = 2.7
const BOOM = 0.85
const LEAP = 1.55
const BITE = 1.9

function noctisUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-nct-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const wolves = new Solids(k, URL.wolf, 1, "av-nct-wolf", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  const moons = new Solids(k, URL.moon, 1, "av-nct-umoon", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.4, 2.6] })
  const hTex = sigilTex(scene, "av-nct-hsig", tier === "low" ? 512 : 1024, "moon")
  k.texs.push(hTex)
  const halo = k.part(quadMesh(scene, "av-nct-halo", 1, true), "radial", SILVER, { tex: hTex, noise: 0.12, gain: 1.15, ring: 0.05 }, null)
  const stretch = k.part(taperStrip(scene, "av-nct-stretch", 0.9, 1.9), "ribbon", SHADE, { tex: k.tex("fx_rays", true), scroll: [1.2, 0], tile: [2, 1], noise: 0.5, taper: 0.1, gain: 0.85 }, null)
  const edge = k.part(taperStrip(scene, "av-nct-edge", 0.05, 0.3), "ribbon", NIGHT, { tex: k.tex("fx_rays", true), scroll: [2, 0], tile: [2, 1], noise: 0.4, taper: 0.06, gain: 0.8 }, null)
  const shade = new Shadows(k, "av-nct-ushade", 3)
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
  let bitten = false
  let upDone = false
  let leapt = false
  let clk = -1
  let clkRt = 0
  let dimK = 1
  let spark = 0
  let puff = 0
  let burstN = 0

  /** a ponta da sombra (onde o lobo nasce): atrás do adversário, do lado oposto ao Noctis */
  const tipX = () => at.x + Math.sin(facing) * STRETCH
  const tipZ = () => at.z + Math.cos(facing) * STRETCH

  const fire = () => {
    boom = true
    burstN = 0
    stretch.mesh.setEnabled(true)
    edge.mesh.setEnabled(true)
    shade.fire(at.x, at.z, H() * 1.6, facing + Math.PI)
    glints.fire(tmp.set(at.x, 0.5, at.z), 30)
    fog.fire(tmp.set(at.x, 0.3, at.z), 10)
    gusts.fire(at.x, at.z, 6)
    ctx.shake(0.3)
    ctx.hitStop(0.06)
  }

  /** o lobo se levanta da ponta da sombra: deitado como ela (o topo para longe do Noctis), de cara para o Noctis */
  const wolfUp = () => {
    const g = wolves.take()
    g.base.set(tipX(), 0, tipZ())
    g.size = H() * 1.65
    g.hold = -1
    g.yaw = facing + Math.PI
    g.node.scaling.setAll(0.001)
    shade.fire(g.base.x, g.base.z, g.size * 0.9, g.yaw)
    glints.fire(tmp.set(g.base.x, 0.4, g.base.z), 30)
    fog.fire(tmp.set(g.base.x, 0.3, g.base.z), 8)
    ctx.shake(0.2)
  }

  return {
    ready: Promise.all([wolves.ready, moons.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        // o Noctis olha para o adversário: a sombra se estica na linha dele
        facing = Math.atan2(at.x - hero.x, at.z - hero.z) || facing
        rt = 0
        boom = false
        bitten = false
        upDone = false
        leapt = false
        clk = -1
        halo.mesh.setEnabled(true)
        const mo = moons.take()
        mo.size = H() * 0.6
        mo.hold = -1
        mo.yaw = facing + Math.PI
        mo.node.scaling.setAll(0.001)
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt < 0) return
      clk = tr
      clkRt = rt
      if (!boom && tr >= BOOM) fire()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      // fase pelo relógio da regra quando ele chega (o "cast" pode vir atrasado); senão, pelo tempo desde o cast.
      // Os momentos (lobo, salto, mordida) são por flag: um tranco de quadro no disparo não pode pular nenhum.
      rt += dt
      const ph = clk >= 0 ? clk + (rt - clkRt) : rt
      // a tela vira noite (mais escura que nos outros deuses) e volta no fim
      const want = rt < 0.25 ? 1 : rt < 3.4 ? 0.52 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 3.5 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      // o halo: de pé nas costas dele, gira devagar; acende com a mão erguida e fica até a mordida
      if (halo.mesh.isEnabled()) {
        const hu = clamp01(rt / 0.5)
        const hOut = clamp01((rt - 2.9) / 0.5)
        handOf(ctx, hero, facing, hand)
        halo.mesh.position.set(hero.x - Math.sin(facing) * 0.32, H() * 0.82, hero.z - Math.cos(facing) * 0.32)
        halo.mesh.rotation.set(0, facing, -rt * 0.7)
        halo.mesh.scaling.setAll(H() * 1.25 * (0.3 + 0.7 * backOut(hu)))
        halo.m.set(t, hu, 0.95 * (1 - hOut), hOut * 0.8)
        spark -= dt
        if (spark <= 0 && rt < 0.9) {
          spark = 0.04
          hsparks.fire(hand, 3)
        }
        if (hOut >= 1) halo.mesh.setEnabled(false)
      }
      // o crescente do Tripo atrás da cabeça, de pé, balançando de leve
      for (const p of moons.items) {
        if (!p.on) continue
        p.t += dt
        const u = backOut(clamp01((p.t - 0.1) / 0.45))
        const out = clamp01((p.t - 2.9) / 0.5)
        p.node.scaling.setAll(Math.max(0.001, p.size * u * (1 - ease(out))))
        p.node.position.set(hero.x - Math.sin(facing) * 0.4, H() * 1.08 - p.size * 0.5 + Math.sin(t * 1.6) * 0.04, hero.z - Math.cos(facing) * 0.45)
        p.node.rotation.set(0, p.yaw, Math.sin(t * 1.1) * 0.08)
        p.inner.rotation.set(0, FACE.moon, 0)
        if (out >= 1) moons.hide(p)
        else alive = true
      }
      // a sombra do adversário se estica para trás dele (0,4 s) e fica até ele afundar
      if (boom && stretch.mesh.isEnabled()) {
        const u = ph - BOOM
        const len = STRETCH * ease(clamp01(u / 0.25)) + 0.05
        const out = clamp01((u - 2.6) / 0.6)
        stretch.mesh.position.set(at.x, 0.05, at.z)
        stretch.mesh.rotation.set(0, facing, 0)
        stretch.mesh.scaling.set(1.15, 1, len + 0.6)
        stretch.m.set(t, 1, 0.9 * (1 - out), out, 1.05, 0)
        edge.mesh.position.set(at.x, 0.055, at.z)
        edge.mesh.rotation.set(0, facing, 0)
        edge.mesh.scaling.set(1.4, 1, len + 0.6)
        edge.m.set(t, clamp01(u / 0.4), 0.7 * (1 - out), out, clamp01(u / 0.4) * 1.05, 0)
        if (out >= 1) {
          stretch.mesh.setEnabled(false)
          edge.mesh.setEnabled(false)
        }
        if (!upDone && u >= 0.1) {
          upDone = true
          wolfUp()
        }
        puff -= dt
        if (puff <= 0 && u < 1.3) {
          puff = 0.05
          const f = Math.random() * len
          haze.fire(tmp.set(at.x + Math.sin(facing) * f, 0.1, at.z + Math.cos(facing) * f), 1)
        }
      }
      // o lobo: levanta (0,7 s), se agacha (o topo recua) e salta em arco até ele; morde e fica; afunda na sombra
      for (const p of wolves.items) {
        if (!p.on) continue
        p.t += dt
        const k0 = backOut(clamp01(p.t / 0.12))
        if (ph < LEAP) {
          const crouch = pulse(ph, LEAP - 0.18, 0.26, 0.25)
          standUp(p, 0, 0.42, FACE.wolf, -crouch)
          p.node.position.y = -crouch * 0.3
          p.node.scaling.setAll(Math.max(0.001, p.size * k0))
          if (p.t > 0.45) {
            puff -= dt
            if (puff <= 0) {
              puff = 0.06
              glints.one(tmp.set(p.base.x + (Math.random() - 0.5) * p.size * 0.6, p.size * (0.3 + Math.random() * 0.5), p.base.z + (Math.random() - 0.5) * p.size * 0.6), 1, Math.floor(t * 5))
            }
          }
        } else {
          // o salto: da ponta da sombra até colado nele (0,6 m na frente da ponta), arco alto, o focinho mergulha
          const u = clamp01((ph - LEAP) / (BITE - LEAP))
          const ex = at.x + Math.sin(facing) * 0.75
          const ez = at.z + Math.cos(facing) * 0.75
          const x = p.base.x + (ex - p.base.x) * ease(u)
          const z = p.base.z + (ez - p.base.z) * ease(u)
          const y = Math.sin(Math.PI * u) * H() * 1.1 + (u >= 1 ? H() * 0.15 : u * H() * 0.15)
          const sink = clamp01((ph - BITE - 0.6) / 0.5)
          p.node.position.set(x, y - sink * p.size * 0.8, z)
          p.node.rotation.set(-0.25 + u * 0.75 - (u >= 1 ? 0.15 * Math.sin(Math.min(1, (ph - BITE) / 0.2) * Math.PI) : 0), p.yaw, 0)
          p.inner.rotation.set(0, FACE.wolf, 0)
          p.node.scaling.setAll(Math.max(0.001, p.size * (1 - ease(sink))))
          if (!leapt) {
            leapt = true
            gusts.fire(p.base.x, p.base.z, 4)
            fog.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
            glints.fire(tmp.set(p.base.x, 0.8, p.base.z), 24)
          }
          if (!bitten && ph >= BITE) {
            bitten = true
            glints.fire(tmp.set(at.x, H() * 0.9, at.z), 70)
            haze.fire(tmp.set(at.x, H() * 1.0, at.z), 24)
            fog.fire(tmp.set(at.x, 0.4, at.z), 12)
            gusts.fire(at.x, at.z, 7)
            ctx.shake(0.5)
            ctx.hitStop(0.1)
          }
          if (sink >= 1) {
            wolves.hide(p)
            continue
          }
        }
        alive = true
      }
      // luar explode nele no ritmo das parcelas do dano
      if (boom) {
        const u = ph - BOOM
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
      if (shade.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      wolves.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      moons.tick(t, 1.2 + 0.4 * Math.sin(t * 4))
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
      halo.mesh.setEnabled(false)
      stretch.mesh.setEnabled(false)
      edge.mesh.setEnabled(false)
      wolves.stop()
      moons.stop()
      shade.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wolves.dispose()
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
