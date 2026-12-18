// features/meu-mundo/laminas/combat-av/kits/morkhan.ts — Show na luta do deus MORKHAN (jovem e adulto).
//
// Ordem do Alex (17/12): depois das 3 raposas, os deuses, sem pedir aprovação — 1º Morkhan. Identidade
// (signatures.ts morkhan: família shadow, chifres nas costas, golpe em cruz, chamas que sobem, pacto; nomes "Fogo
// Sem Nome", "Corte Violeta", "Sombra Rasgada", "Pacto de Cinzas"; recipes.ts "Costelas da Sombra"): peças
// próprias do Tripo (nº 88–92) com runas VIOLETA acesas — lâmina-foice crescente de obsidiana, mão de sombra
// que brota do chão, costela de osso negro, o senhor-sombra encapuzado de chifres e um olho só, e o medalhão do
// pacto. Fora do vampiro (lua/rosa/vinha), do Brasa (garra/diabrete/placa/crânio/roda), do Rochedo
// (martelo/coluna/asa/runa/cristal), da raposa base (cauda/cabeça/raposinha/lanterna/joia), da Manopla
// (manopla/engrenagem/canhão/cabeça oni/chaminé) e da Bruxa (raiz/cristal/cogumelo/menir/árvore).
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
  blade: `${SHOW_TRIPO}morkhan-lamina-15a047.glb`,
  hand: `${SHOW_TRIPO}morkhan-mao-ee5bb0.glb`,
  rib: `${SHOW_TRIPO}morkhan-costela-132b36.glb`,
  lord: `${SHOW_TRIPO}morkhan-vulto-4e1b31.glb`,
  seal: `${SHOW_TRIPO}morkhan-medalhao-99ec3e.glb`,
}

// morkhan.pal: #0e0320 #5a15c4 #b35cff #ff4df0 #f3e0ff — violeta da sombra; o magenta nos arcos de fora
const RAMP: Ramp = ["#0e0320", "#9a3cff", "#f3e0ff"]
const RIM: Ramp = ["#160430", "#b35cff", "#f3e0ff"]
const MAGENTA: Ramp = ["#20021c", "#ff4df0", "#ffe0fa"]
const DUST: Tone = { grain: "zp_spark", hi: "#d9a8ff", lo: "#140820", smokeHi: "#3a2a4a", smokeLo: "#0a0612" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * NO JOGO (a folha do Blender engana).
 */
// lâmina e medalhão: o plano é Y-Z do arquivo (π/2 os vira de frente); mão: a palma fica em −X (π/2 a vira para
// o alvo, aplicado no eixo do meio para a inclinação continuar na direção do alvo); vulto: o olho fica em +X (−π/2)
const FACE = { blade: Math.PI / 2, hand: Math.PI / 2, rib: 0, lord: -Math.PI / 2, seal: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas violeta (voam e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#f3e0ff", to: "#3a0a7a", size: [0.06, 0.2], life: [0.35, 0.9], speed: [2, 6], gravity: -7, up: true, spin: 3, stretch: true }))
}
/** Fogo sem nome: chama violeta-magenta que SOBE (gravidade para cima). */
function flame(k: Kit, name: string, cap = 140) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ffd0fa", to: "#4a0a9a", size: [0.16, 0.48], life: [0.4, 1.0], speed: [0.6, 2.2], gravity: 3.5, up: true, spin: 2 }))
}
/** Cinzas caindo devagar (o pacto de cinzas). */
function ash(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#b8a8c8", to: "#1a1420", size: [0.04, 0.12], life: [1.0, 2.0], speed: [0.3, 1.2], gravity: -0.8, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = RAMP, id: "pentagram" | "hexagram" | "octagram" = "pentagram") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.15, gain: 1.3, ring: 0.04 }, null)
}
/** Mão de sombra: rompe o chão, se inclina para (tx, tz) e os dedos "agarram" (achata e estica no ritmo). */
function reachHand(p: Piece, tx: number, tz: number, lean: number, grab: number, t: number) {
  const yaw = Math.atan2(tx - p.base.x, tz - p.base.z)
  const s = p.node.scaling.x
  p.node.scaling.set(s * (1 - grab * 0.18), s * (1 + grab * 0.08), s * (1 - grab * 0.18))
  p.node.position.set(p.base.x, -p.size * 0.35 * (1 - ease(clamp01(p.t / 0.2))), p.base.z)
  p.inner.rotation.y = FACE.hand
  p.node.rotation.set(lean, yaw, Math.sin(t * 4 + p.seed * 6) * 0.05)
}

// ─────────────────────────── CORTE: Corte Violeta ───────────────────────────
// Refeito em 18/12 (Alex: cada deus diferente; "o golpe fica rodando, passa 2, 3 vezes"): da mão saem dois arcos
// (violeta e magenta) e o medalhão do pacto voa girando na linha do golpe. No alvo nasce UMA foice gigante que RODA
// em volta dele, de pé e girando no próprio plano, e o atravessa TRÊS vezes (cada passada solta faísca, chama e
// treme); um rastro violeta corre atrás dela. Na 3ª volta ela sobe por cima dele e CRAVA de pé no chão à frente,
// abrindo o octagrama rachado. Fica ~2 s e afunda.

/** raio da roda da foice em volta do alvo (m) e quantas voltas */
const SCY_R = 1.35
const SCY_TURNS = 3
const SCY_SPIN = 1.15

function morkhanSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-mor-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? MAGENTA : RAMP, { tex: k.tex("zp_spark", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-mor-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  // o rastro da foice rodando: um arco aberto que a segue (a ponta grossa fica na foice)
  const wheel = [0, 1].map((i) => k.part(taperArc(scene, `av-mor-wheel-${i}`, SCY_R + 0.15 + i * 0.25, 2.4, 0.03, 0.55 + i * 0.15), "ribbon", i ? MAGENTA : RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.4, 0], noise: 0.4, taper: 0.06, gain: 1.2 }, null))
  const flyer = new Solids(k, URL.seal, 1, "av-mor-sfly", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const scythe = new Solids(k, URL.blade, 1, "av-mor-scythe", { rim: RIM, rimGain: 2.2, grain: "zp_spark", vein: [2.8, 5.0] })
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "octagram")
  const chips = shards(k, "chips", 50, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const fire = sparks(k, "spark", 140)
  const burn = flame(k, "flame", 120)
  const cinder = ash(k, "ash", 40)
  const gusts = new Gusts(k, "av-mor-sgust", RIM, DUST, 4)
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
  let passes = 0
  let slammed = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([flyer.ready, scythe.ready]),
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
        p.spin = 12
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
        passes = 0
        slammed = false
        const p = scythe.take()
        p.base.copyFrom(hit)
        p.size = H() * SCY_SPIN
        p.hold = 2.0
        p.node.scaling.setAll(0.001)
        for (const w of wheel) w.mesh.setEnabled(true)
        fire.fire(tmp.set(hit.x, 0.9, hit.z), 24)
        burn.fire(tmp.set(hit.x, 0.6, hit.z), 14)
        gusts.fire(hit.x, hit.z, 3.6)
        ctx.shake(0.2)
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
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.5, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw + FACE.seal, 0)
        p.inner.rotation.y += dt * p.spin
        puff -= dt
        if (puff <= 0) {
          puff = 0.03
          burn.fire(tmp.copyFrom(head), 2)
        }
        alive = true
      }
      // a foice: roda em volta dele 3 vezes (de pé, girando no próprio plano), sobe e crava na frente
      for (const p of scythe.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.14, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 6))
        const ORBIT = 1.1
        const ou = clamp01(p.t / ORBIT)
        // começa do lado de quem bateu e roda acelerando (sai rápido, freia um pouco no fim)
        const a0 = yaw + Math.PI * 0.5
        const ang = a0 + Math.PI * 2 * SCY_TURNS * (ou * (1.15 - 0.15 * ou))
        const lift = ease(clamp01((p.t - ORBIT) / 0.22))
        const slam = clamp01((p.t - ORBIT - 0.22) / 0.12)
        const r = SCY_R * (1 - lift)
        // a ponta grossa do rastro fica na foice
        wheel.forEach((w, i) => {
          const out = clamp01((p.t - ORBIT + 0.05) / 0.3)
          w.mesh.position.set(hit.x, H() * (0.75 + i * 0.12), hit.z)
          w.mesh.rotation.set(0, ang - 1.2 - i * 0.1, 0)
          w.m.set(t, 1, 0.95 * (1 - out), out, 1.05, 1.4)
          if (out >= 1) w.mesh.setEnabled(false)
        })
        // cada vez que passa pela frente dele (do lado de quem bateu) é um corte
        const pass = Math.floor((ang - a0 + Math.PI * 0.5) / (Math.PI * 2))
        if (pass > passes && passes < SCY_TURNS) {
          passes = pass
          fire.fire(tmp.set(hit.x, H() * 0.8, hit.z), 22)
          burn.fire(tmp.set(hit.x, H() * 0.55, hit.z), 12)
          chips.fire(tmp.set(hit.x, 0.4, hit.z), 6)
          ctx.shake(0.12 + passes * 0.04)
          ctx.hitStop(0.03)
        }
        if (slam <= 0) {
          // de pé, tangente à roda, girando no próprio plano; sobe por cima dele no fim
          p.node.position.set(hit.x + Math.sin(ang) * r, H() * 0.12 + lift * H() * 1.1, hit.z + Math.cos(ang) * r)
          p.node.rotation.set(0, ang + Math.PI / 2 + FACE.blade, 0)
          p.inner.rotation.x += dt * (14 - 10 * lift)
          puff -= dt
          if (puff <= 0) {
            puff = 0.03
            burn.fire(tmp.set(p.node.position.x, p.node.position.y + p.size * 0.5, p.node.position.z), 2)
          }
        } else {
          // crava de pé no chão bem na frente dele, de frente para quem bateu
          const sx = hit.x - Math.sin(yaw) * 0.55
          const sz = hit.z - Math.cos(yaw) * 0.55
          p.node.position.set(sx, (H() * 1.2) * (1 - slam) - p.size * 0.28 * slam, sz)
          p.node.rotation.set(0, yaw + FACE.blade, 0)
          p.inner.rotation.x = 0
          if (!slammed && slam >= 1) {
            slammed = true
            floorT = 0
            floor.mesh.setEnabled(true)
            floor.mesh.position.set(hit.x, 0.05, hit.z)
            fire.fire(tmp.set(sx, 0.6, sz), 34)
            burn.fire(tmp.set(hit.x, 0.5, hit.z), 24)
            chips.fire(tmp.set(sx, 0.3, sz), 20)
            fog.fire(tmp.set(sx, 0.2, sz), 10)
            cinder.fire(tmp.set(hit.x, H() * 1.6, hit.z), 16)
            gusts.fire(hit.x, hit.z, 4.2)
            ctx.shake(0.35)
            ctx.hitStop(0.06)
          }
        }
        if (!live) scythe.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.0) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.6 * ease(clamp01(floorT / 0.3))))
        floor.mesh.rotation.y += dt * 1.2
        floor.m.set(t, clamp01(floorT / 0.25), 0.9 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.6 + 0.4 * Math.sin(t * 8))
      scythe.tick(t, 1.5 + 0.5 * Math.sin(t * 9))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      for (const w of wheel) w.mesh.setEnabled(false)
      flyer.stop()
      scythe.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      scythe.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Sombra Rasgada ───────────────────────────
// Refeito em 18/12 (Alex: cada deus diferente): o Morkhan AFUNDA na própria sombra — o corpo some quase todo numa
// coluna de chama violeta e só a POÇA de sombra (octagrama escuro girando) corre pelo chão, deixando um rasgo violeta
// atrás. Na chegada ele RESSURGE da poça numa coluna de fogo e, uma a uma, no ritmo do dano em parcelas (drip),
// mãos de sombra rompem em volta do adversário e o AGARRAM.

function morkhanDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const grabs = new Solids(k, URL.hand, NV, "av-mor-dgrab", { rim: MAGENTA, rimGain: 1.0, grain: "zp_spark", vein: [3, 5.4] })
  const trail = k.part(taperStrip(scene, "av-mor-dtrail", 0.03, 1.6), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const pool = sigilFloor(k, "dpool", 512, RAMP, "octagram")
  const gusts = new Gusts(k, "av-mor-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 130)
  const burn = flame(k, "flame", 220)
  const fog = smoke(k, "fog", 34, 1.1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const cinder = ash(k, "ash", 40)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const tmp = new Vector3()
  /** o corpo dele: some na sombra (visibilidade) e volta na chegada */
  // o material do corpo vem CONGELADO (freeze): congelado, a visibilidade < 1 não liga a mistura e ele não some.
  // Descongela enquanto afunda e congela de novo quando volta.
  type FrozenMat = { isFrozen?: boolean; freeze(): void; unfreeze(): void }
  let saved: { m: { visibility: number }; v: number }[] = []
  let thawed: FrozenMat[] = []
  let ghost = 1
  let ghostWant = 1
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let puff = 0
  let volley = -1
  let volleyN = 0

  const setGhost = (g: number) => {
    ghost = g
    for (const s of saved) s.m.visibility = s.v * g
  }
  const sink = () => {
    const ms = ctx.body?.() ?? []
    saved = ms.map((m) => ({ m, v: m.visibility }))
    for (const m of ms) {
      const mt = m.material as unknown as FrozenMat | null
      if (mt?.isFrozen && !thawed.includes(mt)) {
        mt.unfreeze()
        thawed.push(mt)
      }
    }
    ghostWant = 0.06
  }
  const rise = () => {
    ghostWant = 1
  }
  const restore = () => {
    setGhost(1)
    saved = []
    ghostWant = 1
    if (thawed.length) {
      const mats = thawed
      thawed = []
      scene.onAfterRenderObservable.addOnce(() => mats.forEach((mt) => mt.freeze()))
    }
  }

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
    pool.mesh.position.set(at.x, 0.06, at.z)
  }

  /** uma mão rompe o chão em volta dele (atrás e dos lados: na frente tampa a câmera) e agarra */
  const grab = (n: number) => {
    const p = grabs.take()
    const ang = yaw + [0, 0.9, -0.9, 1.7, -1.7][n % 5]
    p.base.set(foe.x + Math.sin(ang) * 0.95, 0, foe.z + Math.cos(ang) * 0.95)
    p.size = H() * 1.15
    p.hold = 0.75
    p.t = 0
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
    fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 4)
    burn.fire(tmp.set(foe.x, H() * 0.5, foe.z), 14)
    motes.fire(tmp.set(foe.x, H() * 0.5, foe.z), 10)
    gusts.fire(foe.x, foe.z, 2.4)
    ctx.shake(0.1)
  }

  return {
    ready: grabs.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        trail.mesh.setEnabled(true)
        pool.mesh.setEnabled(true)
        sink()
        // afunda: coluna de chama violeta e fumaça no lugar dele
        burn.fire(tmp.set(a.at.x, H() * 0.5, a.at.z), 30)
        fog.fire(tmp.set(a.at.x, 0.4, a.at.z), 12)
        motes.fire(tmp.set(a.at.x, H() * 0.5, a.at.z), 16)
        gusts.fire(a.at.x, a.at.z, 3.4)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        rise()
        // ressurge da poça numa coluna de fogo
        gusts.fire(at.x, at.z, 5.2)
        fog.fire(tmp.set(at.x, 0.3, at.z), 12)
        burn.fire(tmp.set(at.x, 0.4, at.z), 30)
        burn.fire(tmp.set(at.x, H() * 0.9, at.z), 20)
        motes.fire(tmp.set(at.x, H() * 0.6, at.z), 24)
        cinder.fire(tmp.set(at.x, 1.8, at.z), 14)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        chips.fire(tmp.set(at.x, 0.8, at.z), 18)
        if (m === "impact") ctx.shake(0.25)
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
      if (saved.length) {
        setGhost(ghost + (ghostWant - ghost) * Math.min(1, dt * (ghostWant < 1 ? 18 : 7)))
        if (ghostWant >= 1 && ghost > 0.98) restore()
        else alive = true
      }
      if (on) {
        trail.m.set(t, t, 0.95, 0, 1.05, 0)
        pool.mesh.scaling.setAll(H() * (0.5 + 0.6 * ease(clamp01(t / 0.2))))
        pool.mesh.rotation.y = t * 3
        pool.m.set(t, clamp01(t / 0.15), 0.95, 0)
        if (puff <= 0) {
          puff = 0.03
          // a sombra que corre: chama baixa e fumaça na poça (ele está ali dentro)
          burn.fire(tmp.set(at.x + (Math.random() - 0.5) * 0.6, 0.2, at.z + (Math.random() - 0.5) * 0.6), 2)
          fog.fire(tmp.set(at.x, 0.15, at.z), 1)
          motes.fire(tmp.set(at.x, 0.3, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        const pu = clamp01((fadeT - 0.25) / 0.4)
        trail.m.set(t, 1, 0.95 * (1 - u * 0.5), u, 1.05, 0)
        pool.mesh.scaling.setAll(H() * (1.1 + 0.6 * pu))
        pool.mesh.rotation.y += dt * 2
        pool.m.set(t, 1, 0.95 * (1 - pu), pu)
        if (pu >= 1) pool.mesh.setEnabled(false)
        if (u >= 1 && !grabs.any()) {
          trail.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      if (volley >= 0) {
        volley += dt
        while (volleyN < NV && volley >= 0.41 + volleyN * 0.12) grab(volleyN++)
        if (volleyN >= NV) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of grabs.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.12, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        const close = ease(clamp01((p.t - 0.15) / 0.15))
        reachHand(p, foe.x, foe.z, 0.2 + 0.35 * close, close, t)
        if (!live) grabs.hide(p)
        else alive = true
      }
      grabs.tick(t, 1.3 + 0.5 * Math.sin(t * 11))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      restore()
      pool.mesh.setEnabled(false)
      gusts.stop()
      grabs.stop()
      k.stop()
    },
    dispose() {
      restore()
      grabs.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Pacto de Cinzas ───────────────────────────
// Refeito 18/12: as costelas saem de DENTRO DO PEITO dele (não do chão) e se abrem em roda.
// Seis costelas de osso negro se abrem em roda (na frente e dos lados: a câmera do escudo fica ATRÁS dele) e se
// curvam por cima dele — a caixa torácica da sombra ("Costelas da Sombra"); pentagrama violeta no chão, um arco
// magenta atrás, três medalhões do pacto orbitam girando, cinzas caem em roda. Golpe recebido: tudo acende.

function morkhanShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 6
  const NG = 3
  const ribs = new Solids(k, URL.rib, NS, "av-mor-hrib", { rim: RIM, rimGain: 0.5, grain: "zp_spark", vein: [2.2, 4.0] })
  const seals = new Solids(k, URL.seal, NG, "av-mor-hseal", { rim: MAGENTA, rimGain: 1.2, grain: "zp_spark", vein: [3, 5.2], spiral: true })
  const guard = k.part(taperArc(scene, "av-mor-guard", 2.1, 2.6, 0.04, 0.65), "ribbon", MAGENTA, { tex: k.tex("zp_spark", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null)
  const floor = sigilFloor(k, "hfloor", 512, RAMP, "pentagram")
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 100)
  const burn = flame(k, "flame", 80)
  const cinder = ash(k, "ash", 60)
  const gusts = new Gusts(k, "av-mor-hgust", RIM, DUST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  // na frente e dos lados (atrás tampariam tudo)
  const ANG = [0.45, -0.45, 1.2, -1.2, 1.95, -1.95]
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
    ready: Promise.all([ribs.ready, seals.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        ribs.items.forEach((p, i) => {
          ribs.use(p)
          p.roll = ANG[i]
          p.size = H() * (i < 2 ? 1.1 : 1.25)
          p.hold = -1
          p.t = -i * 0.06
          p.node.scaling.setAll(0.001)
        })
        seals.items.forEach((p, i) => {
          seals.use(p)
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
        cinder.fire(tmp.set(at.x, 2.0, at.z), 14)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flare = 1
        up.fire(a.at, 16)
        burn.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        ribs.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.05))
        seals.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      // costelas: rompem a terra em roda e se CURVAM por cima dele (o topo deita para o centro)
      ribs.items.forEach((p) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.3, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 5))
        const ang = facing + p.roll
        const x = at.x + Math.sin(ang) * 1.45
        const z = at.z + Math.cos(ang) * 1.45
        if (first && p.t > 0) {
          // estala para fora do peito dele
          up.fire(tmp.set(at.x, H() * 0.5, at.z), 6)
          burn.fire(tmp.set(at.x, H() * 0.5, at.z), 3)
        }
        if (p.t > 0.33 && p.t - dt <= 0.33) {
          fog.fire(tmp.set(x, 0.2, z), 4)
          up.fire(tmp.set(x, 0.3, z), 6)
        }
        // saem de DENTRO do peito dele (refeito 18/12): nascem no meio do corpo e se abrem para a roda, curvando
        const go = ease(clamp01(p.t / 0.35))
        const bend = 0.5 * ease(clamp01((p.t - 0.25) / 0.4))
        p.node.position.set(at.x + (x - at.x) * go, H() * 0.45 * (1 - go), at.z + (z - at.z) * go)
        p.node.rotation.set(bend, Math.atan2(at.x - x, at.z - z) + FACE.rib, Math.sin(t * 9 + p.seed * 5) * 0.008 * (1 + flare * 4))
        if (!live) ribs.hide(p)
        else alive = true
      })
      // medalhões em órbita (alturas alternadas), girando no próprio eixo
      seals.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw + upT * (1.4 + flare)
        const r = 1.0
        const y = H() * (0.4 + 0.22 * Math.sin(ang * 2 + i)) + Math.sin(t * 3 + p.seed * 6) * 0.06
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.seal, 0)
        p.inner.rotation.y += dt * (i % 2 ? -4 : 4) * (1 + flare)
        if (!live) seals.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.04
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.6, 0.1, at.z + Math.cos(a) * 1.6), 1)
        if (Math.random() < 0.4) burn.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.15, at.z + Math.cos(a) * 1.4), 1)
        if (Math.random() < 0.3) cinder.fire(tmp.set(at.x + Math.sin(a) * 1.2, H() * 1.7, at.z + Math.cos(a) * 1.2), 1)
      }
      ribs.tick(t, 0.8 + flare * 1.4 + 0.2 * Math.sin(t * 5))
      seals.tick(t, 1.6 + flare + 0.4 * Math.sin(t * 6))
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
      ribs.stop()
      seals.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      ribs.dispose()
      seals.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Fogo Sem Nome ───────────────────────────
// Refeito em 18/12 (Alex: "cada deus diferente; outro sai do PRÓPRIO personagem"): o Morkhan ergue a mão com o
// pentagrama PEQUENO na frente dela (o selo dele é na mão); a SOMBRA dele se espalha no chão em volta dos pés
// (octagrama); o SENHOR-SOMBRA cresce de dentro das costas dele — nasce pequeno no peito, sobe e se avoluma atrás e
// de lado, debruçado por cima do Morkhan — abre o olho e SOPRA um jato de fogo violeta que atravessa a arena até o
// adversário; embaixo do adversário três mãos de sombra rompem e o SEGURAM; o fogo explode nele no ritmo das
// parcelas; quatro medalhões orbitam o Morkhan e o vulto. Câmera baixa de LADO (vê o vulto subir ao lado dele, de baixo
// para cima, e o jato atravessar a tela até o alvo).

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  // de LADO e baixa (o Morkhan solta colado no adversário: de frente o adversário tampava): o vulto sobe do outro lado
  // dele, por cima, e o jato atravessa a tela até o alvo
  { t: 1.0, yaw: 100, dist: 6.2, high: 0.35, look: 1.5, lead: 0.6, fov: 1.12 },
  { t: 1.5, yaw: 95, dist: 6.6, high: 0.4, look: 1.6, lead: 1.0, fov: 1.12 },
  { t: 2.0, yaw: 80, dist: 7.0, high: 1.0, look: 0.8, lead: 2.6, fov: 1.1 },
  { t: 3.0, yaw: 65, dist: 7.4, high: 1.5, look: 0.6, lead: 3.2, fov: 1.08 },
  { t: 3.6, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** onde o vulto fica, em volta do Morkhan: um pouco atrás (m) e AO LADO (m, à esquerda dele) — atrás dele tampava a câmera do jogo */
const LORD_BACK = 0.35
const LORD_SIDE = 1.75
const NH = 3

function morkhanUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mor-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const lords = new Solids(k, URL.lord, 1, "av-mor-lord", { rim: RIM, rimGain: 3.0, grain: "zp_spark", vein: [4, 7] })
  const hands = new Solids(k, URL.hand, NH, "av-mor-uhand", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [2.4, 4.6] })
  const seals = new Solids(k, URL.seal, 4, "av-mor-useal", { rim: MAGENTA, rimGain: 1.3, grain: "zp_spark", vein: [2.6, 4.6], spiral: true })
  const hTex = sigilTex(scene, "av-mor-hsig", tier === "low" ? 256 : 512, "pentagram")
  k.texs.push(hTex)
  const handSigil = k.part(quadMesh(scene, "av-mor-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  // a sombra do Morkhan no chão (embaixo DELE, não do alvo) e uma poça pequena embaixo do alvo, de onde saem as mãos
  const shadow = sigilFloor(k, "ushadow", 1024, RAMP, "octagram")
  const pool = sigilFloor(k, "upool", 512, MAGENTA, "pentagram")
  // o fio de sombra que liga a sombra dele à poça do alvo (corre pelo chão antes do jato)
  const thread = k.part(taperStrip(scene, "av-mor-uthread", 0.2, 0.9), "ribbon", RAMP, { tex: k.tex("zp_spark", true), scroll: [-2.2, 0], noise: 0.45, taper: 0.08, gain: 1.0 }, null)
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const chips = shards(k, "chips", 60, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#f3e0ff", to: "#3a0a7a", size: [0.12, 0.4], life: [0.5, 1.2], speed: [1.5, 5], gravity: -2.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#f3e0ff", to: "#3a0a7a", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const burn = flame(k, "flame", 260)
  const cinder = ash(k, "ash", 80)
  const gusts = new Gusts(k, "av-mor-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const mouth = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let roar = false
  let jet = -1
  let hit = false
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
  /** onde o vulto pousa: atrás do Morkhan e um pouco à esquerda dele */
  const lordSpot = (out: Vector3) => {
    const fx = Math.sin(facing)
    const fz = Math.cos(facing)
    return out.set(hero.x - fx * LORD_BACK - fz * LORD_SIDE, 0, hero.z - fz * LORD_BACK + fx * LORD_SIDE)
  }

  const fire = () => {
    boom = true
    const g = lords.take()
    lordSpot(g.base)
    g.size = H() * 1.75
    g.hold = 2.0
    // olha para o alvo, um pouco virado para dentro (debruçado sobre o Morkhan)
    g.yaw = facing + 0.3
    g.node.scaling.setAll(0.001)
    seals.items.forEach((r, i) => {
      seals.use(r)
      r.yaw = (i / 4) * Math.PI * 2
      r.size = H() * 0.34
      r.hold = 2.3 + i * 0.05
      r.t = -0.25 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    burstN = 0
    shadow.mesh.setEnabled(true)
    shadow.mesh.position.set(hero.x, 0.05, hero.z)
    // a sombra explode PARA FORA dele: chama que sobe do próprio corpo
    glow.fire(tmp.set(hero.x, H() * 0.6, hero.z), 40)
    burn.fire(tmp.set(hero.x, H() * 0.5, hero.z), 36)
    fog.fire(tmp.set(hero.x, 0.3, hero.z), 12)
    cinder.fire(tmp.set(hero.x, H() * 1.4, hero.z), 20)
    gusts.fire(hero.x, hero.z, 5)
    ctx.shake(0.35)
    ctx.hitStop(0.06)
  }

  /** o jato chega no adversário: as mãos rompem embaixo dele e o seguram */
  const land = () => {
    hit = true
    pool.mesh.setEnabled(true)
    pool.mesh.position.set(at.x, 0.06, at.z)
    hands.items.forEach((c, i) => {
      hands.use(c)
      const ang = facing + Math.PI * 0.35 + (i / NH) * Math.PI * 2
      c.base.set(at.x + Math.sin(ang) * 0.6, 0, at.z + Math.cos(ang) * 0.6)
      c.size = H() * (1.0 + (i % 2) * 0.2)
      c.hold = 1.6 + i * 0.05
      c.t = -i * 0.07
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    glow.fire(tmp.set(at.x, 0.9, at.z), 60)
    burn.fire(tmp.set(at.x, 0.6, at.z), 50)
    chips.fire(tmp.set(at.x, 0.4, at.z), 30)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.5)
    ctx.hitStop(0.08)
  }

  return {
    ready: Promise.all([lords.ready, hands.ready, seals.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        hero.y = 0
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        roar = false
        hit = false
        jet = -1
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        shadow.mesh.setEnabled(false)
        pool.mesh.setEnabled(false)
        thread.mesh.setEnabled(false)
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
      const want = rt < 3.4 ? 0.7 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 6 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      if (handSigil.mesh.isEnabled()) {
        const hu = clamp01(rt / 0.45)
        const hOut = clamp01((rt - 0.95) / 0.3)
        handSigil.mesh.position.copyFrom(handNow())
        handSigil.mesh.rotation.set(0, facing + 0.55, rt * 4.5)
        // pequeno, do tamanho da cabeça (um pouco maior), na frente da mão
        handSigil.mesh.scaling.setAll(H() * 0.38 * (0.35 + 0.65 * backOut(hu)) * (1 + hOut * 0.3))
        handSigil.m.set(t, hu, 1 - hOut, hOut * 0.8)
        spark -= dt
        if (spark <= 0 && hOut < 1) {
          spark = 0.04
          hsparks.fire(hand, 3)
        }
        if (hOut >= 1) handSigil.mesh.setEnabled(false)
      }
      // a sombra dele: se espalha dos pés para fora e gira devagar
      if (shadow.mesh.isEnabled()) {
        const u = rt - 0.85
        const out = clamp01((u - 2.4) / 0.7)
        shadow.mesh.position.set(hero.x, 0.05, hero.z)
        shadow.mesh.scaling.setAll(H() * (0.6 + 1.6 * ease(clamp01(u / 0.5))))
        shadow.mesh.rotation.y = -rt * 0.5
        shadow.m.set(t, clamp01(u / 0.3), 0.85 * (1 - out), out)
        if (out >= 1) shadow.mesh.setEnabled(false)
      }
      // o senhor-sombra: nasce no peito do Morkhan e cresce para trás/de lado, debruçado sobre ele
      for (const p of lords.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.8, (q) => {
          glow.fire(tmp.set(q.base.x, q.size * 0.5, q.base.z), 30)
          cinder.fire(tmp.set(q.base.x, q.size * 0.7, q.base.z), 16)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const u = ease(clamp01(p.t / 0.8))
        // sai de DENTRO dele: começa no peito (posição do Morkhan, meio corpo) e vai para o lugar atrás
        p.node.position.set(hero.x + (p.base.x - hero.x) * u, H() * 0.45 * (1 - u), hero.z + (p.base.z - hero.z) * u)
        // debruça por cima do Morkhan; na hora do sopro mergulha a cabeça para a frente
        const blow = Math.sin(Math.PI * clamp01((p.t - 0.45) / 0.9))
        const sway = Math.sin(p.t * 1.7 + p.seed * 5) * 0.05
        p.node.rotation.set(0.18 * u + 0.16 * blow, p.yaw + FACE.lord + sway, sway * 0.4)
        // boca/olho: na frente e no alto do vulto
        mouth.set(p.node.position.x + Math.sin(p.yaw) * p.size * 0.32, p.size * 0.78, p.node.position.z + Math.cos(p.yaw) * p.size * 0.32)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.2) {
          puff = 0.05
          burn.fire(tmp.set(p.node.position.x + (Math.random() - 0.5) * p.size * 0.5, p.size * (0.3 + Math.random() * 0.4), p.node.position.z), 1)
          // um fio de sombra liga o corpo do Morkhan ao vulto (ele saiu dali)
          if (u < 1) glow.fire(tmp.set(hero.x, H() * (0.4 + Math.random() * 0.4), hero.z), 2)
        }
        if (!roar && p.t > 0.45) {
          roar = true
          jet = 0
          glow.fire(mouth, 50)
          burn.fire(mouth, 30)
          gusts.fire(p.node.position.x, p.node.position.z, 5)
          ctx.shake(0.3)
          thread.mesh.setEnabled(true)
        }
        if (!live) lords.hide(p)
        else alive = true
      }
      // o jato de fogo: a cabeça do fogo atravessa da boca do vulto até o alvo em 0,35 s, deixando chama pelo caminho
      if (jet >= 0) {
        jet += dt
        const u = clamp01(jet / 0.35)
        const hx = mouth.x + (at.x - mouth.x) * u
        const hz = mouth.z + (at.z - mouth.z) * u
        const hy = mouth.y + (H() * 0.6 - mouth.y) * u
        if (jet < 0.9) {
          burn.fire(tmp.set(hx, hy, hz), tier === "low" ? 4 : 8)
          glow.fire(tmp, 3)
          // o rastro: chama ao longo de todo o trecho já percorrido
          const back = Math.random() * u
          burn.fire(tmp.set(mouth.x + (at.x - mouth.x) * back, mouth.y + (H() * 0.6 - mouth.y) * back, mouth.z + (at.z - mouth.z) * back), 2)
        }
        if (u >= 1 && !hit) land()
        if (jet > 1.2) jet = -1
        else alive = true
      }
      // o fio de sombra no chão: da sombra dele até a poça do alvo
      if (thread.mesh.isEnabled()) {
        const dx = at.x - hero.x
        const dz = at.z - hero.z
        const len = Math.max(0.5, Math.hypot(dx, dz))
        const u = rt - 1.3
        const out = clamp01((u - 1.6) / 0.6)
        thread.mesh.position.set(hero.x, 0.07, hero.z)
        thread.mesh.rotation.set(0, Math.atan2(dx, dz), 0)
        thread.mesh.scaling.set(1, 1, len * ease(clamp01(u / 0.35)))
        thread.m.set(t, clamp01(u / 0.35), 0.8 * (1 - out), out)
        if (out >= 1) thread.mesh.setEnabled(false)
      }
      if (pool.mesh.isEnabled()) {
        const u = rt - 1.65
        const out = clamp01((u - 1.4) / 0.6)
        pool.mesh.scaling.setAll(H() * (0.5 + 0.9 * ease(clamp01(u / 0.3))))
        pool.mesh.rotation.y = rt * 0.9
        pool.m.set(t, clamp01(u / 0.25), 0.8 * (1 - out), out)
        if (out >= 1) pool.mesh.setEnabled(false)
      }
      // mãos: rompem embaixo do alvo e o seguram (fecham por cima dele no ritmo)
      hands.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.18, (q) => fog.fire(tmp.set(q.base.x, 0.4, q.base.z), 5))
        if (p.t > 0 && p.t - dt <= 0) {
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          burn.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
        }
        const close = ease(clamp01((p.t - 0.15) / 0.3))
        reachHand(p, at.x, at.z, 0.3 + 0.5 * close, close * (0.7 + 0.3 * Math.sin(t * 8 + p.seed * 4)), t)
        if (!live) hands.hide(p)
        else alive = true
      })
      // o fogo sem nome explode nele no ritmo das parcelas do dano (depois que o jato chega)
      if (hit) {
        const u = rt - 1.65
        while (burstN < 10 && u >= 0.1 + burstN * 0.16) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.3 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          burn.fire(tmp, 16)
          glow.fire(tmp, 8)
          chips.fire(tmp, 4)
          ctx.shake(0.06)
          burstN++
        }
      }
      // medalhões: orbitam o Morkhan e o vulto (o pacto é com ele), em alturas diferentes
      seals.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        lordSpot(tmp)
        const cx = (hero.x + tmp.x) / 2
        const cz = (hero.z + tmp.z) / 2
        const ang = p.yaw + (rt - 0.85) * 1.6 * p.roll
        const r = H() * 1.1
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.7 + (i % 2) * 0.7) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.node.rotation.set(0, ang + FACE.seal, 0)
        p.inner.rotation.y += dt * 5 * p.roll
        if (!live) seals.hide(p)
        else alive = true
      })
      if (gusts.step(t, dt)) alive = true
      lords.tick(t, 2.4 + 0.6 * Math.sin(t * 5))
      hands.tick(t, 1.0 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      seals.tick(t, 1.5 + 0.5 * Math.sin(t * 7))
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
      jet = -1
      shadow.mesh.setEnabled(false)
      pool.mesh.setEnabled(false)
      thread.mesh.setEnabled(false)
      handSigil.mesh.setEnabled(false)
      lords.stop()
      hands.stop()
      seals.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      lords.dispose()
      hands.dispose()
      seals.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Morkhan: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function morkhanKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: morkhanSlash }
  if (s.dash) s.dash = { ...s.dash, fx: morkhanDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: morkhanShield }
  if (s.ult) s.ult = { ...s.ult, fx: morkhanUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "zp_spark"])] }
}

/** O deus Morkhan (registry.ts tira o "_jovem"): jovem e adulto. */
export const MORKHAN_SHOW_BODIES = ["morkhan"]
