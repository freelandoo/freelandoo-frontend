// features/meu-mundo/laminas/combat-av/kits/maru.ts — Show na luta da deusa MARU (jovem e adulta).
//
// Peças próprias do Tripo (nº 103–107) de coral teal e pérola com runas TURQUESA acesas — o tridente, o tentáculo de
// kraken, a concha-vieira, o leviatã-dragão do mar e o búzio. 18/12 (Alex: "cada deus com uma particularidade"),
// linha da Maru na matriz (pipeline/combat-av/docs/PROMPT_CONTINUAR_DEUSES_DIFERENTES.md): o leviatã ATRAVESSA em
// arco por cima do alvo e mergulha do outro lado (baleia) com tentáculos enrolando o alvo; o selo dela são anéis de
// água que se FECHAM para dentro do alvo; câmera de cima; Corte = tridente arremessado que perfura e VOLTA (2
// passadas); Investida = ela surfa numa crista de onda; Escudo = bolha esférica de água com conchas girando dentro.
// Turquesa contido: nada de branco estourado. Motor comum em show-motor.ts.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import type { Scene } from "@babylonjs/core/scene"
import type { CamKey } from "../../abilities/director"
import type { AvArch } from "../archetypes"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { Kit, type Ramp } from "../family/fx"
import { familyKit } from "../family/kit"
import { quadMesh, tubeMesh } from "../geo"
import { Burst } from "../parts"
import type { SigilId } from "../special/sigils"
import { Gusts, SHOW_TRIPO, Solids, backOut, clamp01, ease, grow, make, sigilTex, smoke, taperArc, taperStrip, type Piece, type Tone } from "./show-motor"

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

/** Centro da peça em `pos` com o eixo comprido inclinado `tilt` (0 = de pé, π/2 = deitado apontando para `yaw`). */
function aim(p: Piece, pos: Vector3, yaw: number, tilt: number) {
  const st = Math.sin(tilt)
  p.node.rotation.set(tilt, yaw, 0)
  p.node.position.set(pos.x - st * Math.sin(yaw) * 0.5 * p.size, pos.y - Math.cos(tilt) * 0.5 * p.size, pos.z - st * Math.cos(yaw) * 0.5 * p.size)
}

/**
 * Crista de onda (o tubo do surfe): folha curvada atravessada no eixo X (largura 1), que nasce no chão em z = 0, sobe
 * por TRÁS (z < 0) e enrola para a FRENTE por cima (o lábio em z ≈ +0,7, y ≈ 1,7); raio 1. u ao longo do enrolar (da
 * base ao lábio), v através — a fita acende da base até o lábio.
 */
function curlMesh(scene: Scene, name: string, segsU = 28, segsV = 10) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segsU; i++) {
    const u = i / segsU
    const phi = u * Math.PI * 1.25
    const y = 1 - Math.cos(phi)
    const z = -Math.sin(phi)
    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV
      // a largura afina no lábio (a ponta da onda se desfaz)
      const w = 1 - u * 0.35
      pos.push((v - 0.5) * w, y, z)
      uv.push(u, v)
    }
  }
  const row = segsV + 1
  for (let i = 0; i < segsU; i++)
    for (let j = 0; j < segsV; j++) {
      const a = i * row + j
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
    }
  return make(scene, name, pos, uv, idx)
}

/** Anel de água que se FECHA para dentro (o "selo" da Maru): radial com a ondulação. */
function closingRing(k: Kit, name: string) {
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", POOL, { tex: k.tex("fx_ripple"), noise: 0.3, gain: 0.8, ring: 0.05 }, null)
}

/** Parede de água em roda que corre para fora (a onda grande quando algo cai no mar). */
function waveWall(k: Kit, name: string) {
  return k.part(tubeMesh(k.ctx.scene, `${k.root.name}-${name}`, 1, 0.82, 1, 32, 3), "shell", DEEP, { tex: k.tex("fx_ripple", true), scroll: [0.4, -1.6], fresnel: 0.5, noise: 0.45, gain: 1.0 }, null)
}

// ─────────────────────────── CORTE: Corte da Ressaca ───────────────────────────
// (18/12, matriz "deuses diferentes": o tridente é ARREMESSADO e volta, como bumerangue.) Da mão saem dois arcos (maré
// e fundo) e o tridente voa de ponta, girando em broca, na linha do golpe, soltando espuma. No alvo ele PERFURA e passa
// (1ª passada), segue 3 m, faz a volta larga para a direita (bumerangue), entra de novo na diagonal e perfura (2ª
// passada) e volta para a mão dela, que o pega num borrifo. A água gira embaixo do alvo (redemoinho + selo de onda) enquanto ele passa.

const SPEAR_THRU = 0.16
const SPEAR_TURN = 0.3
/** raio da volta do bumerangue (m; o Brutamontes tem 3,5 m: menor some atrás dele) */
const LOOP = 1.9
const SPEAR_BACK = 0.34

function maruSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-mru-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? DEEP : RAMP, { tex: k.tex("fx_ripple", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.95 }, null))
  const trail = k.part(taperStrip(scene, "av-mru-trail", 0.02, 0.85), "ribbon", RAMP, { tex: k.tex("fx_ripple", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null)
  const spear = new Solids(k, URL.trident, 1, "av-mru-sspear", { rim: RIM, rimGain: 1.6, grain: "zp_spark", vein: [1.8, 3.0], spiral: true })
  const pool = whirl(k, "spool")
  const floor = sigilFloor(k, "sfloor", 512, RAMP, "wave")
  const fog = smoke(k, "fog", 20, 1.0, FOAM)
  const drops = spray(k, "spray", 150)
  const froth = foam(k, "foam", 160)
  const haze = mist(k, "mist", 40)
  const gusts = new Gusts(k, "av-mru-sgust", RIM, FOAM, 4)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const far = new Vector3()
  const back = new Vector3()
  const side = new Vector3()
  const cur = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let floorT = -1
  /** 0 parado · 1 voo do jogo · 2 atravessa · 3 vira · 4 volta · */
  let phase = 0
  let pt = 0
  let fy = 1
  let puff = 0
  let passed = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trail.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9), start.z)
    trail.mesh.rotation.set(0, yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  /** a passada pelo alvo: borrifo, espuma, anel de ar, tremor */
  const pierce = (n: number) => {
    drops.fire(tmp.set(hit.x, fy, hit.z), 30)
    froth.fire(tmp.set(hit.x, fy * 0.8, hit.z), 22)
    haze.fire(tmp.set(hit.x, fy + 0.3, hit.z), 10)
    gusts.fire(hit.x, hit.z, 3.0 + n * 0.8)
    ctx.shake(0.18 + n * 0.06)
    ctx.hitStop(0.045)
  }

  return {
    ready: spear.ready,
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
        const p = spear.take()
        p.hold = -1
        p.size = H() * 1.35
        p.spin = 16
        p.node.scaling.setAll(0.001)
        phase = 1
        pt = 0
        drops.fire(start, 14)
        froth.fire(start, 8)
      } else if (m === "impact" || m === "end") {
        if (phase !== 1) return
        trailT = Math.max(trailT, 0.0001)
        fy = Math.min(H() * 0.7, Math.max(0.8, head.y))
        hit.set(a.at.x, fy, a.at.z)
        far.set(hit.x + Math.sin(yaw) * 3.0, fy + 0.25, hit.z + Math.cos(yaw) * 3.0)
        phase = 2
        pt = 0
        passed = false
        pierce(0)
        floorT = 0
        pool.mesh.setEnabled(true)
        pool.mesh.position.set(hit.x, 0.05, hit.z)
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
      }
    },
    track(_id: number, at: Vector3) {
      if (phase !== 1) return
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
        if (phase === 1) trailT = 0
        else trailT += dt
        const fade = clamp01((trailT - 0.3) / 1.0)
        trail.m.set(t, 1, 0.75 * (1 - fade * 0.5), fade, 1.05, 0)
        if (fade >= 1) {
          trail.mesh.setEnabled(false)
          trailT = -1
        } else alive = true
      }
      // o tridente: de ponta, girando em broca
      const p = spear.items[0]
      if (p.on && phase > 0) {
        pt += dt
        const s = Math.min(1, (phase === 1 ? pt : 1) / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.inner.rotation.y += dt * p.spin
        let dir = yaw
        let tilt = Math.PI / 2
        if (phase === 1) {
          cur.set(head.x, Math.max(0.8, head.y), head.z)
        } else if (phase === 2) {
          // 1ª passada: atravessa o alvo e segue
          const u = clamp01(pt / SPEAR_THRU)
          Vector3.LerpToRef(hit, far, ease(u) * 0.6 + u * 0.4, cur)
          if (u >= 1) {
            phase = 3
            pt = 0
            froth.fire(tmp.copyFrom(far), 10)
            drops.fire(tmp.copyFrom(far), 10)
          }
        } else if (phase === 3) {
          // vira no ar como bumerangue: meia-volta larga para a DIREITA (raio 1,9 m), subindo um pouco
          const u = clamp01(pt / SPEAR_TURN)
          const a = ease(u) * Math.PI
          const rx = Math.cos(yaw)
          const rz = -Math.sin(yaw)
          const fx = Math.sin(yaw)
          const fz = Math.cos(yaw)
          const cx = far.x + rx * LOOP
          const cz = far.z + rz * LOOP
          cur.set(cx + (-rx * Math.cos(a) + fx * Math.sin(a)) * LOOP, far.y + Math.sin(a) * 0.4, cz + (-rz * Math.cos(a) + fz * Math.sin(a)) * LOOP)
          dir = yaw + a
          tilt = Math.PI / 2 - Math.sin(a) * 0.35
          if (u >= 1) {
            phase = 4
            pt = 0
            side.set(far.x + rx * LOOP * 2, far.y, far.z + rz * LOOP * 2)
            const h = ctx.hand?.()
            if (h) back.copyFrom(h)
            else back.copyFrom(start)
          }
        } else if (phase === 4) {
          // volta: perfura de novo (2ª passada) e cai na mão dela
          const h = ctx.hand?.()
          if (h) back.copyFrom(h)
          const u = clamp01(pt / SPEAR_BACK)
          // do fim da volta (à direita) → alvo (primeira metade) → mão (segunda metade): entra na diagonal
          if (u < 0.5) {
            Vector3.LerpToRef(side, hit, u / 0.5, cur)
            dir = Math.atan2(hit.x - side.x, hit.z - side.z)
          } else {
            Vector3.LerpToRef(hit, back, (u - 0.5) / 0.5, cur)
            dir = Math.atan2(back.x - hit.x, back.z - hit.z)
          }
          if (!passed && u >= 0.5) {
            passed = true
            pierce(1)
          }
          if (u >= 1) {
            phase = 0
            spear.hide(p)
            drops.fire(tmp.copyFrom(back), 18)
            froth.fire(tmp.copyFrom(back), 12)
            haze.fire(tmp.copyFrom(back), 6)
          }
        }
        if (p.on) {
          aim(p, cur, dir, tilt)
          puff -= dt
          if (puff <= 0) {
            puff = 0.025
            froth.fire(tmp.copyFrom(cur), 2)
            if (phase > 1) drops.fire(tmp.copyFrom(cur), 1)
          }
          alive = true
        }
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.3) / 0.6)
        pool.mesh.scaling.setAll(H() * (1.0 + 1.6 * ease(clamp01(floorT / 0.3))))
        pool.mesh.rotation.y -= dt * 3.0
        pool.m.set(t, clamp01(floorT / 0.2), 0.85 * (1 - out), out)
        floor.mesh.scaling.setAll(H() * (0.8 + 1.2 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 0.8
        floor.m.set(t, clamp01(floorT / 0.3), 0.6 * (1 - out), out)
        if (out >= 1) {
          pool.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      spear.tick(t, 1.2 + 0.3 * Math.sin(t * 9))
      return alive
    },
    stop() {
      phase = 0
      arcT = trailT = floorT = -1
      pool.mesh.setEnabled(false)
      floor.mesh.setEnabled(false)
      spear.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      spear.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Salto do Tritão ───────────────────────────
// (18/12, matriz: ela SURFA numa onda.) Uma crista de água sobe por trás dela e enrola por cima (o tubo), indo junto
// enquanto ela arranca, com espuma nos pés e o rastro de água no chão; tentáculos de kraken sobem dos LADOS do caminho
// (alternados) e se abrem para fora. Na chegada a onda segue em frente, QUEBRA em cima do adversário (o lábio desaba)
// e, no ritmo do dano em parcelas (drip), a ressaca bate nele: borrifo, espuma e anel de água a cada parcela.

function maruDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.tentacle, NV, "av-mru-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const trail = k.part(taperStrip(scene, "av-mru-dtrail", 0.03, 1.6), "ribbon", DEEP, { tex: k.tex("fx_ripple", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 1.0 }, null)
  const crest = k.part(curlMesh(scene, "av-mru-crest"), "ribbon", RAMP, { tex: k.tex("fx_ripple", true), scroll: [-2.2, 0.4], tile: [2, 1], noise: 0.5, taper: 0.12, gain: 0.95 }, null)
  const crest2 = k.part(curlMesh(scene, "av-mru-crest2"), "ribbon", DEEP, { tex: k.tex("fx_ripple", true), scroll: [-1.4, -0.3], tile: [2, 1], noise: 0.45, taper: 0.12, gain: 0.8 }, null)
  const gusts = new Gusts(k, "av-mru-dgust", RIM, FOAM, 8)
  const drops = spray(k, "spray", 160)
  const froth = foam(k, "foam", 220)
  const fog = smoke(k, "fog", 30, 1, FOAM)
  const haze = mist(k, "mist", 40)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const wave = new Vector3()
  const from = new Vector3()
  const tmp = new Vector3()
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let upT = -1
  let crashT = -1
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
    while (dropped < NV && len > 0.5 + dropped * 0.9) {
      const d = 0.5 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      plant(start.x + fx * d + fz * side * 1.15, start.z + fz * d - fx * side * 1.15, side)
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
    // a ponta enrolada abre para fora do caminho
    p.yaw = yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2)
    p.node.position.set(x, -p.size, z)
    p.node.scaling.setAll(0.001)
    dropped++
  }

  /** a crista: base nos pés (um pouco atrás), enrolando por cima; `lip` desaba o lábio para a frente */
  const layCrest = (pos: Vector3, scale: number, lip: number, alpha: number, dis: number) => {
    const r = H() * 0.62 * scale
    crest.mesh.position.set(pos.x - Math.sin(yaw) * 0.25, 0.02, pos.z - Math.cos(yaw) * 0.25)
    crest.mesh.rotation.set(lip, yaw, 0)
    crest.mesh.scaling.set(H() * 1.15 * scale, r, r)
    crest.m.set(t, 1, alpha, dis, 1.05, 0)
    crest2.mesh.position.set(pos.x - Math.sin(yaw) * 0.45, 0.02, pos.z - Math.cos(yaw) * 0.45)
    crest2.mesh.rotation.set(lip * 0.7, yaw, 0)
    crest2.mesh.scaling.set(H() * 1.4 * scale, r * 0.82, r * 0.9)
    crest2.m.set(t, 1, alpha * 0.8, dis, 1.05, 0)
  }

  return {
    ready: path.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = crashT = -1
        upT = 0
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
        crest.mesh.setEnabled(true)
        crest2.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.4)
        froth.fire(tmp.set(a.at.x, 0.4, a.at.z), 16)
        drops.fire(tmp.set(a.at.x, 0.3, a.at.z), 14)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        // a onda segue até o adversário e quebra em cima dele
        crashT = 0
        from.copyFrom(at)
        if (!foeOn) foe.set(at.x + Math.sin(yaw) * 1.6, 0, at.z + Math.cos(yaw) * 1.6)
        gusts.fire(at.x, at.z, 4.6)
        froth.fire(tmp.set(at.x, 0.5, at.z), 16)
        for (const p of path.items) if (p.on) p.hold = p.t + 0.35
        volley = 0
        volleyN = 0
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
        upT += dt
        trail.m.set(t, t, 0.9, 0, 1.05, 0)
        // a crista sobe por trás em 0,18 s e vai junto
        layCrest(at, 0.25 + 0.75 * backOut(clamp01(upT / 0.18)), -0.08 + Math.sin(t * 9) * 0.04, 0.85, 0)
        if (puff <= 0) {
          puff = 0.04
          froth.fire(tmp.set(at.x, 0.25, at.z), 3)
          drops.fire(tmp.set(at.x - Math.sin(yaw) * 0.4, 0.3, at.z - Math.cos(yaw) * 0.4), 2)
          if (Math.random() < 0.4) haze.fire(tmp.set(at.x, H() * 1.0, at.z), 1)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        trail.m.set(t, 1, 0.9 * (1 - u * 0.5), u, 1.05, 0)
        if (u >= 1 && !path.any() && crashT < 0) {
          trail.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // a onda quebra: corre até o adversário (0,22 s), o lábio desaba e ela se desfaz em espuma
      if (crashT >= 0) {
        const was = crashT
        crashT += dt
        const go = ease(clamp01(crashT / 0.22))
        Vector3.LerpToRef(from, foe, go, wave)
        // a base para um pouco antes dele: o lábio cai em cima
        wave.x -= Math.sin(yaw) * 0.55 * go
        wave.z -= Math.cos(yaw) * 0.55 * go
        const lip = ease(clamp01((crashT - 0.12) / 0.3)) * 1.25
        const out = clamp01((crashT - 0.4) / 0.45)
        layCrest(wave, 1.0 + 0.35 * go, -0.08 + lip, 0.85 * (1 - out), out)
        if (was < 0.3 && crashT >= 0.3) {
          drops.fire(tmp.set(foe.x, H() * 0.9, foe.z), 36)
          froth.fire(tmp.set(foe.x, H() * 0.6, foe.z), 30)
          haze.fire(tmp.set(foe.x, H() * 1.1, foe.z), 14)
          fog.fire(tmp.set(foe.x, 0.3, foe.z), 8)
          gusts.fire(foe.x, foe.z, 4.4)
          ctx.shake(0.24)
        }
        if (out >= 1) {
          crest.mesh.setEnabled(false)
          crest2.mesh.setEnabled(false)
          crashT = -1
        } else alive = true
      }
      // a ressaca bate nele no ritmo do drip
      if (volley >= 0) {
        volley += dt
        while (volleyN < 5 && volley >= 0.75 + volleyN * 0.12) {
          const ang = Math.random() * Math.PI * 2
          tmp.set(foe.x + Math.sin(ang) * 0.3, H() * (0.3 + Math.random() * 0.5), foe.z + Math.cos(ang) * 0.3)
          drops.fire(tmp, 14)
          froth.fire(tmp, 10)
          gusts.fire(foe.x, foe.z, 2.0 + volleyN * 0.3)
          ctx.shake(0.08)
          volleyN++
        }
        if (volleyN >= 5) volley = -1
        alive = true
      }
      if (gusts.step(t, dt)) alive = true
      for (const p of path.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.05, (q) => fog.fire(tmp.set(q.base.x, 0.3, q.base.z), 4))
        if (surge(p, dt, 0.2, FACE.tentacle, 0.18, 0.85, 0.35)) {
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 6)
          gusts.fire(p.base.x, p.base.z, 1.8)
        }
        if (p.out === 0 && Math.random() < 0.15) froth.fire(tmp.set(p.base.x, 0.2, p.base.z), 1)
        if (!live) path.hide(p)
        else alive = true
      }
      path.tick(t, 0.8 + 0.25 * Math.sin(t * 7))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = crashT = upT = -1
      gusts.stop()
      path.stop()
      k.stop()
    },
    dispose() {
      path.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Bolha da Maré ───────────────────────────
// (18/12, matriz: BOLHA esférica de água.) A água gira nos pés dela e uma bolha de água sobe dela e infla até
// fechar em volta do corpo todo (borda acesa, ondulação correndo na superfície); dentro, quatro conchas-vieira giram
// em volta dela em alturas diferentes, de frente para fora. Golpe recebido: a bolha amassa e treme, as runas acendem e
// espirra água; no fim a bolha estoura em borrifo.

function maruShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-shield")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NS = 4
  const shells = new Solids(k, URL.shell, NS, "av-mru-hshell", { rim: RIM, rimGain: 0.7, grain: "zp_spark", vein: [1.2, 2.2] })
  const ball = CreateSphere("av-mru-bubble", { diameter: 1, segments: ctx.tier === "low" ? 16 : 28 }, scene)
  ball.isPickable = false
  ball.alwaysSelectAsActiveMesh = true
  ball.setEnabled(false)
  const bubble = k.part(ball, "shell", DEEP, { tex: k.tex("fx_ripple", true), scroll: [0.25, -0.5], tile: [3, 2], fresnel: 2.4, noise: 0.4, gain: 0.9 }, null)
  const pool = whirl(k, "hpool")
  const fog = smoke(k, "fog", 20, 1, FOAM)
  const drops = spray(k, "spray", 140)
  const froth = foam(k, "foam", 80)
  const haze = mist(k, "mist", 60)
  const gusts = new Gusts(k, "av-mru-hgust", RIM, FOAM, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let wob = 0
  let moteT = 0
  let popped = false

  return {
    ready: shells.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        popped = false
        shells.items.forEach((p, i) => {
          shells.use(p)
          p.yaw = (i / NS) * Math.PI * 2 + 0.4
          p.size = H() * 0.36
          p.hold = -1
          p.t = -0.2 - i * 0.07
          p.roll = i % 2 ? -1 : 1
          p.node.scaling.setAll(0.001)
        })
        bubble.mesh.setEnabled(true)
        pool.mesh.setEnabled(true)
        fog.fire(tmp.set(at.x, 0.2, at.z), 8)
        drops.fire(tmp.set(at.x, 0.3, at.z), 24)
        froth.fire(tmp.set(at.x, 0.3, at.z), 16)
        gusts.fire(at.x, at.z, 4.0)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flash = 1
        wob = 1
        drops.fire(a.at, 18)
        froth.fire(a.at, 8)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        shells.items.forEach((p, i) => (p.hold = p.t - 0.35 + 0.55 + i * 0.04))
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
      wob = Math.max(0, wob - dt * 2.2)
      moteT -= dt
      let alive = false
      // a bolha: sobe dos pés inflando, respira; o golpe amassa e ela treme
      const R = H() * 0.78
      const inflate = backOut(clamp01(upT / 0.4))
      const out = endT < 0 ? 0 : clamp01((endT - 0.55) / 0.2)
      const jig = Math.sin(t * 26) * wob * 0.09
      const breath = Math.sin(t * 2.6) * 0.02
      const sx = 2 * R * Math.max(0.02, inflate) * (1 + breath + jig) * (1 + out * 0.25)
      const sy = 2 * R * 1.08 * Math.max(0.02, inflate) * (1 - breath - jig) * (1 + out * 0.25)
      ball.scaling.set(sx, sy, sx)
      ball.position.set(at.x, sy * 0.5 - R * 0.12, at.z)
      ball.rotation.y += dt * 0.4
      bubble.m.set(t, clamp01(upT / 0.3), (0.75 + flash * 0.25) * (1 - out), out)
      if (endT >= 0.55 && !popped) {
        popped = true
        tmp.set(at.x, R, at.z)
        drops.fire(tmp, 50)
        froth.fire(tmp, 30)
        haze.fire(tmp, 14)
        gusts.fire(at.x, at.z, 3.6)
      }
      if (out >= 1) bubble.mesh.setEnabled(false)
      // conchas: giram DENTRO da bolha, em volta dela, de frente para fora
      shells.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.3)
        const ang = p.yaw + upT * (1.6 + flash * 1.5) * p.roll
        const r = R * 0.72
        const y = H() * (0.18 + 0.28 * (i % 2) + 0.06 * Math.sin(t * 2 + i)) + jig
        p.node.position.set(at.x + Math.sin(ang) * r, y, at.z + Math.cos(ang) * r)
        p.node.rotation.set(-0.1, ang, Math.sin(t * 9 + p.seed * 5) * 0.01 * (1 + flash * 6))
        p.inner.rotation.y = FACE.shell + Math.PI
        if (!live) shells.hide(p)
        else alive = true
      })
      if (moteT <= 0 && endT < 0.5) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        // gotas e bolhas escorrendo na casca
        if (Math.random() < 0.5) haze.fire(tmp.set(at.x + Math.sin(a) * R * 0.9, 0.2, at.z + Math.cos(a) * R * 0.9), 1)
        if (Math.random() < 0.3) froth.fire(tmp.set(at.x + Math.sin(a) * R, 0.1, at.z + Math.cos(a) * R), 1)
      }
      shells.tick(t, 0.8 + flash * 1.2 + 0.2 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      pool.mesh.position.set(at.x, 0.045, at.z)
      pool.mesh.scaling.setAll(H() * 2.0 * (0.4 + 0.6 * ease(clamp01(upT / 0.3))))
      pool.mesh.rotation.y -= dt * 2.0
      pool.m.set(t, clamp01(upT / 0.25), (0.6 + flash * 0.25) * (1 - out), out)
      if (out >= 1) pool.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      bubble.mesh.setEnabled(false)
      shells.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      shells.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Maré Centésima ───────────────────────────
// (18/12, matriz "deuses diferentes": o leviatã ATRAVESSA em arco, como baleia.) Ela ergue a mão (RCast) e gotas
// rodam nela; embaixo do adversário, ANÉIS de água concêntricos nascem largos e se FECHAM para dentro dele (o selo da
// Maru — sem pentagrama), um atrás do outro. A 0,85 s o mar gira: redemoinho grande nos pés dele, três tentáculos
// sobem colados e o ENROLAM girando em volta dele. A 1,05 s o leviatã salta do mar de um LADO do alvo, passa em arco
// POR CIMA dele (de cara para baixo no alto, olhando para ele) e mergulha do outro lado — a onda gigante corre em
// roda de onde ele caiu. Jorros de água nele no ritmo das parcelas. Câmera alta, de cima, vendo o redemoinho.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 38, dist: 3.0, high: 1.3, look: 0.7, lead: 1.4, fov: 0.95 },
  { t: 0.6, yaw: 28, dist: 3.4, high: 2.4, look: 0.2, lead: 3.0, fov: 1.0 },
  { t: 1.0, yaw: 18, dist: 3.4, high: 4.6, look: 0.0, lead: 5.0, fov: 1.12 },
  { t: 2.9, yaw: 30, dist: 3.8, high: 4.9, look: 0.0, lead: 5.0, fov: 1.12 },
  { t: 3.5, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

const NC = 3
const NRING = 3
/** meia largura do salto do leviatã (m) e a duração do arco (s) */
const LEAP_R = 3.6
const LEAP_T = 1.25

function maruUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-mru-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const levs = new Solids(k, URL.leviathan, 1, "av-mru-lev", { rim: RIM, rimGain: 1.4, grain: "zp_spark", vein: [1.6, 2.8] })
  const tents = new Solids(k, URL.tentacle, NC, "av-mru-utent", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const rings = Array.from({ length: NRING }, (_, i) => ({ p: closingRing(k, `uring-${i}`), t: -1 }))
  const pool = whirl(k, "upool")
  const spirals = [0, 1].map((i) => k.part(taperArc(scene, `av-mru-uspiral-${i}`, 2.1 + i * 0.4, 4.2, 0.04, 0.75), "ribbon", i ? DEEP : RAMP, { tex: k.tex("fx_ripple", true), scroll: [-1.2, 0], noise: 0.45, taper: 0.06, gain: 0.85 }, null))
  const walls = [0, 1].map((i) => ({ p: waveWall(k, `uwall-${i}`), t: -1, x: 0, z: 0, big: 1 }))
  const fog = smoke(k, "fog", 34, 1.3, FOAM)
  const drops = spray(k, "spray", 200)
  const glow = k.burst(new Burst(scene, `${k.root.name}-glow`, tier, { tex: k.tex("zp_spark"), cap: 160, from: "#7ee8e0", to: "#053448", size: [0.12, 0.36], life: [0.5, 1.2], speed: [1.5, 5], gravity: -4, up: true, spin: 2, stretch: true }))
  const hdrops = k.burst(new Burst(scene, `${k.root.name}-hdrop`, tier, { tex: k.tex("zp_spark"), cap: 50, from: "#8eeee6", to: "#06303a", size: [0.05, 0.14], life: [0.3, 0.7], speed: [0.6, 2.2], gravity: -3, spin: 4, stretch: true }))
  const froth = foam(k, "foam", 240)
  const haze = mist(k, "mist", 80)
  const gusts = new Gusts(k, "av-mru-ugust", RIM, FOAM, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const cur = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let leapT = -1
  let leapUp = false
  let overDone = false
  let dived = false
  let dimK = 1
  let drip = 0
  let ringNext = 0
  let ringN = 0
  let puff = 0
  let burstN = 0

  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.22
    hand.z += Math.cos(facing) * 0.22
    return hand
  }

  const wall = (x: number, z: number, big: number) => {
    const w = walls.find((q) => q.t < 0) ?? walls[0]
    w.t = 0
    w.x = x
    w.z = z
    w.big = big
    w.p.mesh.position.set(x, 0, z)
    w.p.mesh.setEnabled(true)
  }

  /** onde o leviatã está no arco (s 0..1): de um lado do alvo, por cima dele, ao outro */
  const sx = () => Math.cos(facing)
  const sz = () => -Math.sin(facing)
  const leapAt = (s: number, out: Vector3) => {
    const sub = H() * 1.1
    const peak = H() * 1.6
    const x = -LEAP_R + 2 * LEAP_R * s
    return out.set(at.x + sx() * x, -sub + (peak + sub) * 4 * s * (1 - s), at.z + sz() * x)
  }

  const fire = () => {
    boom = true
    // três tentáculos colados nele, que o enrolam girando
    tents.items.forEach((c, i) => {
      tents.use(c)
      c.yaw = (i / NC) * Math.PI * 2 + facing
      c.size = H() * (1.25 + (i % 2) * 0.15)
      c.hold = 2.0 + i * 0.05
      c.t = -i * 0.07
      c.roll = 1
      c.node.position.set(at.x, -c.size, at.z)
      c.node.scaling.setAll(0.001)
    })
    burstN = 0
    leapT = 0
    leapUp = overDone = dived = false
    pool.mesh.setEnabled(true)
    pool.mesh.position.set(at.x, 0.055, at.z)
    glow.fire(tmp.set(at.x, 0.6, at.z), 36)
    froth.fire(tmp.set(at.x, 0.3, at.z), 30)
    drops.fire(tmp.set(at.x, 0.4, at.z), 30)
    fog.fire(tmp.set(at.x, 0.3, at.z), 10)
    gusts.fire(at.x, at.z, 6)
    ctx.shake(0.32)
    ctx.hitStop(0.06)
    for (const s of spirals) s.mesh.setEnabled(true)
  }

  return {
    ready: Promise.all([levs.ready, tents.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        leapT = -1
        ringNext = 0.12
        ringN = 0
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
      // gotas rodando na mão erguida (sem selo: o selo dela é o mar)
      if (rt < 0.95) {
        drip -= dt
        if (drip <= 0) {
          drip = 0.035
          const h = handNow()
          const a = rt * 14
          hdrops.fire(tmp.set(h.x + Math.cos(a) * 0.18, h.y + Math.sin(a * 0.5) * 0.1, h.z + Math.sin(a) * 0.18), 2)
        }
      }
      // os anéis: nascem largos em volta dele e se FECHAM para dentro, um atrás do outro (até 3,0 s)
      if (rt >= ringNext && rt < 3.0) {
        const r = rings.find((q) => q.t < 0)
        if (r) {
          r.t = 0
          r.p.mesh.setEnabled(true)
          r.p.mesh.position.set(at.x, 0.07 + (ringN % 3) * 0.004, at.z)
          r.p.mesh.rotation.y = Math.random() * 6.28
        }
        ringN++
        ringNext = rt + (boom ? 0.42 : 0.24)
      }
      for (const r of rings) {
        if (r.t < 0) continue
        r.t += dt
        const u = clamp01(r.t / 0.7)
        r.p.mesh.scaling.setAll(H() * (0.35 + 5.4 * (1 - ease(u))))
        r.p.m.set(t, clamp01(r.t / 0.15), 0.9 * Math.min(1, r.t / 0.15) * (1 - clamp01((u - 0.85) / 0.15)), 0)
        if (u >= 1) {
          // fecha nele: espirra para cima
          drops.fire(tmp.set(at.x, 0.4, at.z), 10)
          froth.fire(tmp.set(at.x, 0.3, at.z), 6)
          r.p.mesh.setEnabled(false)
          r.t = -1
        }
        alive = true
      }
      if (boom && rt < 4.2) {
        const fu = clamp01((rt - 0.85) / 0.35)
        const out = clamp01((rt - 3.3) / 0.7)
        if (pool.mesh.isEnabled()) {
          pool.mesh.scaling.setAll(H() * (1.8 + 2.8 * ease(fu)))
          pool.mesh.rotation.y -= dt * 3.2
          pool.m.set(t, fu, 0.9 * (1 - out), out)
          if (out >= 1) pool.mesh.setEnabled(false)
        }
      }
      // tentáculos: sobem colados nele e o ENROLAM, girando em volta (o topo deitado para dentro)
      tents.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.06, (q) => fog.fire(tmp.set(q.node.position.x, 0.4, q.node.position.z), 4))
        const ang = p.yaw + Math.max(0, p.t) * 2.4
        const r = 0.62
        p.base.set(at.x + Math.sin(ang) * r, 0, at.z + Math.cos(ang) * r)
        const nodeYaw = ang + Math.PI + 0.5
        const saved = p.yaw
        p.yaw = nodeYaw
        const first = surge(p, dt, 0.28, FACE.tentacle, 0.42 + 0.08 * Math.sin(p.t * 5 + p.seed * 6), 0.85, 0.3)
        p.yaw = saved
        if (first) {
          drops.fire(tmp.set(p.base.x, 0.3, p.base.z), 10)
          froth.fire(tmp.set(p.base.x, 0.3, p.base.z), 8)
          ctx.shake(0.06)
        }
        if (!live) tents.hide(p)
        else alive = true
      })
      // o leviatã salta de um lado, passa em arco POR CIMA dele e mergulha do outro
      if (leapT >= 0) {
        const wait = 0.2
        leapT += dt
        const s = (leapT - wait) / LEAP_T
        const p = levs.items[0]
        if (s >= 0 && s <= 1.05) {
          if (!p.on) {
            levs.use(p)
            p.size = H() * 2.0
            p.hold = -1
          }
          const dir = Math.atan2(sx(), sz())
          leapAt(Math.min(1, s), cur)
          // a tangente do arco: o eixo comprido segue o voo (nariz para cima, deitado no alto, de cabeça para baixo)
          const dx = 2 * LEAP_R
          const dy = (H() * 1.6 + H() * 1.1) * 4 * (1 - 2 * Math.min(1, s))
          const th = Math.atan2(dy, dx)
          p.node.scaling.setAll(p.size * Math.min(1, s / 0.08 + 0.2))
          aim(p, cur, dir, Math.PI / 2 - th)
          p.inner.rotation.y = FACE.leviathan + Math.sin(s * Math.PI) * 0.2
          if (!leapUp && s > 0.06) {
            leapUp = true
            leapAt(0, tmp)
            const x0 = tmp.x
            const z0 = tmp.z
            froth.fire(tmp.set(x0, 0.4, z0), 40)
            drops.fire(tmp.set(x0, 0.5, z0), 40)
            haze.fire(tmp.set(x0, 1.0, z0), 16)
            gusts.fire(x0, z0, 5)
            wall(x0, z0, 0.6)
            ctx.shake(0.28)
          }
          if (!overDone && s > 0.5) {
            overDone = true
            glow.fire(tmp.set(at.x, H() * 1.2, at.z), 40)
            drops.fire(tmp.set(at.x, H() * 1.6, at.z), 30)
            haze.fire(tmp.set(at.x, H() * 1.8, at.z), 16)
            ctx.shake(0.22)
            ctx.hitStop(0.07)
          }
          if (!dived && s > 0.88) {
            dived = true
            leapAt(1, tmp)
            const x1 = tmp.x
            const z1 = tmp.z
            froth.fire(tmp.set(x1, 0.4, z1), 50)
            drops.fire(tmp.set(x1, 0.6, z1), 50)
            fog.fire(tmp.set(x1, 0.3, z1), 12)
            haze.fire(tmp.set(x1, 1.2, z1), 20)
            gusts.fire(x1, z1, 7.5)
            wall(x1, z1, 1)
            ctx.shake(0.4)
          }
          puff -= dt
          if (puff <= 0) {
            puff = 0.03
            drops.fire(tmp.copyFrom(cur), 2)
            if (cur.y > 0) haze.fire(tmp.copyFrom(cur), 1)
          }
          alive = true
        } else if (s > 1.05) {
          if (p.on) levs.hide(p)
          leapT = -1
        } else alive = true
      }
      // as ondas em roda (do salto e do mergulho)
      for (const w of walls) {
        if (w.t < 0) continue
        w.t += dt
        const u = clamp01(w.t / 1.1)
        const r = 0.4 + 5.2 * w.big * ease(u)
        w.p.mesh.scaling.set(r, H() * (1.5 * w.big + 0.2) * (1 - u * 0.8), r)
        w.p.m.set(t, 1, 0.8 * (1 - u), u * 0.6)
        if (u >= 1) {
          w.p.mesh.setEnabled(false)
          w.t = -1
        } else alive = true
      }
      // jorros de água nele no ritmo das parcelas do dano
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
        const sOut = clamp01((u - 1.9) / 0.8)
        spirals.forEach((s, i) => {
          const v = u - i * 0.08
          s.mesh.position.y = 0.12 + i * 0.05
          s.mesh.rotation.set(0, facing - v * (i ? 3.4 : 4.2), 0)
          s.mesh.scaling.setAll(1 - 0.35 * clamp01(v / 2))
          s.m.set(t, clamp01(v), v < 0 ? 0 : 0.8 * (1 - sOut), sOut, clamp01(v / 0.25) * 1.05, 1.6)
          if (sOut >= 1) s.mesh.setEnabled(false)
        })
      }
      if (gusts.step(t, dt)) alive = true
      levs.tick(t, 1.4 + 0.4 * Math.sin(t * 5))
      tents.tick(t, 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)))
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
      leapT = -1
      dimK = 1
      pool.mesh.setEnabled(false)
      for (const r of rings) r.t = -1
      for (const w of walls) w.t = -1
      levs.stop()
      tents.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      levs.dispose()
      tents.dispose()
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
