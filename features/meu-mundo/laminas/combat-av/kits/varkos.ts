// features/meu-mundo/laminas/combat-av/kits/varkos.ts — Show na luta do deus VARKOS, o Leão da Guerra (jovem e adulto).
//
// Identidade (signatures.ts varkos: família brasa, crista nas costas, golpe de espada, sobem lâminas, selo de crista;
// nomes "Rugido da Guerra", "Garra de Aço", "Investida do Leão", "Juba de Escudos"): peças próprias do Tripo (nº 123–127)
// de aço negro com fio em brasa — a garra de leão, o escudo de cara de leão, o estandarte de guerra, o leão-deus e o
// espadão. Fogo de guerra contido: carmim e brasa, nada soma em branco.
//
// Deuses diferentes (18/12, Alex: "cada um com uma particularidade"): o Varkos é o deus da GUERRA e do EXÉRCITO. Poder: ele
// CRAVA o estandarte de guerra a meio caminho; o brasão acende NO PANO (o selo dele fica longe dele, de pé); o leão RASGA o
// pano e sai do estandarte em CARGA pelo chão até o alvo (câmera de perseguição, correndo junto), ruge na cara dele (tranco
// de zoom, uma onda do rugido por parcela) e morde. Corte: PATADA — três garras paralelas descem juntas em diagonal num
// talho só e deixam três riscos de fogo PARADOS no ar, que estouram um a um. Investida: FALANGE — escudos-fantasma correm
// em V atrás dele e, na chegada, passam por ele e batem no alvo um a um. Escudo: JUBA — leque de escudos de pé atrás da
// cabeça; o golpe recebido dobra a juba para a frente. (O Morkhan sai do próprio corpo; o Aurion cai do céu; o Kragor rompe
// debaixo; a Maru passa em arco; a Iris se monta no ar; o Noctis sai da sombra do adversário; o Aeryn voa em volta sem
// pousar.) Motor em show-motor.ts.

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
  claw: `${SHOW_TRIPO}varkos-garra-9f08f1.glb`,
  shield: `${SHOW_TRIPO}varkos-escudo-8f497b.glb`,
  banner: `${SHOW_TRIPO}varkos-estandarte-3958e0.glb`,
  lion: `${SHOW_TRIPO}varkos-leao-1a13ab.glb`,
  sword: `${SHOW_TRIPO}varkos-espada-399789.glb`,
}

// varkos.pal: #1a0204 #8f0a14 #e0262b #ff9a3d #fff0d0 — o topo de cada rampa fica na brasa, abaixo do branco
const FIRE: Ramp = ["#160204", "#8f0a14", "#e8402a"]
const EMBER: Ramp = ["#140402", "#a8340c", "#ff8a36"]
const RIM: Ramp = ["#1a0204", "#b01018", "#ff5a2a"]
/** o calor no ar: quase transparente, só o miolo carmim acende */
const HEAT: Ramp = ["#080102", "#4a0608", "#c8301a"]
const ASH: Tone = { grain: "zp_spark", hi: "#ff6a2a", lo: "#1a0204", smokeHi: "#2a0e0a", smokeLo: "#0a0303" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: o leão, o escudo e o pano do estandarte têm a cara em +X (+π/2 = de frente para o yaw); a
 * garra é um par de crescentes no plano Y-Z (com 0 o plano contém o yaw; o giro no próprio plano é no `inner.x`); o
 * espadão tem a lâmina de frente em ±X e a ponta para BAIXO.
 */
const FACE = { lion: Math.PI / 2, shield: Math.PI / 2, banner: Math.PI / 2, sword: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Brasas: carmim e laranja (uma Burst por cor; `fire` reparte, `one` escolhe). */
class Embers {
  private readonly b: Burst[]
  constructor(k: Kit, name: string, cap = 60, big = 1) {
    const cols: [string, string][] = [["#ff6a2a", "#2a0404"], ["#e0262b", "#1a0204"]]
    this.b = cols.map(([from, to], i) => k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}-${i}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from, to, size: [0.05 * big, 0.16 * big], life: [0.45, 1.1], speed: [2.0, 5.5], gravity: -5, up: true, spin: 4, stretch: true })))
  }
  fire(at: Vector3, n: number) {
    const each = Math.max(1, Math.round(n / 2))
    for (const b of this.b) b.fire(at, each)
  }
  one(at: Vector3, n: number, i: number) {
    this.b[i % 2].fire(at, n)
  }
}
/** Cinzas subindo devagar (o campo de batalha queimando). */
function cinders(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#ff7a30", to: "#160204", size: [0.04, 0.1], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 0.6, up: true, spin: 2 }))
}
/** Selo (deitado no chão ou de pé). */
function sigilPart(k: Kit, name: string, px = 512, ramp: Ramp = FIRE, id: SigilId = "claws", upright = false) {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1, upright), "radial", ramp, { tex, noise: 0.2, gain: 1.0, ring: 0.05 }, null)
}

/**
 * Riscos de fogo: duas fitas cruzadas (se veem de qualquer lado) que riscam um ponto numa direção, FICAM paradas no ar
 * acesas e estouram quando mandam (`pop`) — os talhos da patada.
 */
class Scratches {
  readonly sets: { s: ReturnType<Kit["part"]>[]; t: number; pop: number; at: Vector3 }[]
  constructor(k: Kit, tag: string, n: number, w1 = 0.2) {
    this.sets = Array.from({ length: n }, (_, j) => ({
      s: [0, 1].map((c) => {
        const p = k.part(taperStrip(k.ctx.scene, `${tag}-scr-${j}-${c}`, 0.02, w1), "ribbon", c ? HEAT : FIRE, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [2, 1], noise: 0.45, taper: 0.06, gain: 1.05 }, null)
        p.mesh.setEnabled(false)
        return p
      }),
      t: -1,
      pop: -1,
      at: new Vector3(),
    }))
  }
  /** risco `j` de `len` m centrado em (cx, cy, cz), na direção yaw/pitch */
  draw(j: number, cx: number, cy: number, cz: number, yaw: number, len: number, pitch: number) {
    const set = this.sets[j % this.sets.length]
    const dx = Math.sin(yaw) * Math.cos(pitch)
    const dy = -Math.sin(pitch)
    const dz = Math.cos(yaw) * Math.cos(pitch)
    set.s.forEach((m, c) => {
      m.mesh.position.set(cx - dx * len * 0.5, cy - dy * len * 0.5, cz - dz * len * 0.5)
      m.mesh.rotation.set(pitch, yaw, c ? Math.PI / 2 : 0)
      m.mesh.scaling.set(1, 1, len)
      m.mesh.setEnabled(true)
    })
    set.at.set(cx, cy, cz)
    set.t = 0
    set.pop = -1
  }
  /** acende o estouro do risco `j` (some em 0,3 s) */
  burst(j: number) {
    const set = this.sets[j % this.sets.length]
    if (set.t >= 0 && set.pop < 0) set.pop = 0
  }
  step(t: number, dt: number) {
    let alive = false
    for (const set of this.sets) {
      if (set.t < 0) continue
      set.t += dt
      if (set.pop >= 0) set.pop += dt
      const head = clamp01(set.t / 0.12)
      const out = set.pop < 0 ? 0 : clamp01(set.pop / 0.3)
      const flare = set.pop < 0 ? 0.85 + 0.15 * Math.sin(t * 22 + set.at.y * 9) : 1.2 * (1 - out)
      for (const m of set.s) {
        m.m.set(t, head, flare, out, head * 1.05, 1.4)
        if (set.pop >= 0) m.mesh.scaling.x = m.mesh.scaling.y = 1 + out * 1.6
      }
      if (out >= 1 || set.t > 3) {
        for (const m of set.s) {
          m.mesh.setEnabled(false)
          m.mesh.scaling.set(1, 1, 1)
        }
        set.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const set of this.sets) {
      set.t = -1
      for (const m of set.s) {
        m.mesh.setEnabled(false)
        m.mesh.scaling.set(1, 1, 1)
      }
    }
  }
}

// ─────────────────────────── CORTE: Garra de Aço ───────────────────────────
// Da mão saem dois arcos carmim e o ESPADÃO voa na linha do golpe girando de ponta, com rastro de brasa. No alvo vem a
// PATADA: três garras de aço PARALELAS nascem no alto, do lado direito dele, e descem JUNTAS em diagonal num talho só
// atravessando o alvo (0,2 s), deixando três riscos de fogo PARADOS no ar; as garras somem em brasa e os três riscos
// estouram um a um (0,55 / 0,7 / 0,85 s), cada estouro um tranco. Selo de garras no chão.

/** inclinação do talho (rad; desce da direita para a esquerda) e quanto a patada dura */
const SWIPE_PITCH = 0.75
const SWIPE = 0.2
const POPS = [0.55, 0.7, 0.85]

function varkosSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vrk-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-vrk-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? EMBER : FIRE, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = [FIRE, EMBER].map((ramp, i) => k.part(taperStrip(scene, `av-vrk-trail-${i}`, 0.015, 0.45), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.sword, 1, "av-vrk-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.4, 2.6] })
  const claws = new Solids(k, URL.claw, 3, "av-vrk-sclaw", { rim: RIM, rimGain: 1.2, grain: "zp_spark", vein: [1.6, 2.8] })
  const scr = new Scratches(k, "av-vrk-s", 3, 0.24)
  const floor = sigilPart(k, "sfloor", 512, FIRE, "claws")
  const fog = smoke(k, "fog", 22, 1.0, ASH)
  const embers = new Embers(k, "embers", 80)
  const ash = cinders(k, "ash", 50)
  const gusts = new Gusts(k, "av-vrk-sgust", RIM, ASH, 5)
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
  let swT = -1
  let flying = false
  let puff = 0
  let popN = 0
  let drawn = false

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 0.5) * 0.14, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }
  /** lado (direita de quem lança) e a direção do talho no plano de frente para ele */
  const sideX = () => Math.cos(yaw)
  const sideZ = () => -Math.sin(yaw)
  /** onde a garra `i` está na fase u (0 = no alto à direita, 1 = embaixo à esquerda) */
  const clawAt = (i: number, u: number, out: Vector3) => {
    const L = H() * 2.3
    const along = (u - 0.5) * L
    const off = (i - 1) * H() * 0.24
    // direção do talho: para a esquerda e para baixo; o deslocamento de cada garra é perpendicular a ela no mesmo plano
    const ds = -Math.cos(SWIPE_PITCH)
    const dy = -Math.sin(SWIPE_PITCH)
    const ps = -dy
    const py = ds
    const s = along * ds + off * ps
    const y = H() * 0.75 + along * dy + off * py
    return out.set(hit.x + sideX() * s, y, hit.z + sideZ() * s)
  }

  return {
    ready: Promise.all([flyer.ready, claws.ready]),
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
        p.size = H() * 0.55
        fly = p
        flying = true
        embers.fire(start, 12)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          flyer.hide(fly)
          fly = null
        }
        // as três garras nascem no alto à direita, paralelas
        claws.items.forEach((p, i) => {
          claws.use(p)
          p.size = H() * 1.05
          p.hold = SWIPE + 0.12
          p.t = -i * 0.015
          p.node.scaling.setAll(0.001)
        })
        swT = 0
        popN = 0
        drawn = false
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(hit.x, 0.055, hit.z)
        embers.fire(tmp.set(hit.x, 0.8, hit.z), 20)
        ctx.shake(0.12)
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
      // o espadão voa de ponta para a frente, girando no próprio eixo como broca
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.7, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        // ponta (−Y do arquivo) para a frente: deita no inner.x; gira em volta do próprio comprimento
        p.inner.rotation.set(-Math.PI / 2, p.t * 14, 0)
        puff -= dt
        if (puff <= 0) {
          puff = 0.04
          embers.fire(tmp.copyFrom(head), 3)
        }
        alive = true
      }
      if (swT >= 0) {
        swT += dt
        // os três riscos aparecem atrás das garras ao fim do talho e ficam parados no ar
        if (!drawn && swT >= SWIPE * 0.75) {
          drawn = true
          for (let i = 0; i < 3; i++) {
            clawAt(i, 0.5, tmp)
            scr.draw(i, tmp.x, tmp.y, tmp.z, yaw - Math.PI / 2, H() * 2.2, SWIPE_PITCH)
          }
          embers.fire(tmp.set(hit.x, H() * 0.75, hit.z), 40)
          fog.fire(tmp.set(hit.x, 0.3, hit.z), 6)
          gusts.fire(hit.x, hit.z, 3.6)
          ctx.shake(0.26)
          ctx.hitStop(0.06)
        }
        while (popN < 3 && swT >= POPS[popN]) {
          scr.burst(popN)
          clawAt(popN, 0.5, tmp)
          embers.fire(tmp, 30)
          ash.fire(tmp, 8)
          gusts.fire(hit.x, hit.z, 2.4 + popN * 0.6)
          ctx.shake(0.16 + popN * 0.05)
          popN++
        }
        const fu = clamp01(swT / 0.25)
        const fOut = clamp01((swT - 1.0) / 0.5)
        floor.mesh.scaling.setAll(H() * (1.0 + 0.8 * ease(fu)))
        floor.mesh.rotation.y += dt * 1.2
        floor.m.set(t, fu, 0.6 * (1 - fOut), fOut)
        if (fOut >= 1) floor.mesh.setEnabled(false)
        if (fOut >= 1 && popN >= 3 && !claws.any()) swT = -1
        else alive = true
      }
      // a patada: as três garras descem juntas pela diagonal, no plano de frente para quem lançou, ganchos para baixo
      claws.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.06, (q) => embers.one(tmp.set(q.node.position.x, q.node.position.y + q.size * 0.5, q.node.position.z), 10, i))
        const u = ease(clamp01(Math.max(0, p.t) / SWIPE)) * 0.9 + 0.05 + 0.25 * p.out
        clawAt(i, u, tmp)
        p.node.position.set(tmp.x, tmp.y - p.node.scaling.y * 0.5, tmp.z)
        // o plano das garras (Y-Z do arquivo) fica de frente para ele (contém o lado e o alto) e gira no talho
        p.node.rotation.set(0, yaw + Math.PI / 2, 0)
        p.inner.rotation.set(-SWIPE_PITCH - 0.9 + 0.5 * u, 0, 0)
        if (!live) claws.hide(p)
        else alive = true
      })
      if (scr.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      claws.tick(t, 1.3 + 0.3 * Math.sin(t * 9))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = swT = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      flyer.stop()
      claws.stop()
      scr.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      claws.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Investida do Leão ───────────────────────────
// Ele arranca e o EXÉRCITO vem junto: seis escudos-fantasma de cara de leão nascem atrás dele e correm em formação de V
// (dois a dois, cada fileira mais aberta e mais atrás), marchando — sobem e descem no passo, rastro de brasa no chão.
// Na chegada a falange PASSA por ele: cada escudo, um a um no ritmo do dano em parcelas, voa de onde está até o
// adversário e BATE nele (tranco, brasas), e se desfaz.

const NF = 6
/** lugar de cada escudo na formação: [lado (m, + = direita), atrás (m)] */
const WEDGE: [number, number][] = [
  [0.85, 1.1],
  [-0.85, 1.1],
  [1.65, 2.1],
  [-1.65, 2.1],
  [2.45, 3.1],
  [-2.45, 3.1],
]

function varkosDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vrk-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const shields = new Solids(k, URL.shield, NF, "av-vrk-dshield", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.2, 2.2], ghost: 0.62 })
  const trails = [HEAT, FIRE].map((ramp, i) => k.part(taperStrip(scene, `av-vrk-dtrail-${i}`, 0.03, i ? 0.5 : 1.4), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: i ? 0.85 : 0.9 }, null))
  const gusts = new Gusts(k, "av-vrk-dgust", RIM, ASH, 8)
  const embers = new Embers(k, "embers", 90)
  const fog = smoke(k, "fog", 30, 1, ASH)
  const ash = cinders(k, "ash", 50)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const tmp = new Vector3()
  /** de onde cada escudo parte quando a falange passa por ele */
  const from = Array.from({ length: NF }, () => new Vector3())
  /** −1 = em formação; ≥ 0 = voando até o adversário (s) */
  const charge = new Array<number>(NF).fill(-1)
  let foeOn = false
  let yaw = 0
  let t = 0
  let on = false
  let fadeT = -1
  let puff = 0
  let volley = -1
  let volleyN = 0

  const place = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    if (len > 0.2) yaw = Math.atan2(at.x - start.x, at.z - start.z)
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, i ? 0.05 : 0.03, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }
  /** lugar do escudo `i` na formação atrás dele (agora) */
  const slot = (i: number, out: Vector3) => {
    const [s, b] = WEDGE[i]
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    return out.set(at.x - fx * b + fz * s, 0, at.z - fz * b - fx * s)
  }

  return {
    ready: shields.ready,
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
        for (const p of trails) p.mesh.setEnabled(true)
        // a falange nasce atrás dele, um escudo depois do outro (da ponta do V para trás)
        shields.items.forEach((p, i) => {
          shields.use(p)
          p.size = H() * 0.62
          p.hold = -1
          p.t = -i * 0.05
          p.node.scaling.setAll(0.001)
          charge[i] = -1
        })
        gusts.fire(a.at.x, a.at.z, 3.4)
        embers.fire(tmp.set(a.at.x, 0.6, a.at.z), 18)
        fog.fire(tmp.set(a.at.x, 0.2, a.at.z), 5)
        place()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        fadeT = 0
        gusts.fire(at.x, at.z, 5.0)
        fog.fire(tmp.set(at.x, 0.3, at.z), 8)
        if (a.aim) {
          foeOn = true
          foe.copyFrom(a.aim)
        }
        if (foeOn) {
          volley = 0
          volleyN = 0
        } else for (const p of shields.items) if (p.on) p.hold = p.t
        embers.fire(tmp.set(at.x, 0.9, at.z), 20)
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
          embers.fire(tmp.set(at.x, 0.3, at.z), 3)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        for (const p of trails) p.m.set(t, 1, 0.8 * (1 - u * 0.5), u, 1.05, 0)
        if (u >= 1 && !shields.any() && volley < 0) {
          for (const p of trails) p.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // a falange passa por ele: um escudo por parcela (espera 0,72 s, um a cada 0,12 s), da ponta do V para trás
      if (volley >= 0) {
        volley += dt
        while (volleyN < NF && volley >= 0.6 + volleyN * 0.12) {
          const i = volleyN++
          const p = shields.items[i]
          if (!p.on) continue
          from[i].copyFrom(p.node.position)
          charge[i] = 0
        }
        if (volleyN >= NF && !shields.any()) volley = -1
        alive = true
      }
      shields.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.18, (q) => embers.one(tmp.set(q.node.position.x, q.size * 0.5, q.node.position.z), 8, i))
        if (charge[i] < 0) {
          // em formação: marcha atrás dele (sobe e desce no passo; as fileiras fora de fase)
          slot(i, tmp)
          const step = Math.abs(Math.sin(t * 9 + (i >> 1) * 1.3))
          const k2 = Math.min(1, dt * 10)
          if (p.t < 0.05) p.base.copyFrom(tmp)
          p.base.x += (tmp.x - p.base.x) * k2
          p.base.z += (tmp.z - p.base.z) * k2
          p.node.position.set(p.base.x, 0.12 + step * 0.16, p.base.z)
          p.node.rotation.set(0.12 * step, yaw + (i % 2 ? 0.18 : -0.18), 0)
          p.inner.rotation.set(0, FACE.shield, 0)
          if (on && Math.random() < dt * 6) embers.one(tmp.set(p.base.x, 0.15, p.base.z), 2, i)
        } else {
          // passa por ele e bate no adversário: arco baixo, de cara para ele; no choque se desfaz
          charge[i] += dt
          const u = clamp01(charge[i] / 0.22)
          const e = u * u
          const hy = Math.sin(Math.PI * u) * 0.6
          p.node.position.set(from[i].x + (foe.x - from[i].x) * e, from[i].y + hy, from[i].z + (foe.z - from[i].z) * e)
          const fy = Math.atan2(foe.x - from[i].x, foe.z - from[i].z)
          p.node.rotation.set(-0.25 * u, fy, 0)
          p.inner.rotation.set(0, FACE.shield, 0)
          if (u >= 1 && p.hold < 0) {
            p.hold = p.t
            tmp.set(foe.x, H() * 0.55, foe.z)
            embers.fire(tmp, 26)
            ash.fire(tmp, 6)
            gusts.fire(foe.x, foe.z, 2.0)
            ctx.shake(0.12)
          }
        }
        if (!live) shields.hide(p)
        else alive = true
      })
      if (gusts.step(t, dt)) alive = true
      shields.tick(t, 0.9 + 0.3 * Math.sin(t * 7))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      charge.fill(-1)
      gusts.stop()
      shields.stop()
      k.stop()
    },
    dispose() {
      shields.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: Juba de Escudos ───────────────────────────
// A JUBA: sete escudos de cara de leão se abrem DE PÉ atrás da cabeça dele, em leque (semicírculo), um depois do outro do
// meio para as pontas, irradiando como a juba do leão; a juba respira devagar. Brasas sobem do chão. Golpe recebido: a
// juba se DOBRA para a frente (os escudos tombam sobre ele) e volta. No fim os escudos se soltam para fora e somem em
// brasa.

const NJ = 7
/** abertura do leque (rad, de cada lado do alto) */
const FAN = 1.45

function varkosShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vrk-shield")
  const H = () => heightOf(ctx)
  const mane = new Solids(k, URL.shield, NJ, "av-vrk-hmane", { rim: RIM, rimGain: 0.95, grain: "zp_spark", vein: [1.0, 2.0] })
  const floor = sigilPart(k, "hfloor", 512, FIRE, "flame")
  const fog = smoke(k, "fog", 20, 1, ASH)
  const embers = new Embers(k, "embers", 60)
  const ash = cinders(k, "ash", 70)
  const gusts = new Gusts(k, "av-vrk-hgust", RIM, ASH, 3)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let fold = 0
  let moteT = 0
  let opened = false
  let burst = false

  return {
    ready: mane.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        opened = false
        burst = false
        mane.items.forEach((p, i) => {
          mane.use(p)
          // do meio para as pontas
          const k2 = Math.abs(i - (NJ - 1) / 2)
          p.roll = ((i - (NJ - 1) / 2) / ((NJ - 1) / 2)) * FAN
          p.size = H() * (0.5 - k2 * 0.025)
          p.hold = -1
          p.t = -k2 * 0.06
          p.node.scaling.setAll(0.001)
        })
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(at.x, 0.05, at.z)
        embers.fire(tmp.set(at.x, H() * 0.9, at.z), 22)
      } else if (m === "hit") {
        flash = 1
        fold = 1
        embers.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        mane.items.forEach((p, i) => (p.hold = Math.max(0, p.t) - 0.18 + 0.35 + Math.abs(i - 3) * 0.03))
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0 || endT >= 0) return
      at.set(p.x, 0, p.z)
      floor.mesh.position.set(at.x, 0.05, at.z)
    },
    step(dt: number) {
      t += dt
      if (upT < 0) return false
      upT += dt
      if (endT >= 0) endT += dt
      flash = Math.max(0, flash - dt * 3)
      fold = Math.max(0, fold - dt * 2.2)
      moteT -= dt
      let alive = false
      const fx = Math.sin(facing)
      const fz = Math.cos(facing)
      const sx = Math.cos(facing)
      const sz = -Math.sin(facing)
      // o meio do leque: atrás da cabeça
      const cx = at.x - fx * 0.45
      const cy = H() * 0.82
      const cz = at.z - fz * 0.45
      const R = H() * 0.5
      const bend = ease(fold) * 0.85
      const loose = endT < 0 ? 0 : ease(clamp01(endT / 0.35))
      mane.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.18, (q) => embers.one(tmp.set(q.node.position.x, q.node.position.y + q.size * 0.5, q.node.position.z), 8, i))
        const tt = Math.max(0, p.t)
        // irradia: sai do meio e vai até o raio; respira
        const go = backOut(clamp01(tt / 0.28))
        const r = R * (0.25 + 0.75 * go) * (1 + 0.04 * Math.sin(t * 2.2 + i)) + loose * R * 0.9
        const a = p.roll
        const up = Math.cos(a) * r
        const side = Math.sin(a) * r
        // dobrar para a frente: cada escudo tomba por cima dele (mais no alto)
        const fwd = bend * (0.4 + 0.6 * Math.cos(a)) * R * 0.8
        p.node.position.set(cx + sx * side + fx * fwd, cy + up * (1 - bend * 0.35) - p.node.scaling.y * 0.5, cz + sz * side + fz * fwd)
        // de frente para trás (a cara de leão para a câmera, que fica atrás dele); tombado para fora como raio da juba
        p.node.rotation.set(-bend * 1.1, facing, -a * 0.85)
        p.inner.rotation.set(0, -FACE.shield, Math.sin(t * 31 + p.seed * 7) * 0.05 * flash)
        if (!live) mane.hide(p)
        else alive = true
      })
      if (!opened && upT > 0.5) {
        opened = true
        embers.fire(tmp.set(cx, cy + R * 0.6, cz), 26)
        gusts.fire(at.x, at.z, 3.4)
        fog.fire(tmp.set(at.x, 0.2, at.z), 5)
        ctx.shake(0.1)
      }
      if (endT >= 0 && !burst) {
        burst = true
        ash.fire(tmp.set(cx, cy + R * 0.5, cz), 24)
        gusts.fire(at.x, at.z, 4.2)
      }
      if (moteT <= 0 && endT < 0.5) {
        moteT = 0.05
        const a = Math.random() * Math.PI * 2
        ash.fire(tmp.set(at.x + Math.sin(a) * 0.9, 0.15, at.z + Math.cos(a) * 0.9), 1)
      }
      mane.tick(t, 0.85 + flash * 1.3 + 0.2 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.4) / 0.6)
      floor.mesh.scaling.setAll(H() * 1.6 * (0.3 + 0.7 * ease(clamp01(upT / 0.5))))
      floor.m.set(t, clamp01(upT / 0.5), (0.5 + flash * 0.25) * (1 - out), out)
      floor.mesh.rotation.y -= dt * 0.5
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      floor.mesh.setEnabled(false)
      mane.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      mane.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Rugido da Guerra ───────────────────────────
// Ele finca o chão (XSmash) e CRAVA o ESTANDARTE de guerra a meio caminho, à direita da linha (0,42 s): quatro espadões
// brotam em leque em volta do mastro, como o acampamento. O BRASÃO de garras acende NO PANO, de pé, de frente para o alvo
// (o selo dele fica longe dele). 0,85 s: o pano RASGA em brasa e o LEÃO de guerra sai de dentro do estandarte, crescendo,
// e corre em CARGA pelo chão até a frente do alvo (sobe e desce no galope, rastro de fogo no chão); a câmera corre junto,
// de LADO (vê o leão de perfil). 1,5 s: ele RUGE na cara do alvo (tranco de zoom, onda do rugido); nas parcelas do dano cada
// onda do rugido sai da boca e bate nele. 1,85 s: o bote (morde atravessando) e some em brasa. Tela um pouco escura.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 118, dist: 3.0, high: 0.6, look: 0.6, lead: 1.0, fov: 0.95 },
  { t: 0.5, yaw: 108, dist: 3.3, high: 0.58, look: 0.6, lead: 1.4, fov: 0.95 },
  { t: 0.85, yaw: 96, dist: 3.6, high: 0.5, look: 0.55, lead: 1.8, fov: 1.0 },
  { t: 1.45, yaw: 100, dist: 3.8, high: 0.5, look: 0.6, lead: 4.0, fov: 1.02 },
  { t: 1.55, yaw: 102, dist: 3.6, high: 0.5, look: 0.62, lead: 4.2, fov: 0.8 },
  { t: 1.75, yaw: 100, dist: 3.9, high: 0.55, look: 0.6, lead: 4.2, fov: 0.92 },
  { t: 2.2, yaw: 70, dist: 6.0, high: 1.3, look: 0.6, lead: 3.2, fov: 1.04 },
  { t: 3.0, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

const SLAM = 0.42
const BOOM = 0.85
/** o leão sai do pano; chega na frente do alvo; ruge; morde */
const TEAR = 0.85
const ARRIVE = 1.45
const ROAR = 1.5
const BITE = 1.85
const NSW = 4

function varkosUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-vrk-ult")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const banners = new Solids(k, URL.banner, 1, "av-vrk-banner", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.4, 2.6] })
  const lions = new Solids(k, URL.lion, 1, "av-vrk-lion", { rim: RIM, rimGain: 1.35, grain: "zp_spark", vein: [1.8, 3.0] })
  const swords = new Solids(k, URL.sword, NSW, "av-vrk-usword", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const crest = sigilPart(k, "crest", 512, FIRE, "claws", true)
  const ground = sigilPart(k, "uground", 512, HEAT, "cracks")
  // o rastro de fogo da carga no chão
  const tracks = [HEAT, FIRE].map((ramp, i) => k.part(taperStrip(scene, `av-vrk-utrack-${i}`, 0.1, i ? 0.55 : 1.3), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null))
  // as ondas do rugido: anéis de pé que saem da boca e correm até o alvo
  const waves = Array.from({ length: 6 }, (_, i) => {
    const p = k.part(quadMesh(scene, `av-vrk-uwave-${i}`, 1, true), "radial", i % 2 ? EMBER : FIRE, { tex: k.tex("fx_ripple"), noise: 0.35, gain: 1.25, ring: 0.1 }, null)
    p.mesh.setEnabled(false)
    return { p, t: -1, from: new Vector3() }
  })
  const fog = smoke(k, "fog", 34, 1.3, ASH)
  const embers = new Embers(k, "embers", 140, 1.4)
  const ash = cinders(k, "ash", 90)
  const gusts = new Gusts(k, "av-vrk-ugust", RIM, ASH, 5)
  const hero = new Vector3()
  const at = new Vector3()
  const pole = new Vector3()
  const stopAt = new Vector3()
  const mouth = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let rt = -1
  let clk = -1
  let clkRt = 0
  let boom = false
  let slammed = false
  let torn = false
  let roared = false
  let bit = false
  let dimK = 1
  let puff = 0
  let burstN = 0
  let waveN = 0

  const fwdX = () => Math.sin(facing)
  const fwdZ = () => Math.cos(facing)
  const sideX = () => Math.cos(facing)
  const sideZ = () => -Math.sin(facing)

  const slam = () => {
    slammed = true
    const b = banners.take()
    b.size = H() * 1.45
    b.hold = TEAR + 0.25 - SLAM
    b.node.scaling.setAll(0.001)
    swords.items.forEach((p, i) => {
      swords.use(p)
      p.size = H() * 0.75
      p.hold = 1.1
      p.t = -0.04 * i
      p.roll = [-1, 1, -2, 2][i]
      p.node.scaling.setAll(0.001)
    })
    ground.mesh.setEnabled(true)
    ground.mesh.position.set(pole.x, 0.06, pole.z)
    embers.fire(tmp.set(pole.x, 0.3, pole.z), 30)
    fog.fire(tmp.set(pole.x, 0.2, pole.z), 8)
    gusts.fire(pole.x, pole.z, 4)
    ctx.shake(0.3)
    ctx.hitStop(0.05)
  }
  const fire = () => {
    boom = true
    burstN = 0
    waveN = 0
  }
  const wave = () => {
    const w = waves.find((q) => q.t < 0) ?? waves[waveN % waves.length]
    w.t = 0
    w.from.copyFrom(mouth)
    w.p.mesh.setEnabled(true)
    waveN++
  }
  /** a carga: do pano até a frente do alvo (u 0..1), galope */
  const lionAt = (ph: number, out: Vector3) => {
    if (ph < ARRIVE) {
      const u = clamp01((ph - TEAR) / (ARRIVE - TEAR))
      const e = u < 0.15 ? 0 : (u - 0.15) / 0.85
      return out.set(pole.x + (stopAt.x - pole.x) * e, 0.15 + Math.abs(Math.sin(e * Math.PI * 3)) * 0.35, pole.z + (stopAt.z - pole.z) * e)
    }
    if (ph < BITE) return out.set(stopAt.x, 0.15, stopAt.z)
    // o bote: atravessa o alvo e passa um pouco
    const u = clamp01((ph - BITE) / 0.2)
    return out.set(stopAt.x + (at.x - stopAt.x) * u * 1.5, 0.15 + Math.sin(Math.PI * u) * 0.4, stopAt.z + (at.z - stopAt.z) * u * 1.5)
  }

  return {
    ready: Promise.all([banners.ready, lions.ready, swords.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        facing = Math.atan2(at.x - hero.x, at.z - hero.z) || facing
        const d = Math.max(2.4, Math.hypot(at.x - hero.x, at.z - hero.z))
        // o estandarte a meio caminho (não mais que 1,8 m dele), um pouco à direita da linha
        const pd = Math.min(1.8, d * 0.35)
        pole.set(hero.x + fwdX() * pd + sideX() * 0.6, 0, hero.z + fwdZ() * pd + sideZ() * 0.6)
        // o leão para na frente do alvo
        const sd = Math.max(pd + 0.6, d - 1.4)
        stopAt.set(hero.x + fwdX() * sd, 0, hero.z + fwdZ() * sd)
        rt = 0
        clk = -1
        boom = slammed = torn = roared = bit = false
        crest.mesh.setEnabled(false)
        ground.mesh.setEnabled(false)
        for (const tr of tracks) tr.mesh.setEnabled(false)
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt < 0) return
      clk = tr
      clkRt = rt
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      // fase pelo relógio da regra quando ele chega; momentos por flag (um tranco de quadro não pula nenhum)
      const ph = clk >= 0 ? clk + (rt - clkRt) : rt
      const want = rt < 0.2 ? 1 : rt < 3.0 ? 0.74 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 5 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 3.6
      if (!slammed && ph >= SLAM) slam()
      if (!boom && ph >= BOOM) fire()
      // o estandarte: entra inclinado no alto e é CRAVADO de uma vez; treme; no rasgo balança e some
      for (const p of banners.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.08, (q) => ash.fire(tmp.set(pole.x, q.size * 0.6, pole.z), 14))
        const quake = Math.max(0, 1 - p.t * 4) * 0.08 + (torn ? Math.max(0, 1 - (ph - TEAR) * 3) * 0.12 : 0)
        const drive = 1 - ease(clamp01(p.t / 0.08))
        p.node.position.set(pole.x, -0.12 + drive * 0.7, pole.z)
        p.node.rotation.set(-drive * 0.5 + Math.sin(t * 40) * quake, facing, Math.sin(t * 33) * quake)
        p.inner.rotation.set(0, FACE.banner, 0)
        if (!live) banners.hide(p)
        else alive = true
      }
      // os espadões brotam em leque em volta do mastro, de ponta para baixo, inclinados para fora
      swords.items.forEach((p) => {
        if (!p.on) return
        const live = grow(p, dt, 0.15)
        const a = facing + Math.PI + p.roll * 0.55
        const r = 0.65 + Math.abs(p.roll) * 0.25
        p.node.position.set(pole.x + Math.sin(a) * r, -p.size * 0.12, pole.z + Math.cos(a) * r)
        p.node.rotation.set(0.35, a, 0)
        p.inner.rotation.set(0, FACE.sword, 0)
        if (!live) swords.hide(p)
        else alive = true
      })
      // o brasão acende no pano, de pé, de frente para o alvo
      const bh = H() * 1.45
      if (slammed && ph < TEAR + 0.35) {
        const cu = clamp01((ph - SLAM - 0.05) / 0.3)
        const cOut = clamp01((ph - TEAR) / 0.3)
        if (!crest.mesh.isEnabled()) crest.mesh.setEnabled(true)
        crest.mesh.position.set(pole.x + fwdX() * 0.12, bh * 0.62, pole.z + fwdZ() * 0.12)
        crest.mesh.rotation.set(0, facing, t * 0.8)
        crest.mesh.scaling.setAll(bh * 0.42 * (0.4 + 0.6 * backOut(cu)) * (1 + cOut * 0.8))
        crest.m.set(t, cu, (0.85 + 0.15 * Math.sin(t * 14)) * (1 - cOut), cOut)
      } else crest.mesh.setEnabled(false)
      if (ground.mesh.isEnabled()) {
        const gu = clamp01((ph - SLAM) / 0.3)
        const gOut = clamp01((ph - 2.0) / 0.6)
        ground.mesh.scaling.setAll(H() * (0.8 + 1.0 * ease(gu)))
        ground.m.set(t, gu, 0.6 * (1 - gOut), gOut)
        if (gOut >= 1) ground.mesh.setEnabled(false)
        else alive = true
      }
      // o pano rasga: o leão sai de dentro do estandarte
      if (!torn && ph >= TEAR) {
        torn = true
        const g = lions.take()
        g.size = H() * 1.45
        g.hold = BITE + 0.3 - TEAR
        g.node.scaling.setAll(0.001)
        tmp.set(pole.x, bh * 0.6, pole.z)
        embers.fire(tmp, 60)
        ash.fire(tmp, 24)
        fog.fire(tmp.set(pole.x, 0.4, pole.z), 8)
        gusts.fire(pole.x, pole.z, 4.5)
        ctx.shake(0.3)
        for (const tr of tracks) tr.mesh.setEnabled(true)
      }
      for (const p of lions.items) {
        if (!p.on) continue
        const live = grow(p, dt, 0.3)
        lionAt(ph, tmp)
        const rear = ph >= ARRIVE && ph < BITE ? Math.sin(Math.PI * clamp01((ph - ARRIVE) / (BITE - ARRIVE))) : 0
        p.node.position.set(tmp.x, tmp.y, tmp.z)
        // de cara para o alvo; no rugido empina (cabeça para trás); no galope cabeceia
        const gallop = ph < ARRIVE ? Math.sin((ph - TEAR) * 22) * 0.08 : 0
        const lunge = ph >= BITE ? 0.35 * Math.sin(Math.PI * clamp01((ph - BITE) / 0.25)) : 0
        p.node.rotation.set(-rear * 0.28 + gallop + lunge, facing, 0)
        p.inner.rotation.set(0, FACE.lion, 0)
        mouth.set(tmp.x + fwdX() * p.node.scaling.y * 0.35, tmp.y + p.node.scaling.y * 0.45, tmp.z + fwdZ() * p.node.scaling.y * 0.35)
        puff -= dt
        if (puff <= 0 && p.out === 0) {
          puff = 0.04
          embers.one(tmp.set(p.node.position.x, 0.2, p.node.position.z), 3, Math.floor(t * 9))
          if (ph < ARRIVE) fog.fire(tmp, 1)
        }
        if (!live) lions.hide(p)
        else alive = true
      }
      // o rastro de fogo da carga, do mastro até onde o leão está
      if (torn && tracks[0].mesh.isEnabled()) {
        lionAt(Math.min(ph, ARRIVE), tmp)
        const len = Math.max(0.1, Math.hypot(tmp.x - pole.x, tmp.z - pole.z))
        const tOut = clamp01((ph - ARRIVE - 0.3) / 0.6)
        tracks.forEach((tr, i) => {
          tr.mesh.position.set(pole.x, 0.04 + i * 0.02, pole.z)
          tr.mesh.rotation.set(0, facing, 0)
          tr.mesh.scaling.set(H() * 0.6, 1, len)
          tr.m.set(t, 1, 0.8 * (1 - tOut), tOut, 1.05, 0)
          if (tOut >= 1) tr.mesh.setEnabled(false)
        })
        alive = true
      }
      // o rugido: tranco, onda grande
      if (!roared && ph >= ROAR) {
        roared = true
        wave()
        embers.fire(mouth, 40)
        gusts.fire(at.x, at.z, 6)
        ctx.shake(0.45)
        ctx.hitStop(0.07)
      }
      // o bote: morde atravessando
      if (!bit && ph >= BITE + 0.1) {
        bit = true
        tmp.set(at.x, H() * 0.6, at.z)
        embers.fire(tmp, 70)
        ash.fire(tmp, 30)
        fog.fire(tmp.set(at.x, 0.3, at.z), 10)
        gusts.fire(at.x, at.z, 7)
        ctx.shake(0.42)
        ctx.hitStop(0.08)
      }
      // nas parcelas do dano: uma onda do rugido sai da boca e bate nele (enquanto o leão está lá), brasas nele
      if (boom) {
        const u = ph - BOOM
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          if (lions.any() && ph >= ARRIVE - 0.1 && burstN % 2 === 0) wave()
          const a = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(a) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(a) * r)
          embers.one(tmp, 12, burstN)
          embers.one(tmp, 5, burstN + 1)
          burstN++
        }
      }
      for (const w of waves) {
        if (w.t < 0) continue
        w.t += dt
        const u = clamp01(w.t / 0.35)
        const x = w.from.x + (at.x - w.from.x) * u
        const z = w.from.z + (at.z - w.from.z) * u
        w.p.mesh.position.set(x, w.from.y + (H() * 0.6 - w.from.y) * u, z)
        w.p.mesh.rotation.set(0, facing, 0)
        w.p.mesh.scaling.setAll(H() * (0.5 + 1.3 * u))
        w.p.m.set(t, 0.2 + 0.8 * u, 0.95 * (1 - u * u), u * 0.6)
        if (u >= 1) {
          w.p.mesh.setEnabled(false)
          w.t = -1
        } else alive = true
      }
      if (gusts.step(t, dt)) alive = true
      banners.tick(t, 1.1 + 0.3 * Math.sin(t * 6))
      lions.tick(t, 1.35 + 0.4 * Math.sin(t * 5))
      swords.tick(t, 1.0 + 0.3 * Math.sin(t * 8))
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
      crest.mesh.setEnabled(false)
      ground.mesh.setEnabled(false)
      for (const tr of tracks) tr.mesh.setEnabled(false)
      for (const w of waves) {
        w.t = -1
        w.p.mesh.setEnabled(false)
      }
      banners.stop()
      lions.stop()
      swords.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      banners.dispose()
      lions.dispose()
      swords.dispose()
      k.dispose()
    },
  }
}

/** Ficha do Varkos: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function varkosKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: varkosSlash }
  if (s.dash) s.dash = { ...s.dash, fx: varkosDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: varkosShield }
  if (s.ult) s.ult = { ...s.ult, fx: varkosUlt, own: { camera: ULT_CAMERA }, body: { clip: "XSmash", from: 0.18, to: 0.72 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_rays", "zp_spark", "fx_ripple"])] }
}

/** O deus Varkos (registry.ts tira o "_jovem"): jovem e adulto. */
export const VARKOS_SHOW_BODIES = ["varkos"]
