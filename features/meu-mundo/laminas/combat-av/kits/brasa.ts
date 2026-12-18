// features/meu-mundo/laminas/combat-av/kits/brasa.ts — Show na luta da linha BRASA (vampiro/vampira brasa, jovem e adulto).
//
// Ordem do Alex (17/12): depois do vampiro base aprovado, "esse mesmo esqueminha" no Brasa, diferente do vampiro.
// Identidade (signatures.ts line_brasa): diabrete roxo → demônio de pedra viva; fogo roxo do abismo; lança
// pelas MÃOS (castHandsOf) e luta pairando. Peças próprias (Tripo nº 60–64): garra de diabo de obsidiana,
// diabrete-gárgula de pedra, placa de couraça de pedra viva, crânio de diabo com chifres, roda rúnica de pedra
// com dentes de chama — todas com magma roxo aceso. Nada de lua/rosa/vinha (são do vampiro).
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
  claw: `${SHOW_TRIPO}brasa-garra-6109ac.glb`,
  imp: `${SHOW_TRIPO}brasa-diabrete-cef4bc.glb`,
  plate: `${SHOW_TRIPO}brasa-placa-fca465.glb`,
  skull: `${SHOW_TRIPO}brasa-cranio-8919d3.glb`,
  wheel: `${SHOW_TRIPO}brasa-roda-180e36.glb`,
}

// line_brasa.pal: #12021f #6a12b8 #c54dff #ff7ae0 #fbe6ff — o topo fica lilás, nunca branco
const RAMP: Ramp = ["#12021f", "#7a1ad0", "#d27aff"]
const RIM: Ramp = ["#1a0230", "#a23cff", "#f0a8ff"]
const PINK: Ramp = ["#1e0418", "#c0369a", "#ff8ae6"]
const EMBER: Tone = { grain: "fx_flame", hi: "#d68bff", lo: "#2a0640", smokeHi: "#2c0b3e", smokeLo: "#0c0412" }

/**
 * Para onde cada peça "olha" no arquivo, somado ao yaw que o efeito quer (rotation.y = yaw + FACE). O diabrete,
 * o crânio e a garra do Tripo olham para +X no glTF (conferido na folha do Blender) → −90°; a placa olha +Z.
 */
const FACE = { imp: -Math.PI / 2, skull: -Math.PI / 2, claw: -Math.PI / 2, plate: 0 }
const ARC_PITCH = -1.1

/** O Brasa adulto tem ~2,9 m: as peças crescem com ele, mas sem tampar a tela. */
const heightOf = (ctx: AvContext) => Math.min(2.5, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o poder: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
function flames(k: Kit, name: string, cap = 90) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("fx_flame"), cap, from: "#d68bff", to: "#3a0a5a", size: [0.1, 0.32], life: [0.5, 1.1], speed: [0.8, 2.6], gravity: 2.2, up: true, spin: 2, stretch: true }))
}

// ─────────────────────────── CORTE: Corte de Brasa Roxa ───────────────────────────
// Das MÃOS: dois arcos que nascem como uma linha e terminam grossos (de pé, na frente), e a roda rúnica de
// pedra voa girando como serra na linha do golpe, com rastro fino→grosso. No alvo, três garras de diabo
// rasgam o chão em volta e fecham para dentro; a roda crava e continua serrando ~1,2 s; pressão de ar.

function brasaSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-brasa-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-brasa-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.7 + i * 0.12), "ribbon", i ? PINK : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.6, 0], noise: 0.4, taper: 0.06, gain: 1.15 }, null))
  const trail = k.part(taperStrip(scene, "av-brasa-trail", 0.02, 0.85), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const wheels = new Solids(k, URL.wheel, 2, "av-brasa-swheel", { rim: RIM, grain: "fx_flame", vein: [1.8, 3.4], spiral: true })
  const claws = new Solids(k, URL.claw, 6, "av-brasa-claw", { rim: RIM, grain: "fx_flame", vein: [1.6, 3.2] })
  const chips = shards(k, "chips", 40, EMBER)
  const fog = smoke(k, "fog", 22, 1, EMBER)
  const fire = flames(k, "fire", 70)
  const gusts = new Gusts(k, "av-brasa-sgust", RIM, EMBER, 4)
  const start = new Vector3()
  const head = new Vector3()
  const tmp = new Vector3()
  let fly: Piece | null = null
  const castHand = new Vector3()
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let flying = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    ready: Promise.all([wheels.ready, claws.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        // a mão que lança (o jogo dá no cast): o golpe sai dela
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
          // de pé na frente, saindo da altura da mão, em diagonal para um lado e para o outro
          p.mesh.position.set(start.x - Math.sin(yaw) * 0.6, start.y - 1.2 - i * 0.2, start.z - Math.cos(yaw) * 0.6)
          p.mesh.rotation.set(ARC_PITCH, yaw, i ? 0.6 : -0.45)
          p.mesh.setEnabled(true)
        })
        arcT = 0
        trailT = 0
        trail.mesh.setEnabled(true)
        placeTrail()
        const p = wheels.take()
        p.hold = -1
        p.size = H() * 0.72
        p.spin = 16
        p.base.copyFrom(start)
        fly = p
        flying = true
        fire.fire(start, 14)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        const at = new Vector3(a.at.x, 0, a.at.z)
        // a roda quica para o alto sobre o alvo, fica girando ~1 s e crava no chão serrando
        if (fly) {
          fly.base.set(at.x, 0, at.z)
          fly.t = 0.2
          fly.hold = 1.5
          fly.yaw = yaw
          fly = null
        }
        // cinco garras rasgam o chão ATRÁS e dos lados do alvo (o Brasa, grande, tampava as da frente), viradas para dentro
        for (let i = 0; i < 5; i++) {
          const p = claws.take()
          const ang = yaw + (i - 2) * 0.8
          const d = i === 2 ? 2.0 : 2.2
          p.base.set(at.x + Math.sin(ang) * d, 0, at.z + Math.cos(ang) * d)
          p.yaw = ang + Math.PI
          p.size = H() * (i === 2 ? 1.25 : 1.0 + (i % 2) * 0.1)
          p.hold = 1.5 + Math.abs(i - 2) * 0.08
          p.t = -Math.abs(i - 2) * 0.06
          p.node.position.copyFrom(p.base)
          p.node.scaling.setAll(0.001)
        }
        chips.fire(tmp.set(at.x, 0.6, at.z), 34)
        fog.fire(tmp.set(at.x, 0.2, at.z), 8)
        fire.fire(tmp.set(at.x, 0.3, at.z), 30)
        gusts.fire(at.x, at.z, 4.2)
        if (m === "impact") ctx.shake(0.3)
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
          p.mesh.rotation.y = yaw + Math.min(0.25, Math.max(0, u) * 0.4)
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
      for (const p of wheels.items) {
        if (!p.on) continue
        if (p === fly) {
          // voa como serra de pé na linha do golpe, girando no próprio eixo
          p.t += dt
          const s = Math.min(1, p.t / 0.1) * p.size
          p.node.scaling.set(s, s, s)
          p.node.position.set(head.x, Math.max(0.2, head.y - p.size * 0.5), head.z)
          p.node.rotation.set(0, yaw + Math.PI / 2, 0)
          p.inner.rotation.x -= dt * p.spin
          puff -= dt
          if (puff <= 0) {
            puff = 0.03
            fire.fire(tmp.set(head.x, head.y, head.z), 2)
          }
          alive = true
          continue
        }
        // quica para o alto girando, fica ~1 s sobre o alvo e crava no chão serrando, depois afunda
        const on = grow(p, dt, 0.08)
        const up = clamp01((p.t - 0.2) / 0.25)
        const down = clamp01((p.t - 1.2) / 0.2)
        if (down >= 1 && p.spin > 0) {
          p.spin = -p.spin
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 16)
          gusts.fire(p.base.x, p.base.z, 3)
          ctx.shake(0.12)
        }
        p.node.position.set(p.base.x, H() * 1.05 * backOut(up) * (1 - down) - 0.18 * p.size * down, p.base.z)
        p.node.rotation.set(0, p.yaw + Math.PI / 2, 0)
        p.inner.rotation.x -= dt * (down < 1 ? 12 : 18) * (1 - p.out)
        puff -= dt
        if (puff <= 0 && p.out === 0) {
          puff = 0.06
          chips.fire(tmp.set(p.base.x, 0.15, p.base.z), 3)
        }
        if (!on) wheels.hide(p)
        else alive = true
      }
      for (const p of claws.items) {
        if (!p.on) continue
        // rasga o chão: nasce inclinada para fora e fecha para dentro (como garra agarrando)
        const on = grow(p, dt, 0.2, (q) => chips.fire(tmp.set(q.base.x, 0.3, q.base.z), 10))
        const close = ease(clamp01((p.t - 0.12) / 0.35))
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0, p.yaw + FACE.claw, -0.55 + close * 0.85 + Math.sin(t * 9 + p.seed * 6) * 0.02)
        if (!on) claws.hide(p)
        else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      wheels.tick(t, 1.2 + 0.4 * Math.sin(t * 8))
      claws.tick(t, 1.1 + 0.35 * Math.sin(t * 6))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = -1
      wheels.stop()
      claws.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      wheels.dispose()
      claws.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Salto do Diabrete ───────────────────────────
// O Brasa passa pairando e, ao longo do caminho, diabretes de pedra brotam do chão (lados alternados),
// encolhem e PULAM para a frente batendo as asas, caindo de volta para a terra um pouco adiante. Cada um
// solta pressão de ar com fumaça em roda ao nascer e ao cair; chama roxa sai deles o tempo todo. Rastro
// fino→grosso no chão e no ar; tudo fica ~1,3 s depois da chegada.

function brasaDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-brasa-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const imps = new Solids(k, URL.imp, 6, "av-brasa-imp", { rim: RIM, rimGain: 2.0, grain: "fx_flame", vein: [3.2, 5.6] })
  // adversário (cast/impact trazem aim): os demoninhos olham para ele e, no fim, são atirados nele
  const foe = new Vector3()
  let foeOn = false
  const trail = k.part(taperStrip(scene, "av-brasa-dtrail", 0.03, 1.5), "ribbon", RAMP, { tex: k.tex("fx_flame", true), scroll: [-4, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 1.1 }, null)
  const wake = k.part(taperStrip(scene, "av-brasa-wake", 0.02, 1.1), "ribbon", PINK, { tex: k.tex("fx_flame", true), scroll: [-6, 0], tile: [3, 1], noise: 0.55, taper: 0.06, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-brasa-dgust", RIM, EMBER, 8)
  const motes = flames(k, "motes", 110)
  const fog = smoke(k, "fog", 30, 1, EMBER)
  const chips = shards(k, "chips", 30, EMBER)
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
  let moteT = 0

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
      const p = imps.take()
      p.base.set(start.x + fx * d + fz * side * 1.15, 0, start.z + fz * d - fx * side * 1.15)
      p.yaw = yaw
      p.roll = side
      p.spin = 0
      p.size = H() * (0.62 + dropped * 0.04)
      p.hold = -1
      p.node.position.copyFrom(p.base)
      p.node.scaling.setAll(0.001)
      side = -side
      dropped++
      fog.fire(tmp.set(p.base.x, 0.2, p.base.z), 3)
      gusts.fire(p.base.x, p.base.z, 2.2)
    }
  }

  return {
    ready: imps.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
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
        // depois da fumaça, cada demoninho é atirado no adversário, um atrás do outro
        if (foeOn) {
          let n = 0
          for (const p of imps.items) if (p.on && p.spin !== 3) p.hold = 0.35 + n++ * 0.12
        }
        chips.fire(tmp.set(at.x, 0.8, at.z), 20)
        motes.fire(tmp.set(at.x, 0.5, at.z), 30)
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
      moteT -= dt
      if (on) {
        trail.m.set(t, t, 0.9, 0, 1.05, 0)
        wake.m.set(t, t, 0.55, 0, 1.05, 0)
        if (puff <= 0) {
          puff = 0.05
          fog.fire(tmp.set(at.x, 0.25, at.z), 2)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.5) / 1.2)
        trail.m.set(t, 1, 0.9 * (1 - u * 0.5), u, 1.05, 0)
        wake.m.set(t, 1, 0.55 * (1 - u), u, 1.05, 0)
        if (u >= 1 && !imps.items.some((q) => q.on)) {
          trail.mesh.setEnabled(false)
          wake.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      const live: Piece[] = []
      for (const p of imps.items) {
        if (!p.on) continue
        p.t += dt
        if (p.spin === 3) {
          // voando contra o adversário (acelera, arco curto) e estoura nele
          const u = clamp01(p.t / 0.3)
          const ty = H() * 0.55
          const k2 = u * u
          p.node.position.set(p.base.x + (foe.x - p.base.x) * k2, p.base.y + (ty - p.base.y) * k2 + Math.sin(u * Math.PI) * 0.5, p.base.z + (foe.z - p.base.z) * k2)
          p.node.rotation.set(-0.5, Math.atan2(foe.x - p.base.x, foe.z - p.base.z) + FACE.imp, 0)
          motes.fire(tmp.copyFrom(p.node.position), 2)
          if (u >= 1) {
            chips.fire(tmp.set(foe.x, ty, foe.z), 14)
            fog.fire(tmp.set(foe.x, ty * 0.6, foe.z), 4)
            gusts.fire(foe.x, foe.z, 2.4)
            ctx.shake(0.12)
            imps.hide(p)
          } else alive = true
          continue
        }
        if (p.hold >= 0 && fadeT >= p.hold) {
          p.base.copyFrom(p.node.position)
          p.spin = 3
          p.t = 0
          fog.fire(tmp.set(p.base.x, 0.3, p.base.z), 3)
          alive = true
          continue
        }
        // 0–0,22 s brota agachado; 0,35–1,15 s PULA para a frente (parábola) batendo as asas; cai e afunda
        const rise = backOut(clamp01(p.t / 0.22))
        const crouch = p.t < 0.35 ? 1 - 0.18 * Math.sin(clamp01((p.t - 0.18) / 0.17) * Math.PI) : 1
        const j = clamp01((p.t - 0.35) / 0.8)
        const hop = Math.sin(j * Math.PI) * H() * 0.9
        const ahead = ease(j) * 1.6
        if (p.spin === 0 && j > 0) {
          p.spin = 1
          gusts.fire(p.base.x, p.base.z, 2.6)
          chips.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
        }
        const lx = p.base.x + Math.sin(p.yaw) * ahead
        const lz = p.base.z + Math.cos(p.yaw) * ahead
        if (p.spin === 1 && j >= 1) {
          p.spin = 2
          gusts.fire(lx, lz, 3.2)
          fog.fire(tmp.set(lx, 0.2, lz), 3)
        }
        // com adversário eles ficam (esperam ser atirados); sem, afundam como antes
        const sink = foeOn ? 0 : clamp01((p.t - 1.25 - p.seed * 0.2) / 0.5)
        const s = Math.max(0.001, rise * (1 - ease(sink)) * p.size)
        p.node.scaling.set(s, s * crouch, s)
        p.node.position.set(lx, hop - sink * p.size * 0.6, lz)
        // olha para a frente do caminho, inclina no pulo e bate as asas (balanço rápido)
        // de frente para o adversário (sem adversário, para a frente do caminho)
        const look = foeOn ? Math.atan2(foe.x - lx, foe.z - lz) : p.yaw
        p.node.rotation.set(-0.5 * Math.sin(j * Math.PI) + Math.sin(t * 22 + p.seed * 7) * 0.06 * (j > 0 && j < 1 ? 1 : 0), look + FACE.imp, p.roll * 0.12)
        if (sink >= 1) imps.hide(p)
        else {
          alive = true
          if (sink === 0) live.push(p)
        }
      }
      if (live.length && moteT <= 0) {
        moteT = 0.02
        const p = live[Math.floor(Math.random() * live.length)]
        motes.fire(tmp.set(p.node.position.x, p.node.position.y + p.size * (0.3 + Math.random() * 0.5), p.node.position.z), 3)
      }
      imps.tick(t)
      return alive
    },
    stop() {
      on = false
      fadeT = -1
      gusts.stop()
      imps.stop()
      k.stop()
    },
    dispose() {
      imps.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Couraça de Pedra Viva ───────────────────────────
// Seis placas de pedra viva SOBEM do chão em volta dele e se inclinam para dentro (a couraça fechando),
// girando devagar; atrás, duas rodas rúnicas de pé giram no próprio eixo com espirais de chama, e dois arcos
// de proteção finos→grossos; selo de rachaduras no chão e chama roxa subindo. Golpe recebido: a placa do
// lado acende e solta lascas. Dura o escudo da regra + ~1 s e afunda.

function brasaShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-brasa-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NP = 6
  const plates = new Solids(k, URL.plate, NP, "av-brasa-plate", { rim: RIM, rimGain: 1.2, grain: "fx_flame", vein: [1.6, 3.2] })
  const wheels = new Solids(k, URL.wheel, 2, "av-brasa-hwheel", { rim: RIM, rimGain: 1.3, grain: "fx_flame", vein: [1.8, 3.6], spiral: true })
  const guard = [0, 1].map((i) => k.part(taperArc(scene, `av-brasa-guard-${i}`, 1.95 + i * 0.25, 2.4, 0.04, 0.6), "ribbon", i ? PINK : RAMP, { tex: k.tex("fx_flame", true), scroll: [-0.8, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const floor = k.part(quadMesh(scene, "av-brasa-sfloor", 5.2), "radial", RAMP, { tex: k.tex("gl_cracks"), noise: 0.35, gain: 1.0, ring: 0.06 }, null)
  const chips = shards(k, "chips", 40, EMBER)
  const fog = smoke(k, "fog", 24, 1, EMBER)
  const up = flames(k, "up", 80)
  const gusts = new Gusts(k, "av-brasa-hgust", RIM, EMBER, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flare = 0
  let flareAt = -1
  let moteT = 0

  const lay = () => {
    floor.mesh.position.set(at.x, 0.05, at.z)
    guard.forEach((p, i) => {
      p.mesh.position.set(at.x, 0.2 + i * 0.15, at.z)
      p.mesh.rotation.set(-Math.PI / 2 + 0.25, facing + Math.PI + (i ? 0.18 : -0.12), 0)
    })
  }

  return {
    ready: Promise.all([plates.ready, wheels.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        plates.items.forEach((p, i) => {
          plates.use(p)
          p.yaw = facing + (i / NP) * Math.PI * 2 + Math.PI / NP
          p.size = H() * 0.72
          p.hold = -1
          p.t = -i * 0.06
          p.node.scaling.setAll(0.001)
        })
        wheels.items.forEach((p, i) => {
          wheels.use(p)
          p.yaw = facing + Math.PI + (i ? 0.85 : -0.85)
          p.size = H() * 0.62
          p.hold = -1
          p.t = -0.25 - i * 0.08
          p.node.scaling.setAll(0.001)
        })
        for (const p of guard) p.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        lay()
        fog.fire(tmp.set(at.x, 0.2, at.z), 10)
        chips.fire(tmp.set(at.x, 0.3, at.z), 24)
        gusts.fire(at.x, at.z, 4.6)
        ctx.shake(0.12)
      } else if (m === "hit") {
        const ang = Math.atan2(a.at.x - at.x, a.at.z - at.z)
        let best = 9
        plates.items.forEach((p, i) => {
          const d = Math.abs(Math.atan2(Math.sin(p.yaw - ang), Math.cos(p.yaw - ang)))
          if (d < best) {
            best = d
            flareAt = i
          }
        })
        flare = 1
        chips.fire(a.at, 16)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        plates.items.forEach((p, i) => (p.hold = p.t - 0.3 + 1.0 + i * 0.06))
        wheels.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.9 + i * 0.05))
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
      plates.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.3, (q) => chips.fire(tmp.set(q.node.position.x, 0.6, q.node.position.z), 8))
        // de pé em volta, inclinando para dentro (a couraça fecha), girando devagar
        const ang = p.yaw + upT * 0.4
        const lean = ease(clamp01((p.t - 0.15) / 0.4)) * 0.22
        p.node.position.set(at.x + Math.sin(ang) * 1.75, Math.sin(t * 2 + i) * 0.04, at.z + Math.cos(ang) * 1.75)
        p.node.rotation.set(-lean, ang + FACE.plate, 0)
        if (!live) plates.hide(p)
        else alive = true
      })
      wheels.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.4)
        // atrás dele, de pé, de frente para fora, girando no próprio eixo (espirais junto)
        p.node.position.set(at.x + Math.sin(p.yaw) * 1.3, H() * 0.5, at.z + Math.cos(p.yaw) * 1.3)
        p.node.rotation.set(0, p.yaw + Math.PI / 2, 0)
        p.inner.rotation.x += dt * 3.2 * (i ? -1 : 1)
        if (!live) wheels.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.035
        const a = Math.random() * Math.PI * 2
        up.fire(tmp.set(at.x + Math.sin(a) * 1.4, 0.1, at.z + Math.cos(a) * 1.4), 2)
      }
      plates.tick(t, 1.1 + flare * 1.2 + 0.2 * Math.sin(t * 5))
      wheels.tick(t, 1.2 + 0.3 * Math.sin(t * 6))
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
      if (flareAt >= 0 && flare <= 0) flareAt = -1
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      plates.stop()
      wheels.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      plates.dispose()
      wheels.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Chama do Abismo ───────────────────────────
// O Brasa fica ATRÁS: estende a mão e o selo de chifres acende nela; à frente dele, o selo grande no chão,
// quatro rodas rúnicas sobem e giram com espirais de chama; no dano (0,85 s da regra), o CRÂNIO de diabo
// nasce do chão no meio cuspindo chama roxa para o alto, seis garras rasgam o chão em volta e se fecham
// como uma jaula, arcos em espiral finos→grossos sobem. A tela escurece um pouco; câmera atrás e acima.

// o Brasa adulto tem ~2,9 m: a câmera sobe e vai para o lado para ele não tampar o que nasce à frente
// Ordem do Alex (17/12): levanta a mão, pentagrama girando na frente dela com a câmera PERTO dele; depois a câmera
// volta para o oponente, onde o pentagrama do chão acende e o chifrudo sobe com as rodas girando.
const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 32, dist: 7.0, high: 2.2, look: 0.55, lead: 6.2, fov: 1.05 },
  { t: 2.9, yaw: 40, dist: 7.6, high: 2.5, look: 0.55, lead: 6.2, fov: 1.08 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

function brasaUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-brasa-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const skull = new Solids(k, URL.skull, 1, "av-brasa-skull", { rim: RIM, rimGain: 2.2, grain: "fx_flame", vein: [3.4, 6] })
  const claws = new Solids(k, URL.claw, 6, "av-brasa-uclaw", { rim: RIM, rimGain: 1.25, grain: "fx_flame", vein: [1.6, 3.4] })
  const wheels = new Solids(k, URL.wheel, 4, "av-brasa-uwheel", { rim: RIM, rimGain: 1.3, grain: "fx_flame", vein: [1.8, 3.6], spiral: true })
  const hTex = sigilTex(scene, "av-brasa-hsig", tier === "low" ? 256 : 512, "pentagram")
  const fTex = sigilTex(scene, "av-brasa-fsig", tier === "low" ? 512 : 1024, "pentagram")
  k.texs.push(hTex, fTex)
  const handSigil = k.part(quadMesh(scene, "av-brasa-hsigil", 1, true), "radial", RAMP, { tex: hTex, noise: 0.1, gain: 2.0, ring: 0.06 }, null)
  const floorSigil = k.part(quadMesh(scene, "av-brasa-fsigil", 1), "radial", PINK, { tex: fTex, noise: 0.1, gain: 1.3, ring: 0.04 }, null)
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-brasa-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? PINK : RAMP, { tex: k.tex("fx_flame", true), scroll: [-1.2, 0], noise: 0.4, taper: 0.06, gain: 1.0 }, null))
  const chips = shards(k, "chips", 60, EMBER)
  const fog = smoke(k, "fog", 34, 1.3, EMBER)
  const breath = k.burst(new Burst(scene, `${k.root.name}-breath`, tier, { tex: k.tex("fx_flame"), cap: 160, from: "#e09bff", to: "#30084a", size: [0.25, 0.7], life: [0.6, 1.3], speed: [3, 7], gravity: 3, up: true, spin: 2, stretch: true }))
  const sparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("fx_flame"), cap: 40, from: "#f0a8ff", to: "#3a0a5a", size: [0.05, 0.16], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const gusts = new Gusts(k, "av-brasa-ugust", RIM, EMBER, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let gust2 = false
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
    const p = skull.take()
    // atrás do alvo e gigante: dentro do alvo (1,2×) ele sumia no corpo do Brutamontes (folha 7a)
    p.base.set(at.x + Math.sin(facing) * 1.0, 0, at.z + Math.cos(facing) * 1.0)
    p.size = H() * 2.4
    p.hold = 2.1
    p.yaw = facing + Math.PI
    p.node.position.copyFrom(p.base)
    p.node.scaling.setAll(0.001)
    claws.items.forEach((c, i) => {
      claws.use(c)
      c.base.copyFrom(ringPos(i, 6, 1.9, 0.52))
      c.yaw = Math.atan2(at.x - c.base.x, at.z - c.base.z)
      c.size = H() * (1.0 + (i % 2) * 0.25)
      c.hold = 1.9 + i * 0.05
      c.t = -0.05 - i * 0.04
      c.node.position.copyFrom(c.base)
      c.node.scaling.setAll(0.001)
    })
    chips.fire(tmp.set(at.x, 0.8, at.z), 60)
    fog.fire(tmp.set(at.x, 0.3, at.z), 14)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.55)
    ctx.hitStop(0.08)
    for (const s of spirals) s.mesh.setEnabled(true)
    wheels.items.forEach((w, i) => {
      wheels.use(w)
      w.base.copyFrom(ringPos(i, 4, 2.5, Math.PI / 4))
      w.size = H() * 0.75
      w.hold = 2.3 + i * 0.05
      w.t = -0.15 - i * 0.07
      w.spin = (i % 2 ? -1 : 1) * 3.2
      w.node.scaling.setAll(0.001)
      w.node.position.copyFrom(w.base)
    })
  }

  return {
    ready: Promise.all([skull.ready, claws.ready, wheels.ready]),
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
        handSigil.mesh.setEnabled(true)
        handSigil.mesh.position.copyFrom(handNow())
        floorSigil.mesh.position.set(at.x, 0.06, at.z)
        floorSigil.mesh.setEnabled(false)
        for (const s of spirals) {
          s.mesh.position.set(at.x, 0.1, at.z)
          s.mesh.setEnabled(false)
        }
        // as rodas nascem no disparo (fire), já com a câmera no oponente
        wheels.items.forEach((p) => wheels.hide(p))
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
        // virado ~30° para o lado da câmera do close (de perfil ele sumia num risco)
        handSigil.mesh.rotation.set(0, facing + 0.55, rt * 4.5)
        // pequeno, do tamanho da cabeça (um pouco maior), colado na mão (Alex 17/12)
        handSigil.mesh.scaling.setAll(H() * 0.38 * (0.35 + 0.65 * backOut(hu)) * (1 + hOut * 0.3))
        handSigil.m.set(t, hu, 1 - hOut, hOut * 0.8)
        spark -= dt
        if (spark <= 0 && hOut < 1) {
          spark = 0.04
          sparks.fire(hand, 3)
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
        if (out >= 1) floorSigil.mesh.setEnabled(false)
      }
      // rodas: sobem do chão de pé, de frente para o centro, e giram no próprio eixo (mais rápido no dano)
      wheels.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.45, (q) => chips.fire(tmp.set(q.base.x, 0.5, q.base.z), 8))
        p.base.copyFrom(ringPos(i, 4, 2.5, Math.PI / 4 + (rt - 0.85) * 1.3))
        p.node.position.set(p.base.x, H() * 0.45 * ease(clamp01(p.t / 0.5)) + Math.sin(t * 2 + p.seed * 6) * 0.1, p.base.z)
        p.node.rotation.set(0, Math.atan2(at.x - p.base.x, at.z - p.base.z) + Math.PI / 2, 0)
        p.inner.rotation.x += dt * p.spin * (boom ? 2.2 : 1)
        if (!live) wheels.hide(p)
        else alive = true
      })
      // garras: rasgam o chão e fecham para dentro como uma jaula
      claws.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.22, (q) => chips.fire(tmp.set(q.base.x, 0.4, q.base.z), 10))
        const close = ease(clamp01((p.t - 0.15) / 0.4))
        p.node.position.copyFrom(p.base)
        p.node.rotation.set(0, p.yaw + FACE.claw, -0.6 + close * 0.95 + Math.sin(t * 7 + p.seed * 5) * 0.03)
        if (!live) claws.hide(p)
        else alive = true
      })
      // crânio: nasce do chão, passa do tamanho, "ruge" (balanço) e cospe chama roxa para o alto
      for (const p of skull.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.45, (q) => {
          chips.fire(tmp.set(q.base.x, 1, q.base.z), 40)
          fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 8)
        })
        const roar = Math.sin(clamp01((p.t - 0.4) / 0.5) * Math.PI)
        // depois de subir, a cabeça GIRA no próprio eixo (Alex 17/12)
        const turn = Math.max(0, p.t - 0.6) * 2.6 * ease(clamp01((p.t - 0.6) / 0.4))
        p.node.rotation.set(-0.15 * roar, p.yaw + FACE.skull + turn, 0)
        p.node.position.set(p.base.x, -p.size * 0.8 * (1 - ease(clamp01(p.t / 0.7))) + H() * 0.2 + Math.sin(t * 2.2) * 0.06, p.base.z)
        puff -= dt
        if (puff <= 0 && p.out === 0 && p.t > 0.3) {
          puff = 0.025
          breath.fire(tmp.set(p.base.x, p.size * 0.55 + H() * 0.2, p.base.z), 4)
        }
        if (!live) skull.hide(p)
        else alive = true
      }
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
      skull.tick(t, 1.2 + 0.4 * Math.sin(t * 5))
      claws.tick(t, 1.2 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6)))
      wheels.tick(t, 1.7 + 0.5 * Math.sin(t * 7))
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
      skull.stop()
      claws.stop()
      wheels.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      skull.dispose()
      claws.dispose()
      wheels.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Brasa: corpo, clipes (lança pelas mãos) e sons da família + os 4 efeitos do Show. */
export function brasaKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: brasaSlash }
  if (s.dash) s.dash = { ...s.dash, fx: brasaDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: brasaShield }
  if (s.ult) s.ult = { ...s.ult, fx: brasaUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_ripple", "fx_flame", "gl_cracks"])] }
}

/** A linha Brasa (registry.ts tira o "_jovem"): menino e menina, jovem e adulto. */
export const BRASA_SHOW_BODIES = ["vampiro_brasa", "vampira_brasa", "vampiro_brasa_jovem", "vampira_brasa_jovem"]
