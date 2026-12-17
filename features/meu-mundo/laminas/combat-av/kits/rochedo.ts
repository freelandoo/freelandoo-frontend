// features/meu-mundo/laminas/combat-av/kits/rochedo.ts — Show na luta da linha ROCHEDO (vampiro/vampira rochedo, jovem e adulto).
//
// Ordem do Alex (17/12): depois do Brasa aprovado, "Começa o Rochedo" — o mesmo esqueminha, diferente dos outros.
// Identidade (signatures.ts line_rochedo): demônio de rachaduras roxas brilhando, sobretudo de prata e martelo —
// pedra com a rachadura correndo, martelada, colunas do chão. Peças próprias (Tripo nº 65–69): cabeça de martelo
// de basalto com faixas de prata, feixe de colunas hexagonais de basalto, asa de demônio de penas de ardósia,
// aglomerado de cristais de ametista saindo do basalto, pedra-runa octaédrica flutuante — todas com a rachadura roxa acesa.
// Fora do Golem (bloco e lasca, veio verde), do vampiro (lua/rosa/vinha) e do Brasa (garra/diabrete/placa/crânio/roda).
// Motor comum (sólido + casca de runas + eixo que gira + espirais, arcos fino→grosso, peças saindo do chão,
// pressão de ar com fumaça em roda) em show-motor.ts.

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
  hammer: `${SHOW_TRIPO}rochedo-martelo-45d207.glb`,
  column: `${SHOW_TRIPO}rochedo-coluna-2fcb6a.glb`,
  wing: `${SHOW_TRIPO}rochedo-asa-82ee34.glb`,
  geode: `${SHOW_TRIPO}rochedo-cristal-261c4b.glb`,
  rune: `${SHOW_TRIPO}rochedo-runa-a0cbc6.glb`,
}

// line_rochedo.pal: #0b0614 #3a2366 #9b5cff #e0c8ff #ffffff — roxo da rachadura; a prata do sobretudo nos arcos
const RAMP: Ramp = ["#0b0614", "#5a2ea8", "#b88cff"]
const RIM: Ramp = ["#120826", "#8a4dff", "#dcc4ff"]
const SILVER: Ramp = ["#12121c", "#6e6a9a", "#c8c2e6"]
const DUST: Tone = { grain: "fx_flame", hi: "#c9a8ff", lo: "#1e1430", smokeHi: "#2a2436", smokeLo: "#0c0a12" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). Conferido
 * na folha do Blender das peças do Rochedo.
 */
// a asa é uma placa fina no plano YZ do glTF (caixa 0,19 × 1 × 0,88): a envergadura corre em Z
const FACE = { hammer: 0, wing: Math.PI / 2, geode: 0 }
const ARC_PITCH = -1.1
/** a asa do arquivo sai em diagonal: gira no próprio plano para a ponta subir */
const WING_UP = 0.6
/** altura (× altura do corpo) de onde o martelo do Corte cai: dentro da tela, por cima do alvo */
const HAMMER_Y = 1.55

/** O Rochedo adulto é um gigante: as peças crescem com ele, mas sem tampar a tela. */
const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Faíscas roxas da rachadura (sobem e caem). */
function sparks(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("fx_flame"), cap, from: "#d2b4ff", to: "#2a1450", size: [0.08, 0.26], life: [0.5, 1.1], speed: [0.8, 2.8], gravity: 2.4, up: true, spin: 2, stretch: true }))
}
/** Chão rachado (rachaduras roxas que correm do centro para fora). */
function cracksFloor(k: Kit, name: string, size: number) {
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, size), "radial", RAMP, { tex: k.tex("gl_cracks"), noise: 0.35, gain: 1.25, ring: 0.05 }, null)
}

// ─────────────────────────── CORTE: Martelo Rachado ───────────────────────────
// O golpe da arma solta dois arcos (prata e roxo) de cima para baixo e uma pedra-runa voa girando na linha do
// golpe. No alvo, a CABEÇA DE MARTELO gigante cai do alto e martela o chão: rachadura roxa corre em estrela, quatro
// feixes de colunas de basalto brotam em volta inclinados para fora, pressão de ar. O martelo fica ~1,2 s
// cravado, tomba um pouco e afunda.

function rochedoSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-roch-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-roch-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? SILVER : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-roch-trail", 0.02, 0.8), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const runes = new Solids(k, URL.rune, 2, "av-roch-srune", { rim: RIM, grain: "fx_flame", vein: [2, 3.8], spiral: true })
  const hammers = new Solids(k, URL.hammer, 1, "av-roch-hammer", { rim: RIM, rimGain: 1.6, grain: "fx_flame", vein: [2.2, 4.2] })
  const cols = new Solids(k, URL.column, 4, "av-roch-scol", { rim: RIM, grain: "fx_flame", vein: [1.8, 3.6] })
  const floor = cracksFloor(k, "sfloor", 1)
  const chips = shards(k, "chips", 50, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const fire = sparks(k, "spark", 70)
  const gusts = new Gusts(k, "av-roch-sgust", RIM, DUST, 4)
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
  let flying = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([runes.ready, hammers.ready, cols.ready]),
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
        const p = runes.take()
        p.hold = -1
        p.size = H() * 0.42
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
          runes.hide(fly)
          fly = null
        }
        // o martelo nasce no alto, sobre o alvo, e cai (step faz a queda)
        const h = hammers.take()
        // 1 m ATRÁS do alvo: no meio do corpo dele o martelo sumia (o Rochedo na frente tampava o resto)
        h.base.set(hit.x + Math.sin(yaw) * 1.0, 0, hit.z + Math.cos(yaw) * 1.0)
        h.yaw = yaw
        h.size = H() * 1.2
        h.hold = 1.7
        h.spin = 0
        h.node.position.set(h.base.x, HAMMER_Y * H(), h.base.z)
        h.node.scaling.setAll(0.001)
        fire.fire(tmp.set(h.base.x, HAMMER_Y * H(), h.base.z), 16)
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
      for (const p of runes.items) {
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
      for (const p of hammers.items) {
        if (!p.on) continue
        p.t += dt
        // 0–0,3 s aparece no alto (dentro da tela) girando e acende; 0,3–0,48 s cai acelerando; bate: chão racha,
        // colunas brotam, poeira; fica cravado e afunda
        const appear = backOut(clamp01(p.t / 0.22))
        const fall = clamp01((p.t - 0.3) / 0.18)
        const y0 = H() * HAMMER_Y
        if (p.spin === 0 && fall >= 1) {
          p.spin = 1
          floorT = 0
          floor.mesh.setEnabled(true)
          floor.mesh.position.set(p.base.x, 0.05, p.base.z)
          floor.mesh.rotation.y = Math.random() * 6.28
          for (let i = 0; i < 4; i++) {
            const c = cols.take()
            const ang = yaw + (i - 1.5) * 0.75
            c.base.set(p.base.x + Math.sin(ang) * 1.9, 0, p.base.z + Math.cos(ang) * 1.9)
            c.yaw = ang
            c.size = H() * (0.75 + (i % 2) * 0.2)
            c.hold = 1.2 + i * 0.05
            c.t = -0.03 * i
            c.node.position.copyFrom(c.base)
            c.node.scaling.setAll(0.001)
          }
          chips.fire(tmp.set(p.base.x, 0.4, p.base.z), 46)
          fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 10)
          fire.fire(tmp.set(p.base.x, 0.3, p.base.z), 30)
          gusts.fire(p.base.x, p.base.z, 4.6)
          gusts.fire(p.base.x, p.base.z, 2.6)
          ctx.shake(0.38)
          ctx.hitStop(0.05)
        }
        const out = p.hold >= 0 && p.t > 0.48 + p.hold ? clamp01((p.t - 0.48 - p.hold) / 0.55) : 0
        const sink = ease(out) * p.size * 0.9
        const tip = ease(clamp01((p.t - 0.8) / 0.6)) * 0.18
        // no alto ele gira meia volta (o golpe armando); na queda trava de frente
        const twist = (1 - ease(clamp01(p.t / 0.3))) * Math.PI
        p.node.position.set(p.base.x, y0 * (1 - fall * fall) - sink, p.base.z)
        p.node.rotation.set(0, p.yaw + FACE.hammer + twist, tip)
        const s = p.size * appear * (1 - ease(out) * 0.6)
        p.node.scaling.set(s, s, s)
        if (out >= 1) hammers.hide(p)
        else alive = true
      }
      for (const p of cols.items) {
        if (!p.on) continue
        const on = grow(p, dt, 0.16, (q) => chips.fire(tmp.set(q.base.x, 0.3, q.base.z), 8))
        p.node.position.copyFrom(p.base)
        // brota inclinado para FORA do martelo (o chão levantou)
        p.node.rotation.set(0.28, p.yaw, 0)
        if (!on) cols.hide(p)
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.4) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.2 + 2.0 * ease(clamp01(floorT / 0.35))))
        floor.m.set(t, clamp01(floorT / 0.3), 0.95 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      runes.tick(t, 1.3 + 0.4 * Math.sin(t * 8))
      hammers.tick(t, 1.4 + 0.5 * Math.sin(t * 6))
      cols.tick(t, 1.1 + 0.35 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = -1
      floor.mesh.setEnabled(false)
      runes.stop()
      hammers.stop()
      cols.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      runes.dispose()
      hammers.dispose()
      cols.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Asa de Rocha ───────────────────────────
// Duas asas de ardósia se abrem nas costas dele enquanto avança; pelo caminho, feixes de colunas de basalto
// brotam do chão (lados alternados) com a rachadura roxa correndo no rastro. Na chegada, as colunas sobem
// UMA A UMA debaixo do adversário (o dano sai em parcelas junto: drip), cada uma com poeira e estalo; tudo
// fica ~1,3 s e afunda.

function rochedoDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-roch-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const cols = new Solids(k, URL.column, 10, "av-roch-dcol", { rim: RIM, rimGain: 1.0, grain: "fx_flame", vein: [2.4, 4.6] })
  const wings = new Solids(k, URL.wing, 2, "av-roch-dwing", { rim: SILVER, rimGain: 0.8, grain: "fx_flame", vein: [1.8, 3.4] })
  const foe = new Vector3()
  let foeOn = false
  const trail = k.part(taperStrip(scene, "av-roch-dtrail", 0.03, 1.4), "ribbon", RAMP, { tex: k.tex("gl_cracks", true), scroll: [-2, 0], tile: [3, 1], noise: 0.45, taper: 0.06, gain: 1.2 }, null)
  const wake = k.part(taperStrip(scene, "av-roch-wake", 0.02, 1.0), "ribbon", SILVER, { tex: k.tex("fx_flame", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.7 }, null)
  const gusts = new Gusts(k, "av-roch-dgust", RIM, DUST, 8)
  const motes = sparks(k, "motes", 110)
  const fog = smoke(k, "fog", 30, 1, DUST)
  const chips = shards(k, "chips", 40, DUST)
  const start = new Vector3()
  const at = new Vector3()
  const tmp = new Vector3()
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let dropped = 0
  let side = 1
  let puff = 0
  /** colunas debaixo do adversário: quantas já subiram e o relógio delas (mesmo ritmo do drip) */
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
    while (dropped < 5 && len > 0.3 + dropped * 1.0) {
      const d = 0.3 + dropped * 1.0
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      const p = cols.take()
      p.base.set(start.x + fx * d + fz * side * 1.1, 0, start.z + fz * d - fx * side * 1.1)
      p.yaw = yaw + side * 0.6
      p.roll = side
      p.size = H() * (0.6 + dropped * 0.05)
      p.hold = 1.0 + dropped * 0.06
      p.node.position.copyFrom(p.base)
      p.node.scaling.setAll(0.001)
      side = -side
      dropped++
      fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
      gusts.fire(p.base.x, p.base.z, 2.2)
    }
  }

  const upUnder = (i: number) => {
    const p = cols.take()
    const ang = yaw + i * 2.4
    const r = i === 0 ? 0.15 : 0.7
    p.base.set(foe.x + Math.sin(ang) * r, 0, foe.z + Math.cos(ang) * r)
    p.yaw = ang
    p.roll = 0
    p.size = H() * (0.7 + (i % 2) * 0.18)
    p.hold = 0.9 - i * 0.06
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    chips.fire(tmp.set(p.base.x, 0.5, p.base.z), 14)
    motes.fire(tmp.set(p.base.x, 0.6, p.base.z), 10)
    gusts.fire(p.base.x, p.base.z, 2.6)
    ctx.shake(0.1)
  }

  return {
    ready: Promise.all([cols.ready, wings.ready]),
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
        wings.items.forEach((w, i) => {
          wings.use(w)
          w.roll = i ? 1 : -1
          w.size = H() * 0.95
          w.hold = -1
          w.node.scaling.setAll(0.001)
        })
        gusts.fire(a.at.x, a.at.z, 3.4)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.4)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        for (const w of wings.items) if (w.on) w.hold = w.t + 0.15
        // as colunas sobem debaixo dele no ritmo do dano em parcelas (espera 0,75 s, a cada 0,12 s)
        if (foeOn) {
          volley = 0
          volleyN = 0
        }
        chips.fire(tmp.set(at.x, 0.8, at.z), 20)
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
        trail.m.set(t, t, 0.95, 0, 1.05, 0)
        wake.m.set(t, t, 0.5, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          fog.fire(tmp.set(at.x, 0.25, at.z), 2)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.95 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.5 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !cols.any() && !wings.any()) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      if (volley >= 0) {
        volley += dt
        while (volleyN < 5 && volley >= 0.75 + volleyN * 0.12) upUnder(volleyN++)
        if (volleyN >= 5) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of cols.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.14, (q) => chips.fire(tmp.set(q.base.x, 0.3, q.base.z), 6))
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0.12 + 0.1 * Math.abs(p.roll), p.yaw, p.roll * 0.15)
        if (!live) cols.hide(p)
        else alive = true
      }
      // asas nas costas: abrem (0,25 s), batem devagar e fecham/somem na chegada
      for (const p of wings.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.25)
        // envergadura (Z da peça) para o lado e um pouco para trás; batem devagar
        const side = p.roll
        const a2 = yaw + side * (Math.PI / 2 + 0.35 + Math.sin(t * 7) * 0.12)
        const bx = at.x - Math.sin(yaw) * 0.3 + Math.sin(a2) * p.size * 0.42
        const bz = at.z - Math.cos(yaw) * 0.3 + Math.cos(a2) * p.size * 0.42
        p.node.position.set(bx, H() * 0.3, bz)
        p.node.rotation.set(0, a2, side * 0.2)
        if (on && Math.random() < 0.3) motes.fire(tmp.set(p.node.position.x, p.node.position.y + p.size * 0.6, p.node.position.z), 1)
        if (!live) wings.hide(p)
        else alive = true
      }
      cols.tick(t, 1.3 + 0.4 * Math.sin(t * 7))
      wings.tick(t, 1.1 + 0.3 * Math.sin(t * 5))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      gusts.stop()
      cols.stop()
      wings.stop()
      k.stop()
    },
    dispose() {
      cols.dispose()
      wings.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Sobretudo de Prata ───────────────────────────
// Quatro asas de ardósia com borda de prata SOBEM do chão em volta dele e se fecham como um casulo (o
// sobretudo), girando devagar; três pedras-runa orbitam na altura do peito com espirais; arcos de proteção
// prata/roxo finos→grossos; chão rachado aceso. Golpe recebido: a asa do lado acende e solta lascas.

function rochedoShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-roch-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NW = 4
  const wings = new Solids(k, URL.wing, NW, "av-roch-hwing", { rim: SILVER, rimGain: 0.7, grain: "fx_flame", vein: [1.8, 3.4] })
  const runes = new Solids(k, URL.rune, 3, "av-roch-hrune", { rim: RIM, rimGain: 1.4, grain: "fx_flame", vein: [2, 3.8], spiral: true })
  const guard = [0, 1].map((i) => k.part(taperArc(scene, `av-roch-guard-${i}`, 1.95 + i * 0.25, 2.4, 0.04, 0.6), "ribbon", i ? SILVER : RAMP, { tex: k.tex("fx_flame", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const floor = k.part(quadMesh(scene, "av-roch-hfloor", 5.2), "radial", RAMP, { tex: k.tex("gl_cracks"), noise: 0.35, gain: 1.0, ring: 0.06 }, null)
  const chips = shards(k, "chips", 40, DUST)
  const fog = smoke(k, "fog", 24, 1, DUST)
  const up = sparks(k, "up", 80)
  const gusts = new Gusts(k, "av-roch-hgust", RIM, DUST, 2)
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
    ready: Promise.all([wings.ready, runes.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        wings.items.forEach((p, i) => {
          wings.use(p)
          p.yaw = facing + (i / NW) * Math.PI * 2 + Math.PI / NW
          p.size = H() * 1.2
          p.hold = -1
          p.t = -i * 0.07
          p.node.scaling.setAll(0.001)
        })
        runes.items.forEach((p, i) => {
          runes.use(p)
          p.yaw = (i / 3) * Math.PI * 2
          p.size = H() * 0.26
          p.hold = -1
          p.t = -0.3 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        for (const p of guard) p.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        chips.fire(tmp.set(at.x, 0.3, at.z), 24)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.14)
      } else if (m === "hit") {
        flare = 1
        chips.fire(a.at, 16)
        up.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        wings.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.06))
        runes.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      wings.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.3, (q) => chips.fire(tmp.set(q.node.position.x, 0.6, q.node.position.z), 8))
        // de pé em volta, fechando para dentro (o casulo), girando devagar
        const ang = p.yaw + upT * 0.35
        const lean = ease(clamp01((p.t - 0.15) / 0.45)) * 0.3
        p.node.position.set(at.x + Math.sin(ang) * 1.6, Math.sin(t * 2 + i) * 0.04, at.z + Math.cos(ang) * 1.6)
        // x gira no plano da asa (a ponta, que no arquivo sai em diagonal, fica para cima); z inclina para dentro
        p.node.rotation.set(WING_UP, ang + FACE.wing, lean)
        if (!live) wings.hide(p)
        else alive = true
      })
      runes.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const ang = p.yaw - upT * 1.6
        p.node.position.set(at.x + Math.sin(ang) * 1.05, H() * 0.5 + Math.sin(t * 3 + p.seed * 6) * 0.12, at.z + Math.cos(ang) * 1.05)
        p.inner.rotation.y += dt * 4
        if (!live) runes.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.035
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.1, at.z + Math.cos(a) * 1.4), 2)
      }
      wings.tick(t, 1.1 + flare * 1.4 + 0.2 * Math.sin(t * 5))
      runes.tick(t, 1.3 + 0.3 * Math.sin(t * 6))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.9) / 0.6)
      guard.forEach((p, i) => {
        const u = upT - 0.12 - i * 0.08
        p.m.set(t, clamp01(u), u < 0 ? 0 : 0.85 * (1 - out), out, clamp01(u / 0.35) * 1.05, 1.6)
        p.mesh.rotation.y += dt * (i ? -0.25 : 0.2)
        if (out >= 1) p.mesh.setEnabled(false)
      })
      floor.m.set(t, clamp01(upT / 0.5), 0.8 * (1 - out), out)
      floor.mesh.rotation.y += dt * 0.3
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      wings.stop()
      runes.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wings.dispose()
      runes.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Racha-Mundo ───────────────────────────
// Padrão aprovado pelo Alex (Brasa, 17/12): ergue a mão (RCast) com um pentagrama PEQUENO colado nela, girando,
// câmera perto sobre o ombro até 0,7 s; a câmera vira para o oponente: pentagrama embaixo dos pés DELE, chão
// racha, seis feixes de colunas brotam em volta inclinados para dentro, o CRISTAL de ametista gigante sobe do chão no meio e
// gira, cinco pedras-runa orbitam em volta dele; tela um pouco escura, vento e fumaça; o dano sobe em parcelas.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

function rochedoUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-roch-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const geode = new Solids(k, URL.geode, 1, "av-roch-geode", { rim: RIM, rimGain: 2.0, grain: "fx_flame", vein: [3.4, 6] })
  const cols = new Solids(k, URL.column, 6, "av-roch-ucol", { rim: RIM, rimGain: 0.9, grain: "fx_flame", vein: [1.8, 3.6] })
  const runes = new Solids(k, URL.rune, 5, "av-roch-urune", { rim: RIM, rimGain: 1.5, grain: "fx_flame", vein: [2.2, 4], spiral: true })
  const hTex = sigilTex(scene, "av-roch-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-roch-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-roch-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-roch-fsigil", 1), "radial", RIM, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const floor = cracksFloor(k, "ufloor", 1)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-roch-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? SILVER : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const chips = shards(k, "chips", 70, DUST)
  const fog = smoke(k, "fog", 34, 1.3, DUST)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("fx_flame"), cap: 140, from: "#d8bcff", to: "#2a1050", size: [0.15, 0.45], life: [0.6, 1.3], speed: [1.5, 4.5], gravity: 1.5, up: true, spin: 2, stretch: true }))
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("fx_flame"), cap: 40, from: "#dcc4ff", to: "#2a1450", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const gusts = new Gusts(k, "av-roch-ugust", RIM, DUST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
  let crack2 = false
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
    const g = geode.take()
    // atrás do alvo (dentro dele o Brutamontes tampava) e grande
    g.base.set(at.x + Math.sin(facing) * 1.5, 0, at.z + Math.cos(facing) * 1.5)
    g.size = H() * 1.9
    g.hold = 2.1
    g.yaw = facing + Math.PI
    g.node.position.copyFrom(g.base)
    g.node.scaling.setAll(0.001)
    cols.items.forEach((c, i) => {
      cols.use(c)
      c.base.copyFrom(ringPos(i, 6, 2.9, 0.52))
      c.yaw = Math.atan2(at.x - c.base.x, at.z - c.base.z)
      c.size = H() * (0.55 + (i % 2) * 0.15)
      c.hold = 1.9 + i * 0.05
      c.t = -0.05 - i * 0.04
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    runes.items.forEach((r, i) => {
      runes.use(r)
      r.yaw = (i / 5) * Math.PI * 2
      r.size = H() * 0.34
      r.hold = 2.3 + i * 0.05
      r.t = -0.2 - i * 0.06
      r.roll = i % 2 ? 1 : -1
      r.node.scaling.setAll(0.001)
    })
    floor.mesh.setEnabled(true)
    floor.mesh.position.set(at.x, 0.055, at.z)
    chips.fire(tmp.set(at.x, 0.8, at.z), 60)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.55)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([geode.ready, cols.ready, runes.ready]),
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
        crack2 = false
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
          floor.m.set(t, fu, 0.85 * (1 - out), out)
        }
        if (out >= 1) {
          floorSigil.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
        }
      }
      // colunas: brotam em volta, inclinadas para DENTRO (o chão fechando sobre ele)
      cols.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.2, (q) => chips.fire(tmp.set(q.base.x, 0.4, q.base.z), 10))
        const lean = ease(clamp01((p.t - 0.1) / 0.4)) * 0.18
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(lean, p.yaw, Math.sin(t * 7 + p.seed * 5) * 0.015)
        if (!live) cols.hide(p)
        else alive = true
      })
      // cristal: sobe do chão no meio, passa do tamanho e GIRA; a ametista solta brilho para o alto
      for (const p of geode.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.5, (q) => {
          chips.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const turn = Math.max(0, p.t - 0.5) * 2.2 * ease(clamp01((p.t - 0.5) / 0.4))
        p.node.rotation.set(0, p.yaw + FACE.geode + turn, 0)
        // a base de basalto do arquivo é larga (escurecia o adversário): fica enterrada, só os cristais sobem
        p.node.position.set(p.base.x, -p.size * 0.8 * (1 - ease(clamp01(p.t / 0.7))) - p.size * 0.2 + Math.sin(t * 2.2) * 0.06, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.3) {
          puff = 0.03
          glow.fire(tmp.set(p.base.x, p.size * 0.6, p.base.z), 3)
        }
        if (!crack2 && p.t > 1.3) {
          crack2 = true
          chips.fire(tmp.set(p.base.x, p.size * 0.5, p.base.z), 40)
          gusts.fire(p.base.x, p.base.z, 5)
          ctx.shake(0.3)
        }
        if (!live) geode.hide(p)
        else alive = true
      }
      // pedras-runa: orbitam em volta do cristal em alturas diferentes, girando no próprio eixo
      runes.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.35)
        const cx = at.x + Math.sin(facing) * 1.5
        const cz = at.z + Math.cos(facing) * 1.5
        const ang = p.yaw + (rt - 0.85) * 1.5 * p.roll
        const r = H() * 1.15
        p.node.position.set(cx + Math.sin(ang) * r, H() * (0.5 + (i % 3) * 0.35) + Math.sin(t * 2.5 + p.seed * 6) * 0.12, cz + Math.cos(ang) * r)
        p.inner.rotation.y += dt * 5
        if (!live) runes.hide(p)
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
      geode.tick(t, 1.3 + 0.5 * Math.sin(t * 5))
      cols.tick(t, 1.2 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      runes.tick(t, 1.6 + 0.5 * Math.sin(t * 7))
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
      geode.stop()
      cols.stop()
      runes.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      geode.dispose()
      cols.dispose()
      runes.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Rochedo: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function rochedoKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: rochedoSlash }
  if (s.dash) s.dash = { ...s.dash, fx: rochedoDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: rochedoShield }
  if (s.ult) s.ult = { ...s.ult, fx: rochedoUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "fx_flame", "gl_cracks"])] }
}

/** A linha Rochedo (registry.ts tira o "_jovem"): menino e menina, jovem e adulto. */
export const ROCHEDO_SHOW_BODIES = ["vampiro_rochedo", "vampira_rochedo", "vampiro_rochedo_jovem", "vampira_rochedo_jovem"]
