// features/meu-mundo/laminas/combat-av/kits/iris.ts — Show na luta da deusa IRIS (jovem e adulta).
//
// Ordem do Alex (17/12): os deuses sem pedir aprovação — Morkhan → Aurion → Kragor → Maru → Iris → os demais (a
// Zephyra tem ficha à mão e fica para o fim). Identidade (signatures.ts iris: família prisma, garras nas costas, golpe
// em chuva, sobem cristais; nomes "Prisma das Cores", "Flecha Espectral", "Passo Camaleão", "Véu Prismático"): peças
// próprias do Tripo (nº 108–112) de cristal violeta com vidro rosa e amarelo — a flecha de cristal, a garra curva, o
// vitral gótico, o camaleão-deus e o prisma de pontas de ouro. Movimento próprio: um raio de luz desce do céu e se
// PARTE em três cores (violeta, rosa, amarelo) e, onde as cores caem, a peça se MATERIALIZA no ar girando, refratada
// (tremendo de lado como o camaleão que aparece), e assenta (a Maru sobe da água; o Kragor sobe da fenda; o Aurion
// cai do céu; o Morkhan rompe do chão). Arco-íris contido: nenhuma cor soma em branco. Motor comum em show-motor.ts.
// Deuses diferentes (18/12, Alex: "cada um com uma particularidade"): coreografia só dela — o camaleão se MONTA no
// ar de cacos que vêm de toda parte e se estilhaça sobre o alvo, giroscópio de triângulos de pé, câmera em volta do
// alvo; leque de flechas nas costas no Corte; prismas que disparam raios atrasados na Investida; carrossel de vitrais.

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
  arrow: `${SHOW_TRIPO}iris-flecha-987199.glb`,
  claw: `${SHOW_TRIPO}iris-garra-cf26f5.glb`,
  pane: `${SHOW_TRIPO}iris-vitral-0d0bf3.glb`,
  chameleon: `${SHOW_TRIPO}iris-camaleao-dbdf98.glb`,
  prism: `${SHOW_TRIPO}iris-prisma-4e3218.glb`,
}

// iris.pal: #1a0830 #7a3dff #ff6bd6 #ffe066 #ffffff — as três cores do prisma; o topo de cada rampa fica saturado
const VIOLET: Ramp = ["#12052a", "#6a2fe0", "#b48cff"]
const PINK: Ramp = ["#1e0420", "#c2329a", "#ff8ad8"]
const GOLD: Ramp = ["#1c1004", "#b88208", "#ffcf4a"]
const RIM: Ramp = ["#160628", "#9a4dff", "#df9cff"]
const SPECTRUM = [VIOLET, PINK, GOLD]
const MIST: Tone = { grain: "zp_spark", hi: "#d59cff", lo: "#2a0c40", smokeHi: "#3a2050", smokeLo: "#0e0618" }

/**
 * Para onde cada peça "olha" no arquivo (giro no `inner`, em volta do eixo vertical): somado ao yaw do nó. Conferido
 * pelas 4 vistas no Blender: a garra é um crescente no plano Y-Z com o gancho para +Z (0 = o gancho vai para o
 * alvo); o vitral é uma chapa com o desenho em ±X (+π/2 = de frente para fora); o camaleão tem o rosto em +X (+π/2,
 * como o leviatã da Maru). A flecha foi endireitada no Blender: ponta para BAIXO (−Y).
 */
const FACE = { claw: 0, pane: Math.PI / 2, chameleon: Math.PI / 2 }

const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** De onde sai o golpe: a mão (o jogo dá a cada quadro) ou à frente do peito. */
function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.7, from.z + Math.cos(facing) * 0.5)
}
/** Lascas de luz nas três cores do prisma (uma Burst por cor; `fire` sorteia). */
class Chips {
  private readonly b: Burst[]
  constructor(k: Kit, name: string, cap = 60, big = 1) {
    const cols: [string, string][] = [["#b48cff", "#1a0830"], ["#ff8ad8", "#2a0424"], ["#ffcf4a", "#2a1804"]]
    this.b = cols.map(([from, to], i) => k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}-${i}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from, to, size: [0.05 * big, 0.16 * big], life: [0.45, 1.0], speed: [2.0, 5.5], gravity: -6, up: true, spin: 4, stretch: true })))
  }
  fire(at: Vector3, n: number) {
    const each = Math.max(1, Math.round(n / 3))
    for (const b of this.b) b.fire(at, each)
  }
  one(at: Vector3, n: number, i: number) {
    this.b[i % 3].fire(at, n)
  }
}
/** Poeira de luz subindo devagar (violeta). */
function motes(k: Kit, name: string, cap = 60) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: "#c9a2ff", to: "#1a0830", size: [0.04, 0.11], life: [1.0, 2.0], speed: [0.3, 1.0], gravity: 1.0, up: true, spin: 3 }))
}
/** Selo no chão (girando). */
function sigilFloor(k: Kit, name: string, px = 512, ramp: Ramp = VIOLET, id: SigilId = "triangles") {
  const tex = sigilTex(k.ctx.scene, `${k.root.name}-${name}-tex`, k.ctx.tier === "low" ? px / 2 : px, id)
  k.texs.push(tex)
  return k.part(quadMesh(k.ctx.scene, `${k.root.name}-${name}`, 1), "radial", ramp, { tex, noise: 0.2, gain: 0.95, ring: 0.04 }, null)
}

/**
 * A luz que se parte (o movimento da Iris): um raio desce de um ponto no céu e se abre em três feixes (violeta, rosa,
 * amarelo) que caem em volta do lugar onde a peça vai aparecer. `fire(x, z, alto, raio, giro)`; `step` devolve true
 * enquanto algum feixe está aceso. Faixas finas → grossas (o padrão dos arcos).
 */
class Refraction {
  private readonly sets: { beams: ReturnType<Kit["part"]>[]; t: number; ox: number; oy: number; oz: number; r: number; turn: number }[]
  private i = 0
  constructor(k: Kit, tag: string, n: number) {
    this.sets = Array.from({ length: n }, (_, s) => ({
      beams: SPECTRUM.map((ramp, c) => {
        const p = k.part(taperStrip(k.ctx.scene, `${tag}-${s}-${c}`, 0.015, 0.22), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [2, 1], noise: 0.4, taper: 0.06, gain: 0.8 }, null)
        p.mesh.setEnabled(false)
        return p
      }),
      t: -1,
      ox: 0,
      oy: 0,
      oz: 0,
      r: 1,
      turn: 0,
    }))
  }
  fire(x: number, z: number, high: number, r: number, turn: number) {
    const s = this.sets[this.i++ % this.sets.length]
    s.t = 0
    s.ox = x
    s.oy = high
    s.oz = z
    s.r = r
    s.turn = turn
    s.beams.forEach((b, c) => {
      const a = turn + (c / 3) * Math.PI * 2
      const tx = x + Math.sin(a) * r
      const tz = z + Math.cos(a) * r
      const horiz = Math.hypot(tx - x, tz - z)
      const len = Math.hypot(horiz, high)
      b.mesh.position.set(x, high, z)
      b.mesh.rotation.set(Math.atan2(high, horiz), Math.atan2(tx - x, tz - z), 0)
      b.mesh.scaling.set(1, 1, len)
      b.mesh.setEnabled(true)
    })
  }
  step(t: number, dt: number) {
    let alive = false
    for (const s of this.sets) {
      if (s.t < 0) continue
      s.t += dt
      const fade = clamp01((s.t - 0.45) / 0.6)
      s.beams.forEach((b, c) => {
        const u = s.t - c * 0.04
        b.m.set(t, clamp01(u / 0.2), u < 0 ? 0 : 0.75 * (1 - fade), fade, clamp01(u / 0.18) * 1.05, 0)
      })
      if (fade >= 1) {
        for (const b of s.beams) b.mesh.setEnabled(false)
        s.t = -1
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const s of this.sets) {
      s.t = -1
      for (const b of s.beams) b.mesh.setEnabled(false)
    }
  }
}

/**
 * A peça se materializa no ar: aparece em `lift` (fração da altura) girando em volta do eixo vertical e tremendo de
 * lado (as cores ainda separadas), desacelera e assenta em `rise` s; depois flutua de leve. `lean` = inclinação do
 * topo para o yaw do nó; `face` = giro do arquivo (no inner). Devolve true no quadro em que termina de assentar.
 */
function refract(p: Piece, dt: number, rise: number, face: number, lean = 0, lift = 0.15, turns = 1) {
  const was = p.t - dt
  const u = ease(clamp01(p.t / rise))
  const shim = (1 - u) * 0.35 * p.size * Math.sin(p.t * 47 + p.seed * 9)
  const bob = Math.sin(p.t * 2.0 + p.seed * 6) * 0.04 * p.size
  const side = p.yaw + Math.PI / 2
  p.node.position.set(p.base.x + Math.sin(side) * shim, p.size * lift + bob, p.base.z + Math.cos(side) * shim)
  p.node.rotation.set(lean, p.yaw, 0)
  p.inner.rotation.y = face + (1 - u) * Math.PI * 2 * turns
  return was < rise && p.t >= rise
}

/**
 * Põe uma peça de ponta (a flecha: ponta para −Y no arquivo) com o MEIO em (cx,cy,cz) e a ponta na direção (dx,dy,dz).
 * O nó gira (pitch, yaw) e o inner deita a flecha (ponta → +Z do nó); o meio da peça fica 0,5×escala acima do nó,
 * então o nó recua esse tanto já girado.
 */
function aimAt(p: Piece, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, spin = 0) {
  const pitch = Math.atan2(-dy, Math.hypot(dx, dz))
  const yaw = Math.atan2(dx, dz)
  const h = 0.5 * p.node.scaling.y
  p.node.rotation.set(pitch, yaw, 0)
  p.node.position.set(cx - h * Math.sin(pitch) * Math.sin(yaw), cy - h * Math.cos(pitch), cz - h * Math.sin(pitch) * Math.cos(yaw))
  p.inner.rotation.set(-Math.PI / 2, 0, spin)
}

// ─────────────────────────── CORTE: Flecha Espectral ───────────────────────────
// Deuses diferentes (18/12, Alex): o Corte da Iris é um LEQUE. Da mão saem dois arcos e a flecha de cristal voa na linha
// do golpe (rastro de três cores). Enquanto ela voa, sete flechas se materializam nas COSTAS da Iris, abertas em arco
// por cima dos ombros (uma cauda de pavão de vidro), pontas para fora. No impacto elas disparam uma a uma, cada uma numa
// curva larga para o seu lado (sobe e abre), e CONVERGEM no alvo, cravando; a última acende o selo de triângulos no chão.

const NF = 7

function irisSlash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-slash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const arcs = [0, 1].map((i) => k.part(taperArc(scene, `av-irs-arc-${i}`, 1.9 + i * 0.45, 2.7, 0.03, 0.75 + i * 0.12), "ribbon", i ? PINK : VIOLET, { tex: k.tex("fx_rays", true), scroll: [-1.6, 0], noise: 0.45, taper: 0.06, gain: 0.9 }, null))
  const trails = SPECTRUM.map((ramp, i) => k.part(taperStrip(scene, `av-irs-trail-${i}`, 0.015, 0.4), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-3, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.8 }, null))
  const flyer = new Solids(k, URL.arrow, 1, "av-irs-sfly", { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.2] })
  const fan = new Solids(k, URL.arrow, NF, "av-irs-sfan", { rim: RIM, rimGain: 1.1, grain: "zp_spark", vein: [1.3, 2.5] })
  const floor = sigilFloor(k, "sfloor", 512, VIOLET, "triangles")
  const light = new Refraction(k, "av-irs-sref", 2)
  const fog = smoke(k, "fog", 22, 1.0, MIST)
  const chips = new Chips(k, "chips", 70)
  const haze = motes(k, "motes", 40)
  const gusts = new Gusts(k, "av-irs-sgust", RIM, MIST, 5)
  const start = new Vector3()
  const head = new Vector3()
  const hit = new Vector3()
  const tmp = new Vector3()
  const castHand = new Vector3()
  const feet = new Vector3()
  const anchor = new Vector3()
  // a curva de cada flecha do leque: sai (p0), abre para o lado (p1), crava (p2)
  const p0 = Array.from({ length: NF }, () => new Vector3())
  const p1 = Array.from({ length: NF }, () => new Vector3())
  const p2 = Array.from({ length: NF }, () => new Vector3())
  const tan = Array.from({ length: NF }, () => new Vector3(0, 0, 1))
  const go = new Array<number>(NF).fill(-1)
  const stuck = new Array<boolean>(NF).fill(false)
  let fly: Piece | null = null
  let castAt = -9
  let yaw = 0
  let t = 0
  let arcT = -1
  let trailT = -1
  let floorT = -1
  let fanT = -1
  let launch = -1
  let hits = 0
  let flying = false
  let puff = 0

  const placeTrail = () => {
    const len = Math.max(0.05, Math.hypot(head.x - start.x, head.z - start.z))
    trails.forEach((p, i) => {
      p.mesh.position.set(start.x, Math.max(0.6, start.y * 0.9) + (i - 1) * 0.12, start.z)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
  }
  /** onde a flecha i fica no leque (o arco atrás dos ombros) e para onde aponta */
  const fanSlot = (i: number, open: number, out: Vector3, dir: Vector3) => {
    const s = (i / (NF - 1)) * 2 - 1
    const phi = s * 1.3
    const rx = Math.cos(yaw)
    const rz = -Math.sin(yaw)
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    const R = H() * 0.62 * (0.25 + 0.75 * open)
    const sx = Math.sin(phi)
    const cy = Math.cos(phi)
    out.set(anchor.x + rx * sx * R, H() * 0.6 + cy * R, anchor.z + rz * sx * R)
    dir.set(rx * sx - fx * 0.3, cy, rz * sx - fz * 0.3)
  }

  return {
    ready: Promise.all([flyer.ready, fan.ready]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        feet.copyFrom(a.at)
        castAt = t
        if (a.hand) castHand.copyFrom(a.hand)
        return
      }
      if (m === "spawn") {
        yaw = a.facing
        const recent = t - castAt < 1.2
        if (recent && castHand.lengthSquared() > 0) start.copyFrom(castHand)
        else handOf(ctx, a.at, yaw, start)
        head.copyFrom(a.at)
        if (recent) anchor.set(feet.x, 0, feet.z)
        else anchor.set(a.at.x - Math.sin(yaw) * 0.5, 0, a.at.z - Math.cos(yaw) * 0.5)
        anchor.x -= Math.sin(yaw) * 0.3
        anchor.z -= Math.cos(yaw) * 0.3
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
        chips.fire(start, 12)
        // o leque nasce nas costas dela, abrindo do meio para fora
        fanT = 0
        launch = -1
        hits = 0
        fan.items.forEach((q, i) => {
          fan.use(q)
          q.size = H() * 0.62
          q.hold = -1
          q.t = -Math.abs(i - (NF - 1) / 2) * 0.03
          q.node.scaling.setAll(0.001)
          go[i] = -1
          stuck[i] = false
        })
        light.fire(anchor.x, anchor.z, H() * 3.0, 0.6, yaw)
        haze.fire(tmp.set(anchor.x, H() * 0.9, anchor.z), 10)
      } else if (m === "impact" || m === "end") {
        if (!flying) return
        flying = false
        trailT = Math.max(trailT, 0.0001)
        hit.set(a.at.x, 0, a.at.z)
        if (fly) {
          flyer.hide(fly)
          fly = null
        }
        chips.fire(tmp.set(hit.x, 0.9, hit.z), 18)
        gusts.fire(hit.x, hit.z, 2.4)
        ctx.shake(0.12)
        // dispara o leque (se ainda está nas costas)
        if (fanT >= 0) launch = 0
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
      // a flecha da mão voa de ponta para a frente na linha do golpe
      for (const p of flyer.items) {
        if (!p.on || p !== fly) continue
        p.t += dt
        const s = Math.min(1, p.t / 0.1) * p.size
        p.node.scaling.set(s, s, s)
        p.node.position.set(head.x, Math.max(0.6, head.y) - p.size * 0.5, head.z)
        p.node.rotation.set(0, yaw, 0)
        p.inner.rotation.set(-Math.PI / 2, 0, 0)
        puff -= dt
        if (puff <= 0) {
          puff = 0.04
          chips.fire(tmp.copyFrom(head), 3)
        }
        alive = true
      }
      // o leque: abre nas costas; no impacto, uma a uma (das pontas para o meio) faz a curva e crava no alvo
      if (fanT >= 0) {
        fanT += dt
        if (launch >= 0) launch += dt
        const open = ease(clamp01(fanT / 0.35))
        const order = [0, 6, 1, 5, 2, 4, 3]
        fan.items.forEach((p, i) => {
          if (!p.on) return
          const live = grow(p, dt, 0.16, (q) => chips.one(tmp.set(q.node.position.x, q.node.position.y + 0.3, q.node.position.z), 6, i))
          if (go[i] < 0) {
            fanSlot(i, open, tmp, tan[i])
            const sway = Math.sin(t * 3 + i) * 0.04
            aimAt(p, tmp.x, tmp.y + sway, tmp.z, tan[i].x, tan[i].y, tan[i].z, (1 - open) * p.t * 10)
            if (p.t > 0 && p.t - dt <= 0) chips.one(tmp, 5, i)
            if (launch >= 0 && launch >= order.indexOf(i) * 0.06) {
              go[i] = 0
              p0[i].copyFrom(tmp)
              const out = tan[i]
              p1[i].set(tmp.x + out.x * 2.4, tmp.y + 1.2 + out.y * 1.2, tmp.z + out.z * 2.4)
              const spread = ((i / (NF - 1)) * 2 - 1) * 0.35
              p2[i].set(hit.x + Math.cos(yaw) * spread, H() * (0.45 + (i % 3) * 0.12), hit.z - Math.sin(yaw) * spread)
              chips.one(p0[i], 6, i)
            }
          } else if (!stuck[i]) {
            go[i] += dt
            const u = clamp01(go[i] / 0.42)
            const v = u * u * (2 - u)
            const a0 = (1 - v) * (1 - v)
            const a1 = 2 * (1 - v) * v
            const a2 = v * v
            tmp.set(a0 * p0[i].x + a1 * p1[i].x + a2 * p2[i].x, a0 * p0[i].y + a1 * p1[i].y + a2 * p2[i].y, a0 * p0[i].z + a1 * p1[i].z + a2 * p2[i].z)
            tan[i].set(2 * (1 - v) * (p1[i].x - p0[i].x) + 2 * v * (p2[i].x - p1[i].x), 2 * (1 - v) * (p1[i].y - p0[i].y) + 2 * v * (p2[i].y - p1[i].y), 2 * (1 - v) * (p1[i].z - p0[i].z) + 2 * v * (p2[i].z - p1[i].z))
            aimAt(p, tmp.x, tmp.y, tmp.z, tan[i].x, tan[i].y, tan[i].z, go[i] * 14)
            if (Math.random() < 0.5) chips.one(tmp, 1, i)
            if (u >= 1) {
              stuck[i] = true
              p.hold = Math.max(0, p.t - 0.16) + 0.35
              hits++
              chips.one(p2[i], 14, i)
              chips.one(p2[i], 5, i + 1)
              gusts.fire(p2[i].x, p2[i].z, 1.6)
              ctx.shake(0.07)
              if (hits >= NF) {
                floorT = 0
                floor.mesh.setEnabled(true)
                floor.mesh.position.set(hit.x, 0.055, hit.z)
                chips.fire(tmp.set(hit.x, H() * 0.7, hit.z), 40)
                haze.fire(tmp.set(hit.x, H() * 0.9, hit.z), 16)
                fog.fire(tmp.set(hit.x, 0.3, hit.z), 6)
                gusts.fire(hit.x, hit.z, 4.2)
                light.fire(hit.x, hit.z, H() * 3.2, 1.0, yaw)
                ctx.shake(0.24)
                ctx.hitStop(0.05)
              }
            }
          } else {
            // cravada: fica onde parou, tremendo, e encolhe
            const q = Math.sin(t * 60 + i) * 0.015 * (1 - p.out)
            aimAt(p, p2[i].x + q, p2[i].y, p2[i].z, tan[i].x, tan[i].y, tan[i].z, 0)
          }
          if (!live) fan.hide(p)
          else alive = true
        })
        // sem impacto (golpe cortado): o leque se apaga nas costas depois de um tempo
        if (launch < 0 && fanT > 2.5) for (const p of fan.items) if (p.on && p.hold < 0) p.hold = Math.max(0, p.t - 0.16)
        if (!fan.any()) fanT = -1
        else alive = true
      }
      if (floorT >= 0) {
        floorT += dt
        const out = clamp01((floorT - 1.4) / 0.6)
        floor.mesh.scaling.setAll(H() * (1.0 + 1.4 * ease(clamp01(floorT / 0.35))))
        floor.mesh.rotation.y += dt * 0.8
        floor.m.set(t, clamp01(floorT / 0.3), 0.6 * (1 - out), out)
        if (out >= 1) {
          floor.mesh.setEnabled(false)
          floorT = -1
        } else alive = true
      }
      if (light.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      flyer.tick(t, 1.1 + 0.3 * Math.sin(t * 8))
      fan.tick(t, 1.1 + 0.35 * Math.sin(t * 9))
      return alive
    },
    stop() {
      flying = false
      fly = null
      arcT = trailT = floorT = fanT = launch = -1
      floor.mesh.setEnabled(false)
      for (const p of trails) p.mesh.setEnabled(false)
      flyer.stop()
      fan.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      flyer.dispose()
      fan.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── INVESTIDA: Passo Camaleão ───────────────────────────
// Deuses diferentes (18/12): enquanto ela arranca, PRISMAS se materializam no ar pelo caminho (lados alternados),
// girando e tremendo, com um rastro de três cores no chão. Na chegada cada prisma, na ordem em que foi deixado (o mais
// antigo primeiro), ATRASADO, dispara um raio de luz (violeta, rosa, amarelo) até o adversário, no ritmo do dano em
// parcelas (drip), e se desfaz em lascas.

function irisDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const NV = 5
  const path = new Solids(k, URL.prism, NV, "av-irs-dpath", { rim: RIM, rimGain: 0.8, grain: "zp_spark", vein: [1.2, 2.2] })
  const trails = SPECTRUM.map((ramp, i) => k.part(taperStrip(scene, `av-irs-dtrail-${i}`, 0.02, 0.5), "ribbon", ramp, { tex: k.tex("fx_rays", true), scroll: [-2.5, 0], tile: [3, 1], noise: 0.5, taper: 0.06, gain: 0.85 }, null))
  // um raio = duas fitas cruzadas (lê de qualquer lado)
  const rays = Array.from({ length: NV }, (_, i) => [0, 1].map((c) => {
    const p = k.part(taperStrip(scene, `av-irs-dray-${i}-${c}`, 0.1, 0.42), "ribbon", SPECTRUM[i % 3], { tex: k.tex("fx_rays", true), scroll: [-6, 0], tile: [2, 1], noise: 0.3, taper: 0.04, gain: 1.5, twoSided: true }, null)
    p.mesh.setEnabled(false)
    return p
  }))
  const rayT = new Array<number>(NV).fill(-1)
  const gusts = new Gusts(k, "av-irs-dgust", RIM, MIST, 8)
  const chips = new Chips(k, "chips", 90)
  const fog = smoke(k, "fog", 26, 1, MIST)
  const haze = motes(k, "motes", 40)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const tmp = new Vector3()
  const order: Piece[] = []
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
      const off = (i - 1) * 0.35
      p.mesh.position.set(start.x + Math.cos(yaw) * off, 0.04 + i * 0.004, start.z - Math.sin(yaw) * off)
      p.mesh.rotation.set(0, yaw, 0)
      p.mesh.scaling.set(1, 1, len)
    })
    while (dropped < NV && len > 0.3 + dropped * 0.9) {
      const d = 0.3 + dropped * 0.9
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      plant(start.x + fx * d + fz * side * 1.5, start.z + fz * d - fx * side * 1.5, side)
      side = -side
    }
  }

  const plant = (x: number, z: number, s: number) => {
    const p = path.take()
    p.base.set(x, 0, z)
    p.size = H() * 0.3
    p.hold = -1
    p.t = 0
    p.roll = s
    p.yaw = yaw
    p.node.scaling.setAll(0.001)
    order.push(p)
    dropped++
  }

  /** o prisma n dispara o raio até ele e se desfaz */
  const beam = (n: number) => {
    const p = order[n]
    if (!p || !p.on) return
    const sx = p.node.position.x
    const sy = p.node.position.y + p.node.scaling.y * 0.5
    const sz = p.node.position.z
    const tx = foe.x
    const ty = H() * 0.7
    const tz = foe.z
    const dx = tx - sx
    const dy = ty - sy
    const dz = tz - sz
    const horiz = Math.hypot(dx, dz)
    const len = Math.hypot(horiz, dy)
    rays[n].forEach((r, c) => {
      r.mesh.position.set(sx, sy, sz)
      r.mesh.rotation.set(Math.atan2(-dy, horiz), Math.atan2(dx, dz), c ? Math.PI / 2 : 0)
      r.mesh.scaling.set(1, 1, len)
      r.mesh.setEnabled(true)
    })
    rayT[n] = 0
    p.hold = Math.max(0, p.t - 0.12) + 0.12
    chips.one(tmp.set(sx, sy, sz), 14, n)
    chips.one(tmp.set(tx, ty, tz), 16, n)
    chips.one(tmp, 6, n + 1)
    haze.fire(tmp, 4)
    gusts.fire(tx, tz, 2.0)
    ctx.shake(0.1)
  }

  return {
    ready: path.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        fadeT = -1
        volley = -1
        t = 0
        dropped = 0
        order.length = 0
        side = 1
        yaw = a.facing
        foeOn = !!a.aim
        if (a.aim) foe.copyFrom(a.aim)
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        for (const p of trails) p.mesh.setEnabled(true)
        gusts.fire(a.at.x, a.at.z, 3.2)
        chips.fire(tmp.set(a.at.x, 0.6, a.at.z), 15)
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
        if (foeOn && order.length) {
          volley = 0
          volleyN = 0
        } else for (const p of path.items) if (p.on) p.hold = p.t + 0.3
        chips.fire(tmp.set(at.x, 0.9, at.z), 18)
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
          chips.fire(tmp.set(at.x, 0.4, at.z), 3)
        }
        alive = true
      } else if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.2)
        for (const p of trails) p.m.set(t, 1, 0.8 * (1 - u * 0.5), u, 1.05, 0)
        if (u >= 1 && !path.any()) {
          for (const p of trails) p.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      // os raios: esperam (o drip começa a 0,75 s) e saem um a cada 0,12 s, do prisma mais antigo para o mais novo
      if (volley >= 0) {
        volley += dt
        while (volleyN < order.length && volley >= 0.72 + volleyN * 0.12) beam(volleyN++)
        if (volleyN >= order.length) volley = -1
        alive = true
      }
      rays.forEach((pair, n) => {
        if (rayT[n] < 0) return
        rayT[n] += dt
        const u = rayT[n]
        const fade = clamp01((u - 0.22) / 0.3)
        for (const r of pair) r.m.set(t, clamp01(u / 0.05), 0.95 * (1 - fade), fade, clamp01(u / 0.05) * 1.05, 0)
        if (fade >= 1) {
          for (const r of pair) r.mesh.setEnabled(false)
          rayT[n] = -1
        } else alive = true
      })
      if (gusts.step(t, dt)) alive = true
      // prismas do caminho: materializam girando no ar e flutuam; carregam (pulsam) antes de disparar
      path.items.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.12, (q) => chips.fire(tmp.set(q.node.position.x, q.size * 2.6, q.node.position.z), 14))
        if (refract(p, dt, 0.3, 0, 0.25 * p.roll, 2.2, 1.5)) {
          chips.one(tmp.set(p.base.x, p.size * 2.6, p.base.z), 10, i)
          gusts.fire(p.base.x, p.base.z, 1.8)
        }
        p.inner.rotation.y += p.t * (volley >= 0 ? 6 : 2.5)
        if (volley >= 0 && p.out === 0) {
          const s = p.node.scaling.x * (1 + 0.08 * Math.sin(t * 30 + i))
          p.node.scaling.setAll(s)
        }
        if (p.out === 0 && Math.random() < 0.12) chips.one(tmp.set(p.base.x, p.size * 2.6, p.base.z), 1, i + Math.floor(t * 6))
        if (!live) path.hide(p)
        else alive = true
      })
      path.tick(t, 0.8 + 0.25 * Math.sin(t * 7) + (volley >= 0 ? 0.5 : 0))
      return alive
    },
    stop() {
      on = false
      fadeT = volley = -1
      for (const p of trails) p.mesh.setEnabled(false)
      rays.forEach((pair, n) => {
        rayT[n] = -1
        for (const r of pair) r.mesh.setEnabled(false)
      })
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

// ─────────────────────────── ESCUDO: Véu Prismático ───────────────────────────
// Deuses diferentes (18/12): um CARROSSEL de vitrais. A luz desce sobre ela e se parte; seis vitrais góticos de vidro
// translúcido entram em espiral de longe e fecham uma roda completa em volta dela, de frente para fora, girando RÁPIDO
// (desacelera até um giro firme); selo de triângulos no chão. Golpe recebido: o carrossel acelera, os vitrais tremem e
// soltam lascas coloridas. No fim o carrossel abre para fora e se apaga.

function irisShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-shield")
  const H = () => heightOf(ctx)
  const NS = 6
  const panes = new Solids(k, URL.pane, NS, "av-irs-hpane", { rim: RIM, rimGain: 0.9, grain: "zp_spark", vein: [1.0, 1.8], ghost: 0.62 })
  const floor = sigilFloor(k, "hfloor", 512, VIOLET, "triangles")
  const light = new Refraction(k, "av-irs-href", 1)
  const fog = smoke(k, "fog", 20, 1, MIST)
  const chips = new Chips(k, "chips", 60)
  const haze = motes(k, "motes", 60)
  const gusts = new Gusts(k, "av-irs-hgust", RIM, MIST, 2)
  const at = new Vector3()
  const tmp = new Vector3()
  let facing = 0
  let t = 0
  let upT = -1
  let endT = -1
  let flash = 0
  let moteT = 0
  let spin = 0
  let whir = 0

  return {
    ready: panes.ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        at.copyFrom(a.at)
        upT = 0
        endT = -1
        spin = 0
        panes.items.forEach((p, i) => {
          panes.use(p)
          p.size = H() * 0.78
          p.hold = -1
          p.t = -i * 0.05
          p.node.scaling.setAll(0.001)
        })
        floor.mesh.setEnabled(true)
        floor.mesh.position.set(at.x, 0.05, at.z)
        light.fire(at.x, at.z, H() * 3.4, 1.3, facing)
        fog.fire(tmp.set(at.x, 0.2, at.z), 8)
        chips.fire(tmp.set(at.x, 1.0, at.z), 24)
        gusts.fire(at.x, at.z, 4.4)
        ctx.shake(0.12)
      } else if (m === "hit") {
        flash = 1
        chips.fire(a.at, 18)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
        panes.items.forEach((p, i) => (p.hold = Math.max(0, p.t - 0.25) + 0.45 + i * 0.03))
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
      flash = Math.max(0, flash - dt * 2.5)
      moteT -= dt
      let alive = false
      // velocidade do carrossel: entra muito rápido, firma em ~2,6 rad/s; o golpe acelera; no fim dispara para fora
      const w = 2.6 + 7 * Math.max(0, 1 - upT / 0.8) + flash * 6 + (endT >= 0 ? endT * 9 : 0)
      spin += dt * w
      const R = 1.25 * (1 + 1.2 * (1 - ease(clamp01(upT / 0.55)))) * (1 + (endT >= 0 ? ease(clamp01(endT / 0.6)) * 0.9 : 0))
      panes.items.forEach((p, i) => {
        if (!p.on) return
        const first = p.t <= 0
        const live = grow(p, dt, 0.25, (q) => chips.one(tmp.set(q.node.position.x, H() * 0.6, q.node.position.z), 10, i))
        const ang = facing + (i / NS) * Math.PI * 2 + spin
        const x = at.x + Math.sin(ang) * R
        const z = at.z + Math.cos(ang) * R
        if (first && p.t > 0) chips.one(tmp.set(x, H() * 0.5, z), 12, i)
        const shake = flash * 0.05 * Math.sin(t * 50 + i * 2)
        p.node.position.set(x + Math.cos(ang) * shake, 0.08 + Math.sin(t * 2 + i) * 0.04, z - Math.sin(ang) * shake)
        // de frente para fora; inclina um pouco para trás no sentido do giro (o vento do carrossel)
        p.node.rotation.set(-0.04, ang, -0.08 - Math.min(0.2, w * 0.012))
        p.inner.rotation.y = FACE.pane
        if (!live) panes.hide(p)
        else alive = true
      })
      // o vento do carrossel: lascas soltas na borda da roda
      whir -= dt
      if (whir <= 0 && endT < 0.6) {
        whir = 0.035
        const a = facing + spin + Math.random() * Math.PI * 2
        chips.one(tmp.set(at.x + Math.sin(a) * R, H() * (0.2 + Math.random() * 0.7), at.z + Math.cos(a) * R), 1, Math.floor(Math.random() * 3))
      }
      if (moteT <= 0 && endT < 0.9) {
        moteT = 0.06
        const a = Math.random() * Math.PI * 2
        haze.fire(tmp.set(at.x + Math.sin(a) * 1.0, 0.1, at.z + Math.cos(a) * 1.0), 1)
      }
      panes.tick(t, 0.9 + flash * 1.2 + 0.25 * Math.sin(t * 5))
      if (gusts.step(t, dt)) alive = true
      if (light.step(t, dt)) alive = true
      const out = endT < 0 ? 0 : clamp01((endT - 0.6) / 0.6)
      floor.mesh.scaling.setAll(H() * 1.6 * (0.3 + 0.7 * ease(clamp01(upT / 0.35))))
      floor.m.set(t, clamp01(upT / 0.4), (0.55 + flash * 0.25) * (1 - out), out)
      floor.mesh.rotation.y = -spin * 0.5
      if (out >= 1) floor.mesh.setEnabled(false)
      if (out < 1) alive = true
      if (!alive) upT = -1
      return alive
    },
    stop() {
      upT = endT = -1
      floor.mesh.setEnabled(false)
      panes.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      panes.dispose()
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: Prisma das Cores ───────────────────────────
// Deuses diferentes (18/12): o camaleão SE MONTA NO AR. Ergue a mão (RCast) e a luz junta nela em lascas; a 0,85 s um
// GIROSCÓPIO de três triângulos de luz (violeta, rosa, amarelo), em planos de pé, acende em volta do alvo e gira em
// eixos diferentes. Cacos de cristal (prismas, garras, flechas) voam de TODA PARTE e se juntam acima do alvo; o
// CAMALEÃO-deus se monta ali, refratado, de cara para ela. A 2,3 s ele se ESTILHAÇA: chuva de lascas e dos próprios
// cacos sobre o alvo; lascas nas três cores no ritmo das parcelas. A câmera dá uma volta inteira em torno do alvo.

const ULT_CAMERA: CamKey[] = [
  { t: 0, yaw: 68, dist: 2.7, high: 1.15, look: 0.85, lead: 1.0, fov: 0.9 },
  { t: 0.7, yaw: 74, dist: 2.2, high: 1.1, look: 0.85, lead: 1.1, fov: 0.86 },
  { t: 1.0, yaw: 25, dist: 5.8, high: 1.6, look: 1.45, lead: 5.0, fov: 1.12 },
  { t: 3.0, yaw: 385, dist: 5.8, high: 1.8, look: 1.2, lead: 5.0, fov: 1.12 },
  { t: 3.5, yaw: 360, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

const NSH = 12
/** a que altura o camaleão se monta (m): acima da cabeça do alvo */
const CHAM_UP = 3.2
const ASSEMBLE = 0.85
const SHATTER = 2.3

function irisUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-irs-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const chams = new Solids(k, URL.chameleon, 1, "av-irs-cham", { rim: RIM, rimGain: 1.3, grain: "zp_spark", vein: [1.4, 2.4] })
  // os cacos: três peças diferentes, quatro de cada
  const bits = [URL.prism, URL.claw, URL.arrow].map((u, i) => new Solids(k, u, NSH / 3, `av-irs-ubit${i}`, { rim: RIM, rimGain: 1.0, grain: "zp_spark", vein: [1.2, 2.4] }))
  const gTex = sigilTex(scene, "av-irs-gsig", tier === "low" ? 512 : 1024, "triangles")
  k.texs.push(gTex)
  const gyro = SPECTRUM.map((ramp, i) => k.part(quadMesh(scene, `av-irs-gyro-${i}`, 1, true), "radial", ramp, { tex: gTex, noise: 0.15, gain: 1.15, ring: 0.05, twoSided: true }, null))
  const light = new Refraction(k, "av-irs-uref", 3)
  const fog = smoke(k, "fog", 30, 1.3, MIST)
  const chips = new Chips(k, "chips", 140, 1.4)
  const hsparks = k.burst(new Burst(scene, `${k.root.name}-hspark`, tier, { tex: k.tex("zp_spark"), cap: 40, from: "#ff8ad8", to: "#2a0424", size: [0.05, 0.15], life: [0.3, 0.7], speed: [1, 3.5], gravity: 0, spin: 4, stretch: true }))
  const haze = motes(k, "motes", 80)
  const gusts = new Gusts(k, "av-irs-ugust", RIM, MIST, 3)
  const hero = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  const top = new Vector3()
  // cada caco: de onde vem (longe), onde para no camaleão, onde cai no chão
  const from = Array.from({ length: NSH }, () => new Vector3())
  const slot = Array.from({ length: NSH }, () => new Vector3())
  const land = Array.from({ length: NSH }, () => new Vector3())
  const pieces: Piece[] = []
  let facing = 0
  let t = 0
  let rt = -1
  let boom = false
  let broke = false
  let dimK = 1
  let spark = 0
  let puff = 0
  let burstN = 0
  let gyroT = -1

  const handNow = () => {
    handOf(ctx, hero, facing, hand)
    hand.x += Math.sin(facing) * 0.22
    hand.z += Math.cos(facing) * 0.22
    return hand
  }

  const fire = () => {
    boom = true
    broke = false
    burstN = 0
    gyroT = 0
    top.set(at.x, CHAM_UP + 0.7, at.z)
    for (const g of gyro) {
      g.mesh.position.set(at.x, H() * 0.95, at.z)
      g.mesh.setEnabled(true)
    }
    // os cacos nascem longe, em volta e no alto, e voam até o lugar de cada um no corpo do camaleão
    pieces.length = 0
    bits.forEach((b) => b.items.forEach((p) => pieces.push(b.use(p))))
    pieces.forEach((p, i) => {
      const a = facing + (i / NSH) * Math.PI * 2 + (i % 2) * 0.3
      const r = 6 + (i % 3) * 1.5
      from[i].set(at.x + Math.sin(a) * r, 0.6 + (i % 4) * 1.6, at.z + Math.cos(a) * r)
      const sa = (i / NSH) * Math.PI * 2
      slot[i].set(top.x + Math.sin(sa) * 0.9, top.y + Math.cos(sa * 2) * 0.4 + 0.3, top.z + Math.cos(sa) * 0.9)
      const la = sa + 0.4
      const lr = 0.6 + (i % 3) * 0.45
      land[i].set(at.x + Math.sin(la) * lr, 0, at.z + Math.cos(la) * lr)
      p.size = H() * (0.32 + (i % 3) * 0.06)
      p.hold = -1
      p.t = -(i % 6) * 0.05
      p.roll = i % 2 ? 1 : -1
      p.node.scaling.setAll(0.001)
    })
    const g = chams.take()
    g.base.set(top.x, 0, top.z)
    g.size = H() * 1.7
    g.hold = -1
    g.t = -0.15
    g.yaw = facing + Math.PI
    g.node.scaling.setAll(0.001)
    light.fire(at.x, at.z, H() * 4, 1.6, facing)
    chips.fire(tmp.set(at.x, 1.0, at.z), 40)
    fog.fire(tmp.set(at.x, 0.3, at.z), 10)
    haze.fire(tmp.set(at.x, 0.5, at.z), 20)
    gusts.fire(at.x, at.z, 6)
    ctx.shake(0.3)
    ctx.hitStop(0.06)
  }

  /** o camaleão se estilhaça: some numa explosão de lascas e os cacos caem no alvo */
  const shatter = () => {
    broke = true
    for (const g of chams.items) if (g.on) chams.hide(g)
    chips.fire(tmp.copyFrom(top), 90)
    chips.fire(tmp.set(top.x, top.y - 0.6, top.z), 40)
    haze.fire(tmp.copyFrom(top), 30)
    light.fire(at.x, at.z, H() * 4.2, 1.2, facing + 1)
    gusts.fire(at.x, at.z, 7)
    ctx.shake(0.42)
    ctx.hitStop(0.08)
    pieces.forEach((p, i) => {
      p.t = Math.max(p.t, 0.3)
      p.seed = i
      from[i].copyFrom(p.node.position)
      from[i].y += p.node.scaling.y * 0.5
    })
  }

  return {
    ready: Promise.all([chams.ready, ...bits.map((b) => b.ready)]),
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        rt = 0
        boom = false
        broke = false
        gyroT = -1
        for (const g of gyro) g.mesh.setEnabled(false)
      } else if (m === "impact") {
        if (rt >= 0 && !boom) fire()
      }
    },
    clock(tr: number) {
      if (rt >= 0 && !boom && tr >= ASSEMBLE) fire()
      if (rt >= 0 && boom && !broke && tr >= SHATTER) shatter()
    },
    step(dt: number) {
      t += dt
      if (rt < 0) return false
      rt += dt
      const want = rt < 3.4 ? 0.72 : 1
      dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 6 : 2.5))
      ctx.dim?.(dimK)
      let alive = rt < 4.2
      // a luz junta na mão erguida (lascas que chegam até ela), até disparar
      if (rt < ASSEMBLE + 0.1) {
        handNow()
        spark -= dt
        if (spark <= 0) {
          spark = 0.035
          hsparks.fire(hand, 3)
          if (Math.random() < 0.4) chips.one(hand, 1, Math.floor(t * 9))
        }
      }
      if (boom && !broke && rt > SHATTER + 0.25) shatter()
      // o giroscópio: três triângulos de pé em volta do alvo, cada um girando no seu eixo
      if (gyroT >= 0) {
        gyroT += dt
        const gu = ease(clamp01(gyroT / 0.4))
        const out = clamp01((gyroT - 2.5) / 0.6)
        gyro.forEach((g, i) => {
          const s = H() * (1.55 + i * 0.18) * (0.3 + 0.7 * backOut(clamp01(gyroT / 0.45))) * (1 + out * 0.3)
          g.mesh.scaling.setAll(s)
          g.mesh.position.set(at.x, H() * 0.95, at.z)
          const w = [1.9, -2.6, 3.3][i] * (broke ? 1.8 : 1)
          g.mesh.rotation.set([0, 0.55, -0.55][i] + Math.sin(gyroT * 1.3 + i) * 0.15, facing + (i * Math.PI) / 3 + gyroT * w, gyroT * (i % 2 ? 1.2 : -1.2))
          g.m.set(t, gu, 0.8 * (1 - out), out)
        })
        if (out >= 1) {
          for (const g of gyro) g.mesh.setEnabled(false)
          gyroT = -1
        }
      }
      // os cacos: voam de longe girando até o camaleão (que se monta); depois do estilhaço caem no alvo e cravam
      pieces.forEach((p, i) => {
        if (!p.on) return
        const live = grow(p, dt, 0.12)
        const isArrow = i >= (NSH * 2) / 3
        if (!broke) {
          const u = ease(clamp01((p.t - 0.05) / 0.75))
          const arc = Math.sin(Math.PI * u) * 1.2
          tmp.set(from[i].x + (slot[i].x - from[i].x) * u, from[i].y + (slot[i].y - from[i].y) * u + arc, from[i].z + (slot[i].z - from[i].z) * u)
          if (u >= 1) {
            // assentado no corpo dele: some aos poucos dentro do camaleão (vira parte dele)
            const sink = clamp01((p.t - 0.85) / 0.3)
            p.node.scaling.setAll(Math.max(0.001, p.size * (1 - sink * 0.85)))
          }
          if (isArrow) aimAt(p, tmp.x, tmp.y, tmp.z, slot[i].x - from[i].x, slot[i].y - from[i].y, slot[i].z - from[i].z, p.t * 10)
          else {
            p.node.position.set(tmp.x, tmp.y - p.node.scaling.y * 0.5, tmp.z)
            p.node.rotation.set(p.t * 3 * p.roll, p.t * 5 * p.roll, 0)
            p.inner.rotation.y = FACE.claw + p.t * 8
          }
          if (u < 1 && Math.random() < 0.35) chips.one(tmp, 1, i)
          if (p.t - dt < 0.8 && p.t >= 0.8) chips.one(tmp, 6, i)
        } else {
          // estilhaço: tamanho cheio de novo, cai de onde estava até o chão em volta do alvo
          const ft = p.t - 0.3
          const u = clamp01(ft / (0.35 + (p.seed % 4) * 0.05))
          const v = u * u
          const s = p.size * (1 - p.out)
          if (p.out === 0) p.node.scaling.setAll(Math.max(0.001, s))
          tmp.set(from[i].x + (land[i].x - from[i].x) * u, from[i].y + (land[i].y + 0.15 - from[i].y) * v, from[i].z + (land[i].z - from[i].z) * u)
          aimAt(p, tmp.x, tmp.y, tmp.z, land[i].x - from[i].x, -2.5, land[i].z - from[i].z, (1 - u) * ft * 12)
          if (u >= 1 && p.hold < 0) {
            p.hold = Math.max(0, p.t - 0.12) + 0.4
            chips.one(tmp.set(land[i].x, 0.2, land[i].z), 10, i)
            if (i % 3 === 0) fog.fire(tmp, 2)
            ctx.shake(0.05)
          }
        }
        if (!live) bits[Math.floor(i / (NSH / 3))].hide(p)
        else alive = true
      })
      // o camaleão: se monta acima do alvo (cresce girando e tremendo, refratado) enquanto os cacos chegam
      for (const p of chams.items) {
        if (!p.on) continue
        p.t += dt
        const u = ease(clamp01(p.t / 0.9))
        const s = Math.max(0.001, p.size * (0.15 + 0.85 * u))
        p.node.scaling.setAll(p.t < 0 ? 0.001 : s)
        const shim = (1 - u) * 0.3 * Math.sin(p.t * 47)
        const bob = Math.sin(p.t * 2.2) * 0.08
        p.node.position.set(top.x + Math.cos(facing) * shim, CHAM_UP - 0.1 + (1 - u) * 0.5 + bob, top.z - Math.sin(facing) * shim)
        p.node.rotation.set(0, p.yaw, Math.sin(Math.max(0, p.t - 0.9) * 1.6) * 0.07)
        p.inner.rotation.y = FACE.chameleon + (1 - u) * Math.PI * 1.5
        puff -= dt
        if (puff <= 0 && p.t > 0) {
          puff = 0.05
          chips.one(tmp.set(top.x + (Math.random() - 0.5) * s, top.y + (Math.random() - 0.3) * s * 0.5, top.z + (Math.random() - 0.5) * s * 0.6), 1, Math.floor(t * 5))
        }
        alive = true
      }
      // lascas das três cores explodem nele no ritmo das parcelas do dano
      if (boom) {
        const u = rt - ASSEMBLE
        while (burstN < 10 && u >= 0.55 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          const r = 0.15 + Math.random() * 0.35
          tmp.set(at.x + Math.sin(ang) * r, H() * (0.2 + Math.random() * 0.5), at.z + Math.cos(ang) * r)
          chips.one(tmp, 14, burstN)
          chips.one(tmp, 6, burstN + 1)
          ctx.shake(0.06)
          burstN++
        }
      }
      if (light.step(t, dt)) alive = true
      if (gusts.step(t, dt)) alive = true
      chams.tick(t, 1.3 + 0.4 * Math.sin(t * 5))
      for (const b of bits) b.tick(t, 1.0 + 0.35 * Math.sin(t * 7))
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
      gyroT = -1
      for (const g of gyro) g.mesh.setEnabled(false)
      chams.stop()
      for (const b of bits) b.stop()
      light.stop()
      gusts.stop()
      k.stop()
    },
    dispose() {
      chams.dispose()
      for (const b of bits) b.dispose()
      k.dispose()
    },
  }
}

/** Ficha da Iris: corpo, clipes e sons da família + os 4 efeitos do Show. */
export function irisKit(body: string, arch: AvArch): AvKit {
  const base = familyKit(body, arch)
  const s = base.skills
  if (s.slash) s.slash = { ...s.slash, fx: irisSlash }
  if (s.dash) s.dash = { ...s.dash, fx: irisDash, drip: { wait: 0.75, every: 0.12, parts: 5 } }
  if (s.shield) s.shield = { ...s.shield, fx: irisShield }
  if (s.ult) s.ult = { ...s.ult, fx: irisUlt, own: { camera: ULT_CAMERA }, body: { clip: "RCast", from: 0, to: 1 }, kimodo: undefined }
  return { ...base, id: `${body}-show:${arch}`, textures: [...new Set([...base.textures, "fx_rays", "zp_spark"])] }
}

/** A deusa Iris (registry.ts tira o "_jovem"): jovem e adulta. */
export const IRIS_SHOW_BODIES = ["iris"]
