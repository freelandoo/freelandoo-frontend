// features/meu-mundo/laminas/combat-av/kits/zephyra.ts — Zephyra, a Tempestade (piloto Combat AV, 07/12).
//
// IDENTIDADE (ficha completa em MEU MUNDO 3D/pipeline/combat-av/docs/fichas.md):
//  forma = ÂNGULO e ZIGUE-ZAGUE; energia = vento cortante + eletricidade; ritmo = rápido, seco,
//  estalado; núcleo branco, borda ciano, sombra azul-noite. Trajetória reta e veloz; o impacto
//  RAMIFICA (raios abrindo), nunca explode redondo. Dissipa em fagulhas que piscam e somem.
//  Som: estalo agudo + assobio de vento + trovão curto. Corpo: leve, alto, tronco que torce,
//  cabeça erguida; gestos de maga (clipes R* da biblioteca), não o boxe de antes.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { TransformNode as TN } from "@babylonjs/core/Meshes/transformNode"
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader"
import type { AssetContainer } from "@babylonjs/core/assetContainer"
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup"
import type { Scene } from "@babylonjs/core/scene"
import { ensureLoaders } from "../../../engine/avatars"
import type { CamKey } from "../../abilities/director"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { arcMesh, boltPoints, BoltRibbon, quadMesh, shardMesh, stripMesh, tubeMesh } from "../geo"
import { signatureOf } from "../../abilities/signatures"
import { Kit, type Ramp } from "../family/fx"
import { familySkills } from "../family/kit"
import { FAMILY_LOOK } from "../family/looks"
import { MAX_SUMMONS } from "../max"
import { avTex, Burst } from "../parts"
import { backOut, clamp01, ease, sigilTex } from "./show-motor"

// rampa: escuro, corpo, núcleo (signatures.ts zephyra.pal: #03102b #1656d9 #4dc3ff #d8f6ff #ffffff)
const RAMP_EDGE: [string, string, string] = ["#03102b", "#1f7bff", "#e8fbff"]
const RAMP_WIND: [string, string, string] = ["#03102b", "#3fb8ff", "#ffffff"]

/** Corte de Vento: lâmina de vento em crescente com raios correndo na borda; o acerto ramifica. */
function windSlash(ctx: AvContext): SkillFx {
  const { scene, tier } = ctx
  const hi = tier !== "low"
  const windTex = avTex(scene, "zp_wind_streak", tier, true)
  const sparkTex = avTex(scene, "zp_spark", tier)

  const root = new TN("zp-slash", scene)
  // lâmina principal: crescente largo, vento rolando ao longo, pontas afiadas
  const blade = arcMesh(scene, "zp-slash-blade", 1.5, 2.6, 1.0, 28, 0.25)
  const bladeM = new EnergyMaterial(scene, "zp-slash-blade-m", { mode: "ribbon", ramp: RAMP_WIND, tex: windTex, scroll: [-3.2, 0], tile: [2, 1], noise: 0.55, taper: 1.1, gain: 1.45, twoSided: true })
  blade.material = bladeM.mat
  blade.parent = root
  // eco: segunda lâmina mais aberta e mais fraca, atrás (só mid/high: camada)
  const echo = hi ? arcMesh(scene, "zp-slash-echo", 1.95, 2.3, 0.45, 24, 0.4) : null
  const echoM = echo ? new EnergyMaterial(scene, "zp-slash-echo-m", { mode: "ribbon", ramp: RAMP_EDGE, tex: windTex, scroll: [-5, 0], tile: [3, 1], noise: 0.7, taper: 2.2, gain: 1, twoSided: true }) : null
  if (echo && echoM) {
    echo.material = echoM.mat
    echo.parent = root
    echo.position.z = -0.35
  }
  // raios correndo na borda (re-tremem a cada 50 ms)
  const NB = hi ? 3 : 2
  const edgeBolts = Array.from({ length: NB }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-slash-bolt${i}`, 9, 0.12)
    const m = new EnergyMaterial(scene, `zp-slash-bolt-m${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.2, taper: 0.4, gain: 1.6, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[] }
  })
  // rastro no chão: faixa de vento que fica e some
  const trail = stripMesh(scene, "zp-slash-trail", 1, 1.1, 10)
  const trailM = new EnergyMaterial(scene, "zp-slash-trail-m", { mode: "ribbon", ramp: RAMP_WIND, tex: windTex, scroll: [-2, 0], tile: [4, 1], noise: 0.6, taper: 0.5, gain: 0.8, twoSided: true })
  trail.material = trailM.mat
  // impacto: raios abrindo do ponto (ramificado, não redondo)
  const NI = hi ? 5 : 3
  const forks = Array.from({ length: NI }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-fork${i}`, 8, 0.26)
    const m = new EnergyMaterial(scene, `zp-fork-m${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.15, taper: 0.5, gain: 1.8, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[], to: new Vector3() }
  })
  // assinatura: o acerto puxa um raio do céu (o golpe da Zephyra termina vindo de cima)
  const sky = new BoltRibbon(scene, "zp-sky", 14, 0.42)
  const skyM = new EnergyMaterial(scene, "zp-sky-m", { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.1, taper: 0.25, gain: 2.1, twoSided: true })
  sky.mesh.material = skyM.mat
  const skyPts: Vector3[] = []
  const skyTop = new Vector3()
  const flash = quadMesh(scene, "zp-flash", 3.2, true)
  const flashM = new EnergyMaterial(scene, "zp-flash-m", { mode: "plane", ramp: RAMP_EDGE, tex: sparkTex, noise: 0, gain: 1.6, twoSided: true })
  flash.material = flashM.mat
  flash.billboardMode = TN.BILLBOARDMODE_ALL
  const sparks = new Burst(scene, "zp-sparks", tier, { tex: sparkTex, cap: 40, from: "#e8fbff", to: "#1f7bff", size: [0.08, 0.22], life: [0.12, 0.32], speed: [4, 9], gravity: -6, stretch: true })
  const handSparks = new Burst(scene, "zp-hand", tier, { tex: sparkTex, cap: 14, from: "#ffffff", to: "#3fb8ff", size: [0.06, 0.16], life: [0.08, 0.18], speed: [1, 3] })

  const all = [blade, echo, trail, flash, sky.mesh, ...edgeBolts.map((b) => b.r.mesh), ...forks.map((f) => f.r.mesh)].filter(Boolean) as TransformNode[]
  const hide = () => all.forEach((m) => m.setEnabled(false))

  let t = 0
  let phase: "idle" | "charge" | "fly" | "hit" = "idle"
  let flyT = 0
  let hitT = 0
  let jitter = 0
  const start = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  let yaw = 0

  const edgePoint = (u: number, out: Vector3) => {
    // ponto na borda externa do crescente, no mundo
    const a = -1.3 + 2.6 * u
    const r = 1.5 + 0.45
    const lx = Math.sin(a) * r
    const lz = Math.cos(a) * r
    out.set(at.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), at.y + Math.sin(Math.PI * u) * 0.25, at.z - lx * Math.sin(yaw) + lz * Math.cos(yaw))
    return out
  }
  const ea = new Vector3()
  const eb = new Vector3()

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        phase = "charge"
        t = 0
        hand.copyFrom(a.hand ?? a.at.add(new Vector3(0, 1.6, 0)))
        handSparks.fire(hand, 10)
      } else if (m === "spawn") {
        phase = "fly"
        flyT = 0
        yaw = a.facing
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        root.position.copyFrom(at)
        root.rotation.y = yaw
        blade.setEnabled(true)
        echo?.setEnabled(true)
        trail.setEnabled(true)
        edgeBolts.forEach((b) => b.r.mesh.setEnabled(true))
        trail.position.set(start.x, 0.03, start.z)
        trail.rotation.y = yaw
      } else if (m === "impact") {
        phase = "hit"
        hitT = 0
        at.copyFrom(a.at)
        flash.position.copyFrom(at)
        flash.setEnabled(true)
        sparks.fire(at, 40)
        skyTop.set(at.x + (Math.random() - 0.5) * 1.5, at.y + 9, at.z + (Math.random() - 0.5) * 1.5)
        sky.mesh.setEnabled(true)
        forks.forEach((f, i) => {
          // raios abrindo para cima e para os lados, cada um de um comprimento
          const ang = yaw + Math.PI + (i / (forks.length - 1 || 1) - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3
          const len = 1.8 + Math.random() * 1.4
          f.to.set(at.x + Math.sin(ang) * len, at.y + 0.4 + Math.random() * 1.4, at.z + Math.cos(ang) * len)
          f.r.mesh.setEnabled(true)
        })
        ctx.shake(0.18)
        ctx.hitStop(0.06)
      } else if (m === "end") {
        if (phase !== "hit") phase = "hit"
      }
    },
    track(_id: number, p: Vector3) {
      at.copyFrom(p)
      root.position.copyFrom(at)
    },
    step(dt: number) {
      t += dt
      jitter -= dt
      const eye = ctx.eye()
      const rejag = jitter <= 0
      if (rejag) jitter = 0.05
      if (phase === "charge") {
        if (t < 0.25 && Math.random() < 0.5) handSparks.fire(hand, 2)
        return true
      }
      if (phase === "fly") {
        flyT += dt
        const open = Math.min(1, flyT / 0.07) // abre em 70 ms: a silhueta já nasce inteira
        root.scaling.set(0.6 + 0.4 * open, 1, 0.6 + 0.4 * open)
        bladeM.set(t, flyT, open, 0, 1, 0)
        echoM?.set(t, flyT, open * 0.55, 0.15, 1, 0)
        edgeBolts.forEach((b, i) => {
          if (rejag) {
            const u0 = (i / NB) * 0.7 + Math.random() * 0.15
            boltPoints(edgePoint(u0, ea), edgePoint(u0 + 0.25 + Math.random() * 0.1, eb), 9, 0.12, b.pts)
            b.r.update(b.pts, eye, 0.7 + Math.random() * 0.6)
          }
          b.m.set(t, flyT, 0.9, 0, 1, 0)
        })
        const len = Math.hypot(at.x - start.x, at.z - start.z)
        trail.scaling.z = Math.max(0.01, len)
        trailM.set(t, flyT, 0.55, Math.max(0, flyT - 0.25) * 2, 1, 0)
        return true
      }
      if (phase === "hit") {
        hitT += dt
        // lâmina se desfaz em 120 ms; raios piscam 2 vezes; rastro some até 0,5 s
        const d = Math.min(1, hitT / 0.12)
        bladeM.set(t, 1, 1 - d * 0.4, d, 1, 0)
        echoM?.set(t, 1, 0.5 * (1 - d), d, 1, 0)
        if (d >= 1) {
          blade.setEnabled(false)
          echo?.setEnabled(false)
          edgeBolts.forEach((b) => b.r.mesh.setEnabled(false))
        }
        const blink = hitT < 0.06 || (hitT > 0.1 && hitT < 0.16) ? 1 : 0.15
        forks.forEach((f) => {
          if (rejag) {
            boltPoints(at, f.to, 8, 0.18, f.pts)
            f.r.update(f.pts, eye, 1 - Math.min(1, hitT / 0.3) * 0.7)
          }
          f.m.set(t, hitT, blink * Math.max(0, 1 - hitT / 0.3), Math.min(1, hitT / 0.3), 1, 0)
        })
        if (rejag) {
          boltPoints(skyTop, at, 14, 0.07, skyPts)
          sky.update(skyPts, eye, 1 - Math.min(1, hitT / 0.25) * 0.6)
        }
        // pisca duas vezes (golpe e repique) e some em 0,25 s
        skyM.set(t, hitT, (hitT < 0.05 || (hitT > 0.09 && hitT < 0.14) ? 1 : 0.25) * Math.max(0, 1 - hitT / 0.25), Math.min(1, hitT / 0.25), 1, 0)
        if (hitT > 0.25) sky.mesh.setEnabled(false)
        flash.scaling.setAll(0.6 + hitT * 5)
        flashM.set(t, hitT, Math.max(0, 1 - hitT / 0.1), 0, 1, 0)
        trailM.set(t, 1, 0.55 * Math.max(0, 1 - hitT / 0.5), Math.min(1, 0.3 + hitT * 1.6), 1, 0)
        if (hitT > 0.5) {
          hide()
          phase = "idle"
          return false
        }
        return true
      }
      return false
    },
    stop() {
      hide()
      sparks.stop()
      handSparks.stop()
      phase = "idle"
    },
    dispose() {
      ;[bladeM, echoM, trailM, flashM, skyM, ...edgeBolts.map((b) => b.m), ...forks.map((f) => f.m)].forEach((m) => m?.dispose())
      all.forEach((m) => m.dispose())
      sparks.dispose()
      handSparks.dispose()
      root.dispose()
      windTex.dispose()
      sparkTex.dispose()
    },
  }
}

// ─────────────────────────── Deuses diferentes (18/12): a coreografia só dela ───────────────────────────
// Ordem do Alex: "cada um com uma particularidade". Linha da Zephyra na matriz (PROMPT_CONTINUAR_DEUSES_DIFERENTES):
//  Poder = a Auriga SALTA DE RAIO EM RAIO (pisca em 3 pontos em volta do alvo, cada aparição dispara um raio; na 3ª
//  ergue os braços e o raio grande desce do céu) · selo DESENHADO A RAIO, traço a traço (estrela de 7 pontas) ·
//  câmera em CORTES SECOS · Corte = RAIO EM CADEIA entre o alvo e 4 para-raios · Investida = RAIO-CORDA do peito dela
//  até o adversário, que arrebenta em 5 estalos · Escudo = FUNIL DE TEMPESTADE que revida com raio.
// Continua dela: a lâmina de vento do Corte, o raio do céu no acerto, as cores (núcleo branco, borda ciano, sombra
// azul-noite), os sons zp_* e a Auriga (aparição de meio-corpo da Zephyra). O tempo da regra não muda.

const SPARK_HI = "#e8fbff"
const SPARK_LO = "#1f7bff"
const heightOf = (ctx: AvContext) => Math.min(2.6, Math.max(1.6, ctx.bodyHeight()))
/** peito do adversário (o Brutamontes tem ~3,5 m; o mais baixo ~1,5 m) */
const FOE_CHEST = 1.45

function handOf(ctx: AvContext, from: Vector3, facing: number, out: Vector3) {
  const h = ctx.hand?.()
  if (h) return out.copyFrom(h)
  return out.set(from.x + Math.sin(facing) * 0.5, heightOf(ctx) * 0.72, from.z + Math.cos(facing) * 0.5)
}

/** Faíscas da tempestade: branco → azul, alongadas. */
function sparksOf(k: Kit, name: string, cap = 50, big = 1) {
  return k.burst(new Burst(k.ctx.scene, `${k.root.name}-${name}`, k.ctx.tier, { tex: k.tex("zp_spark"), cap, from: SPARK_HI, to: SPARK_LO, size: [0.06 * big, 0.18 * big], life: [0.12, 0.38], speed: [3, 8], gravity: -6, stretch: true }))
}

interface Zap {
  r: BoltRibbon
  m: EnergyMaterial
  a: Vector3
  b: Vector3
  pts: Vector3[]
  t: number
  life: number
  w: number
  jag: number
  /** segurado (corda, estrela): não morre sozinho; `alpha` manda */
  held: boolean
  alpha: number
}

/**
 * Raios reaproveitados: `fire(a, b, vida, largura, zigue)` acende um (pisca duas vezes e some na vida); `hold`
 * acende um que só apaga com `free`. A cada 50 ms todos retremem (o zigue-zague estala).
 */
class Zaps {
  readonly items: Zap[]
  private i = 0
  private jit = 0
  constructor(k: Kit, tag: string, n: number, width: number, ramp: Ramp = RAMP_EDGE, segs = 10, gain = 1.8) {
    this.items = Array.from({ length: n }, (_, j) => {
      const r = new BoltRibbon(k.ctx.scene, `${tag}-${j}`, segs, width)
      const p = k.part(r.mesh, "ribbon", ramp, { noise: 0.15, taper: 0.4, gain })
      r.mesh.setEnabled(false)
      return { r, m: p.m, a: new Vector3(), b: new Vector3(), pts: [], t: -1, life: 0.2, w: 1, jag: 0.12, held: false, alpha: 1 }
    })
  }
  private next() {
    for (let n = 0; n < this.items.length; n++) {
      const z = this.items[(this.i + n) % this.items.length]
      if (z.t < 0) {
        this.i = (this.i + n + 1) % this.items.length
        return z
      }
    }
    const z = this.items[this.i]
    this.i = (this.i + 1) % this.items.length
    return z
  }
  fire(a: Vector3, b: Vector3, life = 0.22, w = 1, jag = 0.12) {
    const z = this.next()
    z.a.copyFrom(a)
    z.b.copyFrom(b)
    z.t = 0
    z.life = life
    z.w = w
    z.jag = jag
    z.held = false
    z.alpha = 1
    z.r.mesh.setEnabled(true)
    boltPoints(z.a, z.b, z.r.n, z.jag, z.pts)
    return z
  }
  hold(a: Vector3, b: Vector3, w = 1, jag = 0.1) {
    const z = this.fire(a, b, 1, w, jag)
    z.held = true
    return z
  }
  free(z: Zap) {
    z.t = -1
    z.held = false
    z.r.mesh.setEnabled(false)
  }
  step(time: number, dt: number, eye: Vector3) {
    this.jit -= dt
    const re = this.jit <= 0
    if (re) this.jit = 0.05
    let alive = false
    for (const z of this.items) {
      if (z.t < 0) continue
      z.t += dt
      if (!z.held && z.t >= z.life) {
        this.free(z)
        continue
      }
      if (re) {
        boltPoints(z.a, z.b, z.r.n, z.jag, z.pts)
        z.r.update(z.pts, eye, z.w * (0.75 + Math.random() * 0.5))
      }
      let a: number
      if (z.held) a = z.alpha * (0.75 + 0.25 * Math.random())
      else {
        const u = z.t / z.life
        const blink = z.t < 0.05 || (z.t > 0.08 && z.t < 0.13) ? 1 : 0.35
        a = blink * (1 - u * u)
      }
      z.m.set(time, clamp01(z.t / z.life), a, 0, 1, 0)
      alive = true
    }
    return alive
  }
  stop() {
    for (const z of this.items) this.free(z)
  }
}

/** Clarões (cartão de faísca virado para a câmera) que abrem e somem em 0,15 s. */
class Flashes {
  private readonly items: { p: ReturnType<Kit["part"]>; t: number; size: number }[]
  private i = 0
  constructor(k: Kit, tag: string, n: number) {
    const tex = k.tex("zp_spark")
    this.items = Array.from({ length: n }, (_, j) => {
      const p = k.part(quadMesh(k.ctx.scene, `${tag}-${j}`, 1, true), "plane", RAMP_EDGE, { tex, noise: 0, gain: 1.5 }, null)
      p.mesh.billboardMode = TN.BILLBOARDMODE_ALL
      p.mesh.setEnabled(false)
      return { p, t: -1, size: 1 }
    })
  }
  fire(at: Vector3, size: number) {
    const f = this.items[this.i++ % this.items.length]
    f.t = 0
    f.size = size
    f.p.mesh.position.copyFrom(at)
    f.p.mesh.setEnabled(true)
  }
  step(time: number, dt: number) {
    let alive = false
    for (const f of this.items) {
      if (f.t < 0) continue
      f.t += dt
      const u = clamp01(f.t / 0.16)
      f.p.mesh.scaling.setAll(f.size * (0.5 + 0.8 * u))
      f.p.m.set(time, u, 1 - u, 0, 1, 0)
      if (u >= 1) {
        f.t = -1
        f.p.mesh.setEnabled(false)
      } else alive = true
    }
    return alive
  }
  stop() {
    for (const f of this.items) {
      f.t = -1
      f.p.mesh.setEnabled(false)
    }
  }
}

// ─────────────────────────── CORTE: raio em cadeia ───────────────────────────
// A lâmina de vento de sempre (windSlash) voa e acerta com o raio do céu. No acerto, 4 PARA-RAIOS de cristal brotam do
// chão em volta do alvo (quadrado girado, 1,7 m) e o raio SALTA do alvo para um, volta nele, salta para o do outro lado,
// volta… (4 estalos, em X). Depois os para-raios ficam estalando entre si (cerca de raio) ~1,2 s e afundam.

const ROD_R = 2.6
const ROD_H = 3.2
const HOPS = [0.14, 0.28, 0.42, 0.56]
const HOP_ORDER = [0, 2, 1, 3]

function chainFx(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-zp-chain")
  const { scene } = ctx
  const rods = Array.from({ length: 4 }, (_, i) => {
    const p = k.part(shardMesh(scene, `av-zp-rod-${i}`, 0.3, 1, 5, 0.12), "shell", RAMP_EDGE, { tex: k.tex("zp_bolt", true), scroll: [0, -3], fresnel: 0.9, noise: 0.3, gain: 1.5 }, null)
    p.mesh.setEnabled(false)
    return { p, x: 0, z: 0 }
  })
  const ring = k.part(quadMesh(scene, "av-zp-chain-ring", 1), "radial", RAMP_WIND, { tex: k.tex("zp_vortex"), noise: 0.3, gain: 1.0, ring: 0.06 }, null)
  ring.mesh.setEnabled(false)
  const zaps = new Zaps(k, "av-zp-chain-zap", 14, 0.32)
  const fence = new Zaps(k, "av-zp-chain-fence", 6, 0.14, RAMP_WIND, 8, 1.4)
  const flashes = new Flashes(k, "av-zp-chain-flash", 6)
  const sparks = sparksOf(k, "sparks", 60)
  const chest = new Vector3()
  const top = new Vector3()
  const top2 = new Vector3()
  let t = 0
  let ht = -1
  let hop = 0
  let back = -1
  let fz = 0
  let yaw = 0
  let got = false

  const rodTop = (i: number, out: Vector3) => out.set(rods[i].x, ROD_H * 0.98, rods[i].z)

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "spawn") {
        yaw = a.facing
        got = false
      }
      // a cadeia nasce no adversário acertado (marca "hit"); sem acerto, no fim do alcance da onda
      if (m !== "hit" && m !== "impact") return
      if (got) return
      got = true
      ht = 0
      hop = 0
      back = -1
      chest.set(a.at.x, m === "hit" ? a.at.y + FOE_CHEST : Math.max(1.0, Math.min(FOE_CHEST, a.at.y || FOE_CHEST)), a.at.z)
      rods.forEach((r, i) => {
        const ang = yaw + Math.PI / 4 + (i * Math.PI) / 2
        r.x = a.at.x + Math.sin(ang) * ROD_R
        r.z = a.at.z + Math.cos(ang) * ROD_R
        r.p.mesh.position.set(r.x, -ROD_H, r.z)
        r.p.mesh.scaling.set(1, ROD_H, 1)
        r.p.mesh.setEnabled(true)
      })
      ring.mesh.position.set(a.at.x, 0.05, a.at.z)
      ring.mesh.setEnabled(true)
    },
    step(dt: number) {
      t += dt
      const eye = ctx.eye()
      let alive = false
      if (ht >= 0) {
        ht += dt
        // os para-raios brotam (0,12 s, um atrás do outro) e afundam a partir de 1,7 s
        rods.forEach((r, i) => {
          const up = backOut(clamp01((ht - i * 0.025) / 0.12))
          const down = ease(clamp01((ht - 1.7 - i * 0.05) / 0.35))
          r.p.mesh.position.y = -ROD_H + ROD_H * up - ROD_H * 1.05 * down
          r.p.m.set(t, clamp01(ht / 0.2), 0.95 * (1 - down), down * 0.6)
        })
        const ro = clamp01((ht - 1.6) / 0.5)
        ring.mesh.scaling.setAll(ROD_R * 2.4 * (0.6 + 0.4 * ease(clamp01(ht / 0.2))))
        ring.mesh.rotation.y -= dt * 3
        ring.m.set(t, clamp01(ht / 0.2), 0.75 * (1 - ro), ro)
        // os 4 saltos: alvo → para-raio, e 60 ms depois de volta no alvo (clarão e tranco a cada volta)
        while (hop < 4 && ht >= HOPS[hop]) {
          const i = HOP_ORDER[hop]
          zaps.fire(chest, rodTop(i, top), 0.2, 1.25, 0.14)
          flashes.fire(top, 1.1)
          sparks.fire(top, 10)
          back = i
          hop++
        }
        if (back >= 0 && hop > 0 && ht >= HOPS[hop - 1] + 0.06) {
          zaps.fire(rodTop(back, top), chest, 0.22, 1.5, 0.12)
          flashes.fire(chest, 1.6)
          sparks.fire(chest, 16)
          ctx.shake(0.1)
          if (hop === 4) ctx.hitStop(0.04)
          back = -1
        }
        // cerca de raio entre os vizinhos até eles afundarem
        fz -= dt
        if (ht > 0.62 && ht < 1.8 && fz <= 0) {
          fz = 0.07
          const i = Math.floor(Math.random() * 4)
          fence.fire(rodTop(i, top), rodTop((i + 1) % 4, top2), 0.1, 0.7 + Math.random() * 0.5, 0.18)
          if (Math.random() < 0.3) sparks.fire(top, 2)
        }
        if (ht > 2.15) {
          ht = -1
          k.hide()
        } else alive = true
      }
      if (zaps.step(t, dt, eye)) alive = true
      if (fence.step(t, dt, eye)) alive = true
      if (flashes.step(t, dt)) alive = true
      return alive
    },
    stop() {
      ht = -1
      zaps.stop()
      fence.stop()
      flashes.stop()
      k.stop()
    },
    dispose() {
      k.dispose()
    },
  }
}

/** Dois efeitos na mesma habilidade (a lâmina de sempre + a cadeia nova). */
function both(a: (ctx: AvContext) => SkillFx, b: (ctx: AvContext) => SkillFx) {
  return (ctx: AvContext): SkillFx => {
    const x = a(ctx)
    const y = b(ctx)
    return {
      mark(m, args) {
        x.mark(m, args)
        y.mark(m, args)
      },
      track(id, at) {
        x.track?.(id, at)
        y.track?.(id, at)
      },
      step(dt) {
        const p = x.step(dt)
        const q = y.step(dt)
        return p || q
      },
      stop() {
        x.stop()
        y.stop()
      },
      dispose() {
        x.dispose()
        y.dispose()
      },
    }
  }
}

// ─────────────────────────── INVESTIDA: raio-corda ───────────────────────────
// Um raio grosso (e um fino trançado) liga o PEITO dela ao do adversário a corrida inteira, como se a puxasse; faísca
// nas duas pontas, vento rasgando o chão atrás. Na chegada a corda estica, clareia e ARREBENTA: 5 pedaços dela estalam
// no adversário um atrás do outro, no ritmo do drip (0,75 s + 0,12).

const DASH_DRIP = { wait: 0.75, every: 0.12, parts: 5 }

function zephyraDash(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-zp-dash")
  const { scene } = ctx
  const H = () => heightOf(ctx)
  const ropes = new Zaps(k, "av-zp-rope", 2, 0.34, RAMP_EDGE, 16, 1.7)
  const snaps = new Zaps(k, "av-zp-snap", 8, 0.36)
  const flashes = new Flashes(k, "av-zp-dflash", 6)
  const sparks = sparksOf(k, "sparks", 60)
  const trail = k.part(stripMesh(scene, "av-zp-dtrail", 1, 1.0, 10), "ribbon", RAMP_WIND, { tex: k.tex("zp_wind_streak", true), scroll: [-2.4, 0], tile: [4, 1], noise: 0.6, taper: 0.5, gain: 0.85 }, null)
  trail.mesh.setEnabled(false)
  const start = new Vector3()
  const at = new Vector3()
  const foe = new Vector3()
  const a1 = new Vector3()
  const b1 = new Vector3()
  const tmp = new Vector3()
  let rope: Zap | null = null
  let thin: Zap | null = null
  let on = false
  let snapT = -1
  let snapN = 0
  let t = 0
  let fadeT = -1
  let puff = 0
  let yaw = 0

  const ends = () => {
    a1.set(at.x + Math.sin(yaw) * 0.25, H() * 0.62, at.z + Math.cos(yaw) * 0.25)
    b1.set(foe.x, FOE_CHEST, foe.z)
  }
  const lay = () => {
    const len = Math.max(0.05, Math.hypot(at.x - start.x, at.z - start.z))
    trail.mesh.position.set(start.x, 0.04, start.z)
    trail.mesh.rotation.set(0, Math.atan2(at.x - start.x, at.z - start.z) || yaw, 0)
    trail.mesh.scaling.set(1, 1, len)
  }

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        on = true
        snapT = -1
        fadeT = -1
        t = 0
        yaw = a.facing
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        if (a.aim) foe.set(a.aim.x, 0, a.aim.z)
        else foe.set(a.at.x + Math.sin(yaw) * 6, 0, a.at.z + Math.cos(yaw) * 6)
        ends()
        rope = ropes.hold(a1, b1, 1.4, 0.1)
        thin = ropes.hold(a1, b1, 0.55, 0.2)
        flashes.fire(a1, 1.2)
        flashes.fire(b1, 1.4)
        sparks.fire(b1, 12)
        trail.mesh.setEnabled(true)
        lay()
      } else if (m === "impact" || m === "end") {
        if (!on) return
        on = false
        if (a.aim) foe.set(a.aim.x, 0, a.aim.z)
        ends()
        // a corda clareia e arrebenta
        if (rope) {
          ropes.free(rope)
          rope = null
        }
        if (thin) {
          ropes.free(thin)
          thin = null
        }
        snaps.fire(a1, b1, 0.12, 2.0, 0.06)
        flashes.fire(b1, 2.0)
        sparks.fire(b1, 20)
        snapT = 0
        snapN = 0
        fadeT = 0
        if (m === "impact") ctx.shake(0.16)
      }
    },
    track(_id: number, p: Vector3) {
      if (!on) return
      at.set(p.x, 0, p.z)
      yaw = Math.atan2(foe.x - at.x, foe.z - at.z) || yaw
      lay()
    },
    step(dt: number) {
      t += dt
      const eye = ctx.eye()
      let alive = false
      if (on) {
        ends()
        if (rope) {
          rope.a.copyFrom(a1)
          rope.b.copyFrom(b1)
          rope.alpha = 0.95
        }
        if (thin) {
          thin.a.copyFrom(a1)
          thin.b.copyFrom(b1)
          thin.alpha = 0.7
        }
        trail.m.set(t, t, 0.7, 0, 1, 0)
        puff -= dt
        if (puff <= 0) {
          puff = 0.06
          sparks.fire(a1, 2)
          sparks.fire(b1, 3)
        }
        alive = true
      }
      // os 5 estalos: cada pedaço da corda (do mais perto dela para o mais perto dele) estala no adversário
      if (snapT >= 0) {
        snapT += dt
        while (snapN < DASH_DRIP.parts && snapT >= DASH_DRIP.wait + snapN * DASH_DRIP.every) {
          const f = (snapN + 1) / (DASH_DRIP.parts + 1)
          tmp.set(a1.x + (b1.x - a1.x) * f * 0.8, a1.y + 0.4 + Math.sin(Math.PI * f) * 0.6, a1.z + (b1.z - a1.z) * f * 0.8)
          snaps.fire(tmp, b1, 0.2, 1.3, 0.16)
          flashes.fire(b1, 1.3)
          sparks.fire(b1, 12)
          ctx.shake(0.08)
          snapN++
        }
        if (snapN >= DASH_DRIP.parts && snapT > DASH_DRIP.wait + DASH_DRIP.parts * DASH_DRIP.every + 0.3) snapT = -1
        else alive = true
      }
      if (fadeT >= 0) {
        fadeT += dt
        const u = clamp01((fadeT - 0.9) / 1.0)
        trail.m.set(t, 1, 0.7 * (1 - u), u, 1, 0)
        if (u >= 1) {
          trail.mesh.setEnabled(false)
          fadeT = -1
        } else alive = true
      }
      if (ropes.step(t, dt, eye)) alive = true
      if (snaps.step(t, dt, eye)) alive = true
      if (flashes.step(t, dt)) alive = true
      return alive
    },
    stop() {
      on = false
      snapT = fadeT = -1
      rope = thin = null
      ropes.stop()
      snaps.stop()
      flashes.stop()
      k.stop()
    },
    dispose() {
      k.dispose()
    },
  }
}

// ─────────────────────────── ESCUDO: funil de tempestade ───────────────────────────
// Do chão em volta dela sobe um FUNIL de vento (duas paredes girando em sentidos contrários, abrindo para cima) com 3
// raios PRESOS correndo na parede em espiral; selo da espiral dela no chão. Golpe recebido: um raio SALTA da parede no
// atacante (estalo + faísca) e o funil aperta. No fim o funil abre por cima e se desfaz para o alto.

function zephyraShield(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-zp-shield")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const walls = [RAMP_WIND, RAMP_EDGE].map((ramp, i) => {
    const p = k.part(tubeMesh(scene, `av-zp-funnel-${i}`, 0.62 + i * 0.12, 1.25 + i * 0.22, 1, 30, 4, 2.2 * (i ? -1 : 1)), "shell", ramp, { tex: k.tex("zp_wind_streak", true), scroll: [i ? -1.4 : 1.6, -1.2], tile: [2, 1], fresnel: 1.8, noise: 0.6, gain: i ? 0.28 : 0.36 }, null)
    p.mesh.setEnabled(false)
    return p
  })
  const sTex = sigilTex(scene, "av-zp-ssig", tier === "low" ? 256 : 512, "spiral")
  k.texs.push(sTex)
  const floor = k.part(quadMesh(scene, "av-zp-sfloor", 1), "radial", RAMP_EDGE, { tex: sTex, noise: 0.2, gain: 1.0, ring: 0.04 }, null)
  floor.mesh.setEnabled(false)
  const caught = new Zaps(k, "av-zp-caught", 3, 0.18, RAMP_EDGE, 10, 1.6)
  const back = new Zaps(k, "av-zp-back", 4, 0.38)
  const flashes = new Flashes(k, "av-zp-sflash", 4)
  const sparks = sparksOf(k, "sparks", 40)
  const at = new Vector3()
  const pa = new Vector3()
  const pb = new Vector3()
  const tmp = new Vector3()
  let held: Zap[] = []
  let t = 0
  let upT = -1
  let endT = -1
  let squeeze = 0
  let spin = 0

  /** ponto na parede do funil: ângulo a, altura v (0–1) */
  const wall = (a: number, v: number, out: Vector3) => {
    const r = (0.62 + 0.63 * v) * (H() / 1.9) * (1 - squeeze * 0.12)
    return out.set(at.x + Math.sin(a) * r, v * H() * 1.45, at.z + Math.cos(a) * r)
  }

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        at.set(a.at.x, 0, a.at.z)
        upT = 0
        endT = -1
        squeeze = 0
        for (const w of walls) w.mesh.setEnabled(true)
        floor.mesh.setEnabled(true)
        caught.stop()
        held = [0, 1, 2].map(() => caught.hold(at, at, 0.8, 0.14))
        sparks.fire(tmp.set(at.x, 0.3, at.z), 14)
        ctx.shake(0.1)
      } else if (m === "hit") {
        if (upT < 0) return
        squeeze = 1
        // o raio salta da parede (do lado do golpe) no atacante, 1,6 m para fora
        const ang = Math.atan2(a.at.x - at.x, a.at.z - at.z)
        wall(ang, 0.55, pa)
        pb.set(at.x + Math.sin(ang) * 2.6, Math.max(0.9, a.at.y), at.z + Math.cos(ang) * 2.6)
        back.fire(pa, pb, 0.24, 1.4, 0.16)
        flashes.fire(pa, 1.2)
        sparks.fire(pb, 12)
      } else if (m === "end") {
        if (upT < 0 || endT >= 0) return
        endT = 0
      }
    },
    track(_id: number, p: Vector3) {
      if (upT < 0) return
      at.set(p.x, 0, p.z)
    },
    step(dt: number) {
      t += dt
      const eye = ctx.eye()
      let alive = false
      if (upT >= 0) {
        upT += dt
        if (endT >= 0) endT += dt
        squeeze = Math.max(0, squeeze - dt * 2.2)
        spin += dt * (2.4 + squeeze * 3)
        const up = backOut(clamp01(upT / 0.3))
        const open = endT >= 0 ? ease(clamp01(endT / 0.7)) : 0
        const hk = H() / 1.9
        walls.forEach((w, i) => {
          w.mesh.position.set(at.x, 0.02, at.z)
          w.mesh.rotation.set(0, (i ? -1 : 1) * spin * (1 + i * 0.3), 0)
          // sobe dos pés; no fim abre por cima e sobe se desfazendo
          w.mesh.scaling.set(hk * (1 - squeeze * 0.12 + open * 0.7), H() * 1.45 * up * (1 + open * 0.5), hk * (1 - squeeze * 0.12 + open * 0.7))
          w.m.set(t, clamp01(upT / 0.3), (0.85 - i * 0.15) * (1 - open), open)
        })
        floor.mesh.position.set(at.x, 0.05, at.z)
        floor.mesh.scaling.setAll(hk * 3.0 * (0.5 + 0.5 * up))
        floor.mesh.rotation.y = -spin * 0.5
        floor.m.set(t, clamp01(upT / 0.3), 0.85 * (1 - open), open)
        // os raios presos correm em espiral na parede (cada um num terço, subindo e descendo)
        held.forEach((z, i) => {
          const a0 = spin * 1.3 + (i * Math.PI * 2) / 3
          const v0 = 0.15 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.3 + i * 2))
          wall(a0, v0, z.a)
          wall(a0 + 1.1, v0 + 0.35, z.b)
          z.alpha = up * (1 - open) * (0.8 + squeeze * 0.6)
        })
        if (Math.random() < 0.25) sparks.fire(wall(Math.random() * Math.PI * 2, Math.random(), tmp), 1)
        if (open >= 1) {
          upT = -1
          endT = -1
          for (const w of walls) w.mesh.setEnabled(false)
          floor.mesh.setEnabled(false)
          caught.stop()
          held = []
        } else alive = true
      }
      if (caught.step(t, dt, eye)) alive = true
      if (back.step(t, dt, eye)) alive = true
      if (flashes.step(t, dt)) alive = true
      return alive
    },
    stop() {
      upT = endT = -1
      held = []
      caught.stop()
      back.stop()
      flashes.stop()
      k.stop()
    },
    dispose() {
      k.dispose()
    },
  }
}

// ─────────────────────────── PODER: a Auriga salta de raio em raio ───────────────────────────
// Ela estica a mão (Kimodo de sempre) e um raio sai da mão e bate no chão perto do alvo: dali um raio CORRE pelo chão
// e risca a estrela de 7 pontas em volta dele, traço a traço (um caminho só, sem tirar o "lápis"). No golpe da regra
// (0,85 s) a Auriga não sobe andando: PISCA num clarão — um raio do céu cai num ponto ao lado do alvo e ela está ali,
// de meio-corpo sobre a nuvem, e dispara um raio nele; some num estalo e pisca do outro lado (1,2 s), dispara de novo;
// pisca uma 3ª vez atrás dele (1,55 s), ergue os braços ao céu e o raio GRANDE desce no alvo (1,9 s, dentro da tomada).
// A câmera não varre: CORTA seco a cada aparição (ombro → lado rente ao chão → de cima → aberta atrás). Raios menores
// estalam nele nas parcelas do dano. Fase pelo relógio da regra, momentos por flag.

const STAR_R = 2.05
const DRAW0 = 0.15
const DRAW1 = 0.75
const BLINK = [0.85, 1.2, 1.55]
const STRIKE = 1.9
const AURIGA = MAX_SUMMONS.zephyra?.file ?? ""

const ULT_CAMERA: CamKey[] = [
  // A: por cima do ombro, vendo o raio riscar a estrela
  { t: 0, yaw: 24, dist: 3.3, high: 1.3, look: 0.65, lead: 2.4, fov: 0.96 },
  { t: 0.83, yaw: 32, dist: 3.8, high: 1.45, look: 0.55, lead: 3.2, fov: 1.0 },
  // B (corte): de lado, rente ao chão, aberta
  { t: 0.85, yaw: 82, dist: 6.6, high: 0.4, look: 0.95, lead: 4.2, fov: 1.06 },
  { t: 1.18, yaw: 86, dist: 6.4, high: 0.45, look: 1.0, lead: 4.4, fov: 1.06 },
  // C (corte): de cima
  { t: 1.2, yaw: 118, dist: 5.4, high: 3.3, look: 0.15, lead: 4.6, fov: 1.08 },
  { t: 1.53, yaw: 124, dist: 5.6, high: 3.3, look: 0.15, lead: 4.6, fov: 1.08 },
  // D (corte): aberta, alta, atrás dela — vê a Auriga atrás do alvo e o raio grande
  { t: 1.55, yaw: 12, dist: 7.4, high: 2.3, look: 1.5, lead: 4.2, fov: 1.1 },
  { t: 2.7, yaw: 18, dist: 7.8, high: 2.2, look: 1.4, lead: 4.0, fov: 1.1 },
  { t: 3.3, yaw: 0, dist: 3.8, high: 1.0, look: 0.5, lead: 2, fov: 0.92 },
]

/** Um arquivo por cena. */
const auriLoads = new WeakMap<Scene, Promise<AssetContainer | null>>()
function aurigaFile(scene: Scene) {
  let p = auriLoads.get(scene)
  if (!p) {
    ensureLoaders()
    p = AURIGA ? LoadAssetContainerAsync(AURIGA, scene).catch(() => null) : Promise.resolve(null)
    auriLoads.set(scene, p)
  }
  return p
}

function zephyraUlt(ctx: AvContext): SkillFx {
  const k = new Kit(ctx, "av-zp-ult")
  const { scene, tier } = ctx
  const H = () => heightOf(ctx)
  const star = new Zaps(k, "av-zp-star", 7, 0.2, RAMP_EDGE, 9, 1.9)
  const zaps = new Zaps(k, "av-zp-uzap", 18, 0.42)
  const sky = new Zaps(k, "av-zp-usky", 4, 0.9, RAMP_EDGE, 16, 2.1)
  const flashes = new Flashes(k, "av-zp-uflash", 10)
  const sparks = sparksOf(k, "sparks", 90, 1.3)
  const runner = sparksOf(k, "runner", 40, 0.8)
  const cloud = k.burst(new Burst(scene, `${k.root.name}-cloud`, tier, { tex: k.smokeTex(), cap: 30, from: "#1a2c5c", to: "#03102b", size: [0.9, 1.8], life: [0.6, 1.2], speed: [0.3, 1.2], gravity: 0.3, smoke: true, spin: 1 }))
  const sTex = sigilTex(scene, "av-zp-usig", tier === "low" ? 512 : 1024, "spiral")
  k.texs.push(sTex)
  const seal = k.part(quadMesh(scene, "av-zp-useal", 1), "radial", RAMP_EDGE, { tex: sTex, noise: 0.15, gain: 1.2, ring: 0.05 }, null)
  seal.mesh.setEnabled(false)

  // a Auriga (aparição de meio-corpo da Zephyra): holograma de casca, um só, que pisca de lugar em lugar
  const holder = new TN("av-zp-auriga", scene)
  holder.setEnabled(false)
  const holo = new EnergyMaterial(scene, "av-zp-auriga-m", { mode: "shell", ramp: RAMP_EDGE, fresnel: 2.2, noise: 0.35, gain: 0.95 })
  holo.mat.needDepthPrePass = true
  holo.mat.backFaceCulling = true
  let group: AnimationGroup | null = null
  let hands: TN[] = []
  let disposed = false
  const ready = aurigaFile(scene).then((c) => {
    if (!c || disposed) return
    const e = c.instantiateModelsToScene((n) => `${n}-zp-ult`, false, { doNotInstantiate: true })
    for (const r of e.rootNodes) r.parent = holder
    const meshes = e.rootNodes.flatMap((r) => r.getChildMeshes(false)).filter((m) => m.getTotalVertices() > 0)
    for (const m of meshes) {
      m.material = holo.mat
      m.isPickable = false
      m.alwaysSelectAsActiveMesh = true
    }
    hands = e.rootNodes.flatMap((r) => r.getDescendants(false)).filter((n): n is TN => n instanceof TN && /^hand\.[LR]/.test(n.name))
    group = e.animationGroups[0] ?? null
    for (const g of e.animationGroups.slice(1)) g.stop()
    if (group) {
      group.start(false, 1)
      group.pause()
      group.goToFrame(group.from)
    }
  })

  const hero = new Vector3()
  const at = new Vector3()
  const chest = new Vector3()
  const hand = new Vector3()
  const tmp = new Vector3()
  const tmp2 = new Vector3()
  const verts = Array.from({ length: 7 }, () => new Vector3())
  const spots = [new Vector3(), new Vector3(), new Vector3()]
  let facing = 0
  let t = 0
  let rt = -1
  let clk = -1
  let clkRt = 0
  let dimK = 1
  let handZap = false
  let blinkN = 0
  let shotN = 0
  let struck = false
  let burstN = 0
  let drawn = 0
  let spark = 0
  let auriOn = false
  let auriT = 0
  let auriPose = 0.6
  let segs: Zap[] = []

  /** caminho da estrela {7/3}: v0 → v3 → v6 → v2 → v5 → v1 → v4 → v0 (um traço só) */
  const path = (s: number) => verts[(s * 3) % 7]
  const auriSize = () => H() * 1.75
  /** a mão da Auriga que aponta (ou o peito dela, se o arquivo não tem mão) */
  const auriHand = (out: Vector3) => {
    const h = hands[1] ?? hands[0]
    if (h && auriOn) return out.copyFrom(h.getAbsolutePosition())
    return out.set(holder.position.x + (at.x - holder.position.x) * 0.15, holder.position.y + auriSize() * 0.7, holder.position.z + (at.z - holder.position.z) * 0.15)
  }

  const blinkTo = (i: number) => {
    // some de onde estava num estalo
    if (auriOn) {
      tmp.set(holder.position.x, holder.position.y + auriSize() * 0.5, holder.position.z)
      flashes.fire(tmp, 2.2)
      sparks.fire(tmp, 20)
    }
    const p = spots[i]
    // o raio do céu cai no ponto e ela está ali, sobre a nuvem
    sky.fire(tmp.set(p.x + (Math.random() - 0.5), 11, p.z + (Math.random() - 0.5)), tmp2.set(p.x, 0, p.z), 0.24, 1.0, 0.07)
    flashes.fire(tmp.set(p.x, auriSize() * 0.6, p.z), 3.4)
    cloud.fire(tmp.set(p.x, 0.5, p.z), 8)
    sparks.fire(tmp.set(p.x, 0.4, p.z), 26)
    holder.position.set(p.x, 0.55, p.z)
    holder.rotation.y = Math.atan2(at.x - p.x, at.z - p.z)
    holder.scaling.setAll(auriSize() * (i === 2 ? 1.15 : 1))
    holder.setEnabled(!!group)
    auriOn = true
    auriT = 0
    auriPose = i === 2 ? 0.18 : 0.62
    ctx.shake(0.28)
  }
  const shoot = () => {
    auriHand(tmp)
    zaps.fire(tmp, chest, 0.26, 1.5, 0.12)
    zaps.fire(tmp, chest, 0.18, 0.7, 0.22)
    flashes.fire(chest, 2.0)
    sparks.fire(chest, 22)
    ctx.shake(0.18)
    ctx.hitStop(0.04)
  }
  const strike = () => {
    struck = true
    sky.fire(tmp.set(at.x + 0.4, 14, at.z - 0.3), chest, 0.4, 3.4, 0.06)
    sky.fire(tmp.set(at.x - 0.6, 13, at.z + 0.5), tmp2.set(at.x, 0, at.z), 0.32, 1.6, 0.1)
    // ramifica no chão (nunca explode redondo)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4
      const len = 1.6 + Math.random() * 1.4
      zaps.fire(tmp.set(at.x, 0.3, at.z), tmp2.set(at.x + Math.sin(ang) * len, 0.05, at.z + Math.cos(ang) * len), 0.32, 1.0, 0.2)
    }
    flashes.fire(chest, 4.5)
    flashes.fire(tmp.set(at.x, 0.4, at.z), 3.5)
    sparks.fire(chest, 50)
    cloud.fire(tmp.set(at.x, 0.4, at.z), 10)
    ctx.shake(0.65)
    ctx.hitStop(0.09)
  }

  return {
    ready,
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        facing = a.facing
        hero.copyFrom(a.at)
        if (a.aim) at.set(a.aim.x, 0, a.aim.z)
        else at.set(a.at.x + Math.sin(facing) * 6, 0, a.at.z + Math.cos(facing) * 6)
        facing = Math.atan2(at.x - hero.x, at.z - hero.z) || facing
        chest.set(at.x, FOE_CHEST, at.z)
        rt = 0
        clk = -1
        handZap = false
        blinkN = shotN = burstN = drawn = 0
        struck = false
        auriOn = false
        holder.setEnabled(false)
        // a estrela: 7 pontas, a primeira apontando para ela
        verts.forEach((v, i) => {
          const ang = facing + Math.PI + (i * Math.PI * 2) / 7
          v.set(at.x + Math.sin(ang) * STAR_R, 0.07, at.z + Math.cos(ang) * STAR_R)
        })
        // onde ela pisca: à direita, à esquerda (um pouco atrás do alvo) e atrás dele
        const rx = Math.cos(facing)
        const rz = -Math.sin(facing)
        const fx = Math.sin(facing)
        const fz = Math.cos(facing)
        spots[0].set(at.x + rx * 2.9 + fx * 0.5, 0, at.z + rz * 2.9 + fz * 0.5)
        spots[1].set(at.x - rx * 2.9 + fx * 0.5, 0, at.z - rz * 2.9 + fz * 0.5)
        spots[2].set(at.x + fx * 2.7, 0, at.z + fz * 2.7)
        star.stop()
        segs = []
      } else if (m === "impact") {
        if (rt >= 0 && blinkN === 0) clk = Math.max(clk, BLINK[0])
      }
    },
    clock(tr: number) {
      if (rt < 0) return
      clk = tr
      clkRt = rt
    },
    step(dt: number) {
      t += dt
      const eye = ctx.eye()
      let alive = false
      if (rt >= 0) {
        rt += dt
        const ph = clk >= 0 ? clk + (rt - clkRt) : rt
        // a tempestade fecha o céu (escurece) e volta no fim
        const want = rt < 0.2 ? 1 : rt < 3.0 ? 0.6 : 1
        dimK += (want - dimK) * Math.min(1, dt * (want < 1 ? 3.5 : 2.5))
        ctx.dim?.(dimK)
        handOf(ctx, hero, facing, hand)
        spark -= dt
        if (spark <= 0 && ph < 0.8) {
          spark = 0.05
          sparks.fire(hand, 2)
        }
        // da mão até a 1ª ponta da estrela
        if (!handZap && ph >= 0.1) {
          handZap = true
          zaps.fire(hand, verts[0], 0.24, 1.2, 0.14)
          flashes.fire(verts[0], 1.3)
          flashes.fire(hand, 0.9)
        }
        // o raio risca a estrela: um traço por vez, o atual cresce até a próxima ponta
        const du = clamp01((ph - DRAW0) / (DRAW1 - DRAW0)) * 7
        while (drawn < 7 && du > drawn) {
          segs.push(star.hold(path(drawn), path(drawn), 1.0, 0.07))
          drawn++
        }
        const fade = clamp01((ph - 2.5) / 0.6)
        star.items.forEach((z) => {
          if (z.t < 0) return
          z.alpha = (0.95 - 0.35 * fade) * (1 - fade)
        })
        if (drawn > 0) {
          for (let s = 0; s < drawn; s++) {
            const z = segs[s]
            if (z.t < 0) continue
            z.a.copyFrom(path(s))
            const part = clamp01(du - s)
            Vector3.LerpToRef(path(s), path(s + 1), part, z.b)
          }
          if (du < 7) {
            const s = Math.min(6, Math.floor(du))
            Vector3.LerpToRef(path(s), path(s + 1), du - s, tmp)
            runner.fire(tmp, 3)
          }
        }
        if (fade >= 1 && segs.length) {
          star.stop()
          segs = []
        }
        // o selo da espiral dela acende por baixo quando a estrela fecha; pulsa nas aparições
        if (du >= 7 && !seal.mesh.isEnabled() && fade < 1) {
          seal.mesh.setEnabled(true)
          seal.mesh.position.set(at.x, 0.06, at.z)
        }
        if (seal.mesh.isEnabled()) {
          const su = clamp01((ph - DRAW1) / 0.25)
          const pl = blinkN > 0 ? Math.max(0, 1 - (ph - BLINK[blinkN - 1]) / 0.25) : 0
          seal.mesh.scaling.setAll(STAR_R * 2.3 * (0.8 + 0.2 * ease(su)))
          seal.mesh.rotation.y -= dt * 0.8
          seal.m.gain(1.2 + pl * 1.2)
          seal.m.set(t, su, 0.7 * su * (1 - fade), fade)
          if (fade >= 1) seal.mesh.setEnabled(false)
        }
        // as 3 aparições (por flag) e o tiro de cada uma (0,1 s depois)
        while (blinkN < 3 && ph >= BLINK[blinkN]) blinkTo(blinkN++)
        while (shotN < 2 && shotN < blinkN && ph >= BLINK[shotN] + 0.1) {
          shoot()
          shotN++
        }
        if (!struck && ph >= STRIKE) strike()
        // a Auriga: entra num estalo (0,06 s), pose do clipe (aponta; na 3ª ergue os braços ao céu), some no fim
        if (auriOn) {
          auriT += dt
          const gone = clamp01((ph - 2.45) / 0.4)
          if (group) {
            if (blinkN === 3) auriPose = 0.18 + 0.32 * ease(clamp01((ph - BLINK[2]) / (STRIKE - BLINK[2])))
            group.goToFrame(group.from + (group.to - group.from) * auriPose)
          }
          const pop = clamp01(auriT / 0.06)
          const flick = auriT < 0.12 && Math.random() < 0.3 ? 0.4 : 1
          const pl = struck ? Math.max(0, 1 - (ph - STRIKE) / 0.3) : 0
          holo.gain(0.95 + pl * 0.8)
          holo.set(t, pop, (0.3 + 0.7 * pop) * flick * (1 - gone), gone)
          if (Math.random() < 0.3) sparks.fire(tmp.set(holder.position.x, holder.position.y + auriSize() * Math.random(), holder.position.z), 1)
          if (gone >= 1) {
            auriOn = false
            holder.setEnabled(false)
          }
        }
        // raios menores estalam nele nas parcelas do dano (0,25 s + 0,17 depois do golpe)
        while (burstN < 10 && ph >= BLINK[0] + 0.25 + burstN * 0.17) {
          const ang = Math.random() * Math.PI * 2
          tmp.set(at.x + Math.sin(ang) * 0.9, FOE_CHEST + 1.6, at.z + Math.cos(ang) * 0.9)
          tmp2.set(at.x + Math.sin(ang) * 0.2, FOE_CHEST * (0.5 + Math.random() * 0.4), at.z + Math.cos(ang) * 0.2)
          zaps.fire(tmp, tmp2, 0.14, 0.6, 0.2)
          sparks.fire(tmp2, 6)
          burstN++
        }
        if (rt > 4.0 && dimK > 0.995) {
          ctx.dim?.(1)
          rt = -1
          holder.setEnabled(false)
          seal.mesh.setEnabled(false)
        } else alive = true
      }
      if (star.step(t, dt, eye)) alive = true
      if (zaps.step(t, dt, eye)) alive = true
      if (sky.step(t, dt, eye)) alive = true
      if (flashes.step(t, dt)) alive = true
      return alive
    },
    stop() {
      if (rt >= 0) ctx.dim?.(1)
      rt = -1
      dimK = 1
      auriOn = false
      holder.setEnabled(false)
      star.stop()
      zaps.stop()
      sky.stop()
      flashes.stop()
      k.stop()
    },
    dispose() {
      disposed = true
      holder.dispose()
      holo.dispose()
      k.dispose()
    },
  }
}

const rest = ({ dash, shield, ult }: ReturnType<typeof familySkills>) => {
  // Deuses diferentes (18/12): os 3 efeitos são da coreografia nova (acima); corpo, clipes e sons ficam os dela
  dash.fx = zephyraDash
  dash.drip = DASH_DRIP
  shield.fx = zephyraShield
  shield.sfx = { ...shield.sfx, cast: [{ id: "zp_shield_up" }, { id: "zp_shield_loop", loop: true, gain: 0.45, at: 0.15 }] }
  shield.loops = ["zp_shield_loop"]
  ult.sfx = { cast: [{ id: "zp_ult_charge" }, { id: "zp_ult_wheel", at: 0.7 }], impact: [{ id: "zp_ult_impact", gain: 1.15 }], end: [{ id: "zp_ult_tail" }] }
  // a Auriga (aparição dela) salta de raio em raio; câmera em cortes secos (antes: maxUlt + MAX_CAMERA_OPEN)
  ult.fx = zephyraUlt
  ult.own = { camera: ULT_CAMERA }
  // Kimodo "zp_ult3b" (07/12): passo longo com a perna direita e a mão direita esticada à frente.
  // Trecho 0,1–0,72 do clipe (1,4 s) em 0,95 s: fundo do passo ~0,72 s, congela até o dano
  ult.kimodo = { clip: "KzUlt", from: 0.1, to: 0.72, dur: 0.95 }
  return { dash, shield, ult }
}

export const ZEPHYRA_KIT: AvKit = {
  id: "zephyra",
  bodies: ["zephyra"],
  profile: {
    id: "zephyra",
    // leve: respira rápido e curto, quase não balança; peito aberto, queixo erguido
    breath: { rate: 0.32, chest: 1.6, shoulder: 1.2, combatK: 1.5 },
    sway: { deg: 1.2, period: 3.4 },
    lean: { k: 1.6, max: 12, settle: 9 },
    look: { yaw: 55, pitch: 18, speed: 7 },
    stance: { spine: [-2, 0, 0], chest: [-4, 0, 0], head: [-3, 0, 0] },
  },
  moves: { guard: "RIdle", win: "RArea2" },
  kimodoMoves: { guard: "KzIdle" },
  skills: {
    slash: {
      slot: "slash",
      // varrida de maga da direita para a esquerda (o arco do vento sai do gesto)
      body: { clip: "RAtk2", from: 0.15, to: 0.75 },
      // Kimodo: o pulso direito chicoteia a 40% do clipe → trecho 0,12–0,82 põe o chicote no disparo (0,22 de 0,55 s)
      kimodo: { clip: "KzSlash", from: 0.12, to: 0.82 },
      // o clipe girava o corpo 82° no lugar (terminava de lado): direção do quadril travada no make_anim_glb; a torção vem da pose
      kimodoPose: true,
      // tronco torce para trás na carga (antecipação) e chicoteia no lançamento (0,22 s = fireAt)
      pose: [
        { t: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
        { t: 0.16, spine: [4, -18, 4], chest: [-6, -14, 0], head: [-4, 10, 0], shrug: [0, 6] },
        { t: 0.24, spine: [-6, 22, -3], chest: [4, 16, 0], head: [2, -8, 0], shrug: [0, -4] },
        { t: 0.42, spine: [-2, 8, 0], chest: [0, 4, 0], head: [0, -2, 0] },
        { t: 0.6, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
      ],
      sfx: {
        cast: [{ id: "zp_slash_cast", at: 0.12, gain: 1 }],
        spawn: [{ id: "zp_slash_travel", loop: true, gain: 0.55 }],
        impact: [{ id: "zp_slash_impact", gain: 1.1 }],
      },
      loops: ["zp_slash_travel"],
      // 18/12: a lâmina de sempre + o raio em cadeia nos 4 para-raios
      fx: both(windSlash, chainFx),
      hitMark: true,
    },
    // corpo, clipes e sons da receita da tempestade; os efeitos da Investida, do Escudo e do Poder são os de 18/12 (rest)
    ...rest(familySkills(signatureOf("zephyra"), FAMILY_LOOK.storm, "zp", (l) => `zp_${l}`)),
  },
  sounds: ["zp_slash_cast", "zp_slash_travel", "zp_slash_impact", "zp_dash", "zp_dash_end", "zp_shield_up", "zp_shield_loop", "zp_shield_hit", "zp_shield_off", "zp_ult_charge", "zp_ult_wheel", "zp_ult_impact", "zp_ult_tail"],
  textures: ["zp_wind_streak", "zp_bolt", "zp_vortex", "zp_spark"],
}
