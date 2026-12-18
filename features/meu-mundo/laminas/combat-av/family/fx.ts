// features/meu-mundo/laminas/combat-av/family/fx.ts — os efeitos do elenco pela RECEITA da família (Combat AV, 07/12).
//
// Um efeito por slot, montado com a família (looks.ts: matéria, textura, peso, forma do escudo e do
// rastro) e a assinatura do personagem (pal = cor; strike = silhueta do Corte). Mesmo contrato do
// piloto (SkillFx): nasce no warm, vive escondido, as marcas da regra acendem, `step` anima.
//
// Formas do Corte (Signature.strike):
//   arco   moon / sword / cross / wave / bolt / none — crescente voando (cross = dois, em X)
//   giro   spin / disc / spokes                      — disco girando no ar
//   orbe   blast / rain                               — bola (rain = três) com rabo
//   chão   smash                                      — fileira de lascas brotando até o alvo
// Escudo (FamilyLook.shield): spiral (fitas de vento/água/sombra/folhas), plates (placas de pedra/gelo),
// dome (casca de luz/engrenagem/prisma), flames (cone de fogo), orbit (fitas girando: sangue, guerra).
// Investida (FamilyLook.dash): streak (fita no chão), bolt (raio rasteiro), dust (poeira), smoke (fumaça).
// Poder: só a aura de carga no corpo e o clarão da liberação — o grande final (aparição, peça, chão)
// segue no diretor da assinatura (signature-fx), para não desenhar o poder duas vezes.

import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import type { Signature } from "../../abilities/signatures"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial, type EnergyMode } from "../energy-material"
import { arcMesh, boltPoints, BoltRibbon, quadMesh, shardMesh, stripMesh, tubeMesh } from "../geo"
import { avTex, Burst, TEX_BASE } from "../parts"
import type { FamilyLook } from "./looks"
import { avGrowth, joinGrowth, leaveGrowth, type Grows } from "../growth"

export type Ramp = [string, string, string]
/** Rampa principal (escuro, quente, topo) e de borda (escuro, corpo, borda). */
export const rampOf = (s: Signature): Ramp => [s.pal[0], s.pal[2], s.pal[4]]
export const edgeOf = (s: Signature): Ramp => [s.pal[0], s.pal[1], s.pal[3]]

/** Uma malha + material que nascem juntos e somem juntos. */
interface Part {
  mesh: Mesh
  m: EnergyMaterial
}

/** Ordem em que as peças entram com a idade: fitas/rastros, grãos, chão e brilho, peças sólidas. */
export type GrowKind = 0 | 1 | 2 | 3
/** A 1ª peça depois do rastro entra com esta idade (o resto se espalha até o adulto = 1). */
const GROW_FROM = 0.08

export class Kit implements Grows {
  readonly parts: Part[] = []
  readonly texs: Texture[] = []
  readonly bursts: Burst[] = []
  readonly root: TransformNode
  readonly foe: boolean
  /** Fila do crescimento (growth.ts): cada peça e quando ela aparece. */
  private readonly grows: { kind: GrowKind; on: (vis: boolean) => void }[] = []
  constructor(
    readonly ctx: AvContext,
    name: string,
  ) {
    this.root = new TransformNode(name, ctx.scene)
    this.foe = !!ctx.foe
    joinGrowth(ctx.scene, this)
  }
  /** Põe uma peça na fila do crescimento (Solids e as partes do Kit entram sozinhas). */
  grow(kind: GrowKind, on: (vis: boolean) => void) {
    this.grows.push({ kind, on })
    this.refresh()
  }
  /**
   * Acende só o que a idade alcança: o 1º rastro sempre (o "rastrinho" do 1º dia); o resto, na ordem
   * fitas → grãos → chão/brilho → sólidos, entra espalhado entre GROW_FROM e o adulto (1 = tudo).
   */
  refresh(g = avGrowth(this.ctx.scene, this.foe)) {
    const list = this.grows
    if (!list.length) return
    const first = Math.max(0, list.findIndex((e) => e.kind === 0))
    list[first].on(true)
    const rest = list.map((e, i) => ({ e, i })).filter((x) => x.i !== first)
    rest.sort((a, b) => a.e.kind - b.e.kind || a.i - b.i)
    const n = rest.length
    rest.forEach((x, j) => x.e.on(g >= GROW_FROM + ((1 - GROW_FROM) * (j + 1)) / n - 1e-6))
  }
  tex(id: string, wrap = false) {
    const t = avTex(this.ctx.scene, id, this.ctx.tier, wrap)
    this.texs.push(t)
    return t
  }
  /** Poeira/fumaça com alfa de verdade (a máscara em fundo preto viraria quadrado escuro). */
  smokeTex() {
    const t = new Texture(`${TEX_BASE}gl_dust-a${this.ctx.tier === "low" ? "-128" : ""}.webp`, this.ctx.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
    this.texs.push(t)
    return t
  }
  part(mesh: Mesh, mode: EnergyMode, ramp: Ramp, o: Partial<ConstructorParameters<typeof EnergyMaterial>[2]> = {}, parent: TransformNode | null = this.root) {
    const m = new EnergyMaterial(this.ctx.scene, `${mesh.name}-m`, { mode, ramp, twoSided: true, ...o })
    mesh.material = m.mat
    if (parent) mesh.parent = parent
    const p = { mesh, m }
    this.parts.push(p)
    this.grow(mode === "ribbon" ? 0 : 2, (vis) => (mesh.isVisible = vis))
    return p
  }
  burst(b: Burst) {
    this.bursts.push(b)
    this.grow(1, (vis) => (b.muted = !vis))
    return b
  }
  hide() {
    for (const p of this.parts) p.mesh.setEnabled(false)
  }
  stop() {
    this.hide()
    for (const b of this.bursts) b.stop()
  }
  dispose() {
    leaveGrowth(this.ctx.scene, this)
    for (const p of this.parts) {
      p.m.dispose()
      p.mesh.dispose()
    }
    for (const b of this.bursts) b.dispose()
    for (const t of this.texs) t.dispose()
    this.root.dispose()
  }
}

const N = (k: Kit) => k.root.name

/** Grãos do impacto: brilho (aditivo) ou fumaça, pela família. */
function grains(k: Kit, look: FamilyLook, s: Signature, name: string, cap: number, speed: [number, number]) {
  const smoke = look.smoke
  return k.burst(
    new Burst(k.ctx.scene, `${N(k)}-${name}`, k.ctx.tier, {
      tex: smoke ? k.smokeTex() : k.tex(look.grain),
      cap,
      from: smoke ? s.pal[3] : s.pal[4],
      to: smoke ? s.pal[1] : s.pal[2],
      // prova 07/12: fumaça de 1,6 m cobria o corpo nas famílias leves; grande só na pedra
      size: smoke ? (look.sfx === "stone" ? [0.6, 1.6] : [0.3, 0.8]) : [0.08, 0.24],
      life: smoke ? [0.5, 1.1 + look.weight * 0.4] : [0.15, 0.4],
      speed,
      gravity: smoke ? 0.4 : look.gravity,
      smoke,
      up: smoke,
      spin: smoke ? 1.2 : 0,
      stretch: !smoke,
    }),
  )
}

/** Clarão + marca no chão + grãos: o acerto de todo slot. */
export function impactSet(k: Kit, look: FamilyLook, s: Signature, size: number) {
  const ramp = rampOf(s)
  const flash = k.part(quadMesh(k.ctx.scene, `${N(k)}-flash`, size, true), "plane", edgeOf(s), { tex: k.tex(look.grain), noise: 0, gain: 1.6 }, null)
  flash.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
  const mark = k.part(quadMesh(k.ctx.scene, `${N(k)}-mark`, size * 1.4), "radial", ramp, { tex: k.tex(look.ground), noise: 0.4, gain: 1.2, ring: 0.12 }, null)
  const sparks = grains(k, look, s, "hit", 36, [3, 8 - look.weight * 3])
  let t = -1
  return {
    fire(at: Vector3) {
      t = 0
      flash.mesh.position.copyFrom(at)
      flash.mesh.setEnabled(true)
      mark.mesh.position.set(at.x, 0.04, at.z)
      mark.mesh.setEnabled(true)
      sparks.fire(at, 36)
    },
    /** true enquanto aparece. */
    step(dt: number, time: number) {
      if (t < 0) return false
      t += dt
      const life = 0.45 + look.weight * 0.6
      flash.mesh.scaling.setAll(0.6 + t * 5)
      flash.m.set(time, t, Math.max(0, 1 - t / 0.12), 0)
      if (t > 0.12) flash.mesh.setEnabled(false)
      const u = Math.min(1, t / life)
      mark.mesh.scaling.setAll(0.5 + Math.min(1, t / 0.15) * 0.5)
      mark.m.set(time, Math.min(1, t / 0.2), 1 - u, u)
      if (u >= 1) {
        mark.mesh.setEnabled(false)
        t = -1
        return false
      }
      return true
    },
  }
}

// ───────────────────────────────── CORTE ─────────────────────────────────

type SlashForm = "arc" | "spin" | "orb" | "ground" | "beam"
/** 10/12 (Alex: "estilo Solar Beam"): o Corte da Brasa e da Manopla é um RAIO contínuo da mão até o alvo. */
const BEAM_SLASH = new Set(["line_brasa", "line_manopla"])
const formOf = (s: Signature): SlashForm => BEAM_SLASH.has(s.id) ? "beam" : (s.strike === "spin" || s.strike === "disc" || s.strike === "spokes" ? "spin" : s.strike === "blast" || s.strike === "rain" ? "orb" : s.strike === "smash" ? "ground" : "arc")

export function familySlash(look: FamilyLook, sig: Signature) {
  return (ctx: AvContext): SkillFx => {
    const k = new Kit(ctx, `av-${sig.id}-slash`)
    const { scene, tier } = ctx
    const hi = tier !== "low"
    const ramp = rampOf(sig)
    const edge = edgeOf(sig)
    const form = formOf(sig)
    const streak = k.tex(look.streak, true)
    const body: Part[] = []
    if (form === "arc") {
      const narrow = sig.strike === "sword"
      const wave = sig.strike === "wave"
      const a = k.part(arcMesh(scene, `${N(k)}-arc`, narrow ? 1.7 : 1.45, narrow ? 1.7 : 2.5, narrow ? 0.6 : 0.95, 26, sig.strike === "moon" ? 0.35 : 0.15), "ribbon", ramp, { tex: streak, scroll: [-3, 0], tile: [2, 1], noise: 0.5, taper: 1.1, gain: 1.45 })
      if (wave) a.mesh.position.y = -0.7
      body.push(a)
      if (sig.strike === "cross") {
        a.mesh.rotation.z = 0.55
        const b = k.part(arcMesh(scene, `${N(k)}-arc2`, 1.45, 2.5, 0.95, 26, 0.15), "ribbon", ramp, { tex: streak, scroll: [-3, 0], tile: [2, 1], noise: 0.5, taper: 1.1, gain: 1.45 })
        b.mesh.rotation.z = -0.55
        body.push(b)
      } else if (hi) {
        const e = k.part(arcMesh(scene, `${N(k)}-echo`, 1.9, 2.2, 0.4, 22, 0.3), "ribbon", edge, { tex: streak, scroll: [-5, 0], tile: [3, 1], noise: 0.7, taper: 2.2, gain: 1 })
        e.mesh.position.z = -0.35
        body.push(e)
      }
    } else if (form === "spin") {
      const d = k.part(arcMesh(scene, `${N(k)}-disc`, 0.95, Math.PI * 1.85, sig.strike === "spokes" ? 0.25 : 0.55, 32, 0), "ribbon", ramp, { tex: streak, scroll: [-6, 0], tile: [3, 1], noise: 0.4, taper: 0.6, gain: 1.5 })
      body.push(d)
      if (sig.strike === "spokes")
        for (let i = 0; i < 3; i++) {
          const sp = k.part(stripMesh(scene, `${N(k)}-spoke${i}`, 0.95, 0.12, 3), "ribbon", edge, { noise: 0.2, taper: 0.3, gain: 1.4 })
          sp.mesh.parent = d.mesh
          sp.mesh.rotation.y = (i / 3) * Math.PI * 2
          body.push(sp)
        }
    } else if (form === "orb") {
      const n = sig.strike === "rain" ? 3 : 1
      for (let i = 0; i < n; i++) {
        const o = k.part(quadMesh(scene, `${N(k)}-orb${i}`, n > 1 ? 0.9 : 1.5, true), "plane", ramp, { tex: k.tex(look.grain), noise: 0.2, gain: 1.7 })
        o.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
        if (n > 1) o.mesh.position.set((i - 1) * 0.8, (i % 2) * 0.4, -Math.abs(i - 1) * 0.5)
        body.push(o)
      }
      const tail = k.part(stripMesh(scene, `${N(k)}-tail`, 1, 0.7, 6), "ribbon", edge, { tex: streak, scroll: [-2, 0], tile: [2, 1], noise: 0.5, taper: 0.4, gain: 1.1 })
      tail.mesh.rotation.y = Math.PI
      body.push(tail)
    }
    // chão: lascas brotando a cada passo do caminho (pedra, gelo, cristal, raiz)
    const NS = form === "ground" ? (hi ? 9 : 6) : 0
    const shardMode: EnergyMode = look.smoke && look.sfx === "stone" ? "rock" : "shell"
    const shards = Array.from({ length: NS }, (_, i) => {
      const p = k.part(shardMesh(scene, `${N(k)}-shard${i}`, 0.32, 1.1 + (i % 3) * 0.3), shardMode, ramp, { tex: k.tex(look.shell, true), tile: [1, 2], gain: 1.3, fresnel: 2 }, null)
      return { ...p, born: -1, at: new Vector3() }
    })
    const trail = k.part(stripMesh(scene, `${N(k)}-trail`, 1, form === "ground" ? 0.8 : 1.1, 10), "ribbon", ramp, { tex: streak, scroll: [-2, 0], tile: [4, 1], noise: 0.6, taper: 0.5, gain: 0.8 }, null)
    // raios na borda (tempestade, prisma)
    const bolts = look.bolts
      ? Array.from({ length: hi ? 3 : 2 }, (_, i) => {
          const r = new BoltRibbon(scene, `${N(k)}-bolt${i}`, 9, 0.12)
          const m = new EnergyMaterial(scene, `${N(k)}-bolt-m${i}`, { mode: "ribbon", ramp: edge, noise: 0.2, taper: 0.4, gain: 1.6, twoSided: true })
          r.mesh.material = m.mat
          k.parts.push({ mesh: r.mesh as Mesh, m })
          return { r, m, pts: [] as Vector3[] }
        })
      : []
    // RAIO (Brasa e Manopla): casca, núcleo claro e espiral por fora, da mão até a ponta do Corte, com o clarão na
    // ponta. A grossura é a regra das duas linhas: jovem bem fininho, adulto muito mais largo (pela altura do corpo).
    const isBeam = form === "beam"
    const bRoot = isBeam ? new TransformNode(`${N(k)}-bm`, scene) : null
    if (bRoot) bRoot.rotationQuaternion = new Quaternion()
    const bTex = isBeam ? k.tex("zp_wind_streak", true) : null
    const bShell = bRoot ? k.part(tubeMesh(scene, `${N(k)}-bms`, 1, 1, 1, hi ? 20 : 12, 2), "shell", ramp, { tex: bTex, scroll: [0.4, -6], fresnel: 0.5, noise: 0.3, gain: 1.8 }, bRoot) : null
    const bCore = bRoot ? k.part(tubeMesh(scene, `${N(k)}-bmc`, 1, 1, 1, hi ? 14 : 8, 2), "shell", [ramp[1], ramp[2], ramp[2]], { tex: bTex, scroll: [-0.8, -9], fresnel: 0.05, gain: 3 }, bRoot) : null
    const bSpiral = bRoot && hi ? k.part(tubeMesh(scene, `${N(k)}-bmw`, 1, 1, 1, 16, 8, Math.PI * 6), "shell", edge, { tex: bTex, scroll: [3, -4], fresnel: 2.2, noise: 0.5, gain: 1.2 }, bRoot) : null
    const bHead = isBeam ? k.part(quadMesh(scene, `${N(k)}-bmh`, 1, true), "plane", ramp, { tex: k.tex(look.grain), noise: 0.2, gain: 2 }, null) : null
    if (bHead) bHead.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
    const beamParts = [bShell, bCore, bSpiral, bHead].filter((p): p is Part => !!p)
    for (const p of beamParts) p.mesh.setEnabled(false)
    /** Raio do feixe (m): jovem (≈1,7 m) fininho, adulto (≈2,8 m) bem largo. */
    const beamR = () => (ctx.bodyHeight() >= 2.2 ? 0.38 : 0.09)
    const bFrom = new Vector3()
    const bDir = new Vector3()
    const drawBeam = (w: number, alpha: number, dissolve: number) => {
      if (!bRoot || !bShell || !bCore) return
      const hp = ctx.hand?.()
      bFrom.copyFrom(hp ?? handAt)
      bDir.copyFrom(at).subtractInPlace(bFrom)
      const len = Math.max(0.05, bDir.length())
      bDir.scaleInPlace(1 / len)
      Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, bDir, bRoot.rotationQuaternion!)
      bRoot.position.copyFrom(bFrom)
      const r = beamR() * w * (1 + 0.1 * Math.sin(t * 40))
      bShell.mesh.scaling.set(r, len, r)
      bShell.m.set(t, 1, alpha, dissolve * 0.8)
      bCore.mesh.scaling.set(r * 0.5, len, r * 0.5)
      bCore.m.set(t, 1, alpha, dissolve * 0.6)
      if (bSpiral) {
        bSpiral.mesh.scaling.set(r * 1.3, len, r * 1.3)
        bSpiral.m.set(t, 1, 0.9 * alpha, dissolve)
      }
      if (bHead) {
        bHead.mesh.position.copyFrom(at)
        bHead.mesh.scaling.setAll(r * 6)
        bHead.m.set(t, 1, alpha, dissolve)
      }
    }
    const hand = grains(k, look, sig, "hand", 14, [1, 3])
    const hit = impactSet(k, look, sig, 3 + look.weight)
    const start = new Vector3()
    const at = new Vector3()
    const handAt = new Vector3()
    let yaw = 0
    let t = 0
    let phase: "idle" | "charge" | "fly" | "hit" = "idle"
    let flyT = 0
    let hitT = 0
    let jitter = 0
    let nextShard = 0
    const ea = new Vector3()
    const eb = new Vector3()
    const edgeAt = (u: number, out: Vector3) => {
      const a = -1.2 + 2.4 * u
      const lx = Math.sin(a) * 1.9
      const lz = Math.cos(a) * 1.9
      return out.set(at.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), at.y + Math.sin(Math.PI * u) * 0.2, at.z - lx * Math.sin(yaw) + lz * Math.cos(yaw))
    }
    const life = 0.45 + look.weight * 0.5
    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          phase = "charge"
          t = 0
          handAt.copyFrom(a.hand ?? a.at.add(new Vector3(0, 1.5, 0)))
          hand.fire(handAt, 10)
        } else if (m === "spawn") {
          phase = "fly"
          flyT = 0
          nextShard = 0
          yaw = a.facing
          start.copyFrom(a.at)
          at.copyFrom(a.at)
          k.root.position.copyFrom(at)
          k.root.rotation.y = yaw
          for (const p of body) p.mesh.setEnabled(true)
          for (const b of bolts) b.r.mesh.setEnabled(true)
          for (const p of beamParts) p.mesh.setEnabled(true)
          if (!isBeam) trail.mesh.setEnabled(true)
          trail.mesh.position.set(start.x, 0.03, start.z)
          trail.mesh.rotation.y = yaw
        } else if (m === "impact" || m === "end") {
          if (m === "impact") {
            at.copyFrom(a.at)
            hit.fire(at)
            ctx.shake(0.12 + look.weight * 0.2)
            ctx.hitStop(0.04 + look.weight * 0.05)
          }
          phase = "hit"
          hitT = 0
        }
      },
      track(_id: number, p: Vector3) {
        at.copyFrom(p)
        k.root.position.copyFrom(at)
        // chão: uma lasca a cada 0,7 m andados
        if (NS) {
          const d = Math.hypot(at.x - start.x, at.z - start.z)
          while (nextShard * 0.7 < d) {
            const sh = shards[nextShard % NS]
            const f = (nextShard * 0.7) / Math.max(d, 0.01)
            sh.at.set(start.x + (at.x - start.x) * f, 0, start.z + (at.z - start.z) * f)
            sh.mesh.position.copyFrom(sh.at)
            sh.mesh.rotation.set(0.25 * Math.sin(nextShard * 3.1), nextShard * 1.7, 0.25 * Math.cos(nextShard * 2.3))
            sh.mesh.setEnabled(true)
            sh.born = t
            nextShard++
          }
        }
      },
      step(dt: number) {
        t += dt
        jitter -= dt
        const rejag = jitter <= 0
        if (rejag) jitter = 0.05
        const eye = ctx.eye()
        let alive = hit.step(dt, t)
        for (const sh of shards) {
          if (sh.born < 0) continue
          const u = t - sh.born
          const grow = Math.min(1, u / 0.08)
          const sink = Math.max(0, (u - 0.35 - look.weight * 0.4) / 0.3)
          sh.mesh.scaling.set(1, Math.max(0.01, grow * (1 - sink)), 1)
          sh.m.set(t, u, 1 - sink, sink)
          if (sink >= 1) {
            sh.mesh.setEnabled(false)
            sh.born = -1
          } else alive = true
        }
        if (phase === "charge") {
          if (t < 0.25 && Math.random() < 0.5) hand.fire(handAt, 2)
          return true
        }
        if (phase === "fly") {
          flyT += dt
          const open = Math.min(1, flyT / 0.07)
          k.root.scaling.set(0.6 + 0.4 * open, 1, 0.6 + 0.4 * open)
          if (form === "spin") body[0].mesh.rotation.y += dt * 22
          for (const p of body) p.m.set(t, flyT, open, 0)
          for (const [i, b] of bolts.entries()) {
            if (rejag) {
              const u0 = (i / bolts.length) * 0.7 + Math.random() * 0.15
              boltPoints(edgeAt(u0, ea), edgeAt(u0 + 0.25, eb), 9, 0.12, b.pts)
              b.r.update(b.pts, eye, 0.7 + Math.random() * 0.6)
            }
            b.m.set(t, flyT, 0.9, 0)
          }
          trail.mesh.scaling.z = Math.max(0.01, Math.hypot(at.x - start.x, at.z - start.z))
          trail.m.set(t, flyT, 0.5, Math.max(0, flyT - 0.25) * 2)
          drawBeam(0.4 + 0.6 * open, 1, 0)
          return true
        }
        if (phase === "hit") {
          hitT += dt
          const d = Math.min(1, hitT / 0.12)
          for (const p of body) p.m.set(t, 1, 1 - d * 0.5, d)
          if (d >= 1) {
            for (const p of body) p.mesh.setEnabled(false)
            for (const b of bolts) b.r.mesh.setEnabled(false)
          }
          trail.m.set(t, 1, 0.5 * Math.max(0, 1 - hitT / life), Math.min(1, 0.3 + hitT * 1.6))
          if (hitT > life) trail.mesh.setEnabled(false)
          // o raio segura um instante no alvo e afina até sumir
          if (isBeam) {
            const f = Math.min(1, Math.max(0, (hitT - 0.12) / 0.25))
            if (f < 1) drawBeam(1 - f, 1 - f, f)
            else for (const p of beamParts) p.mesh.setEnabled(false)
          }
          if (hitT > life && !alive) {
            phase = "idle"
            return false
          }
          return true
        }
        return alive
      },
      stop() {
        k.stop()
        for (const sh of shards) sh.born = -1
        phase = "idle"
      },
      dispose() {
        k.dispose()
        bRoot?.dispose()
      },
    }
  }
}

// ──────────────────────────────── INVESTIDA ────────────────────────────────

export function familyDash(look: FamilyLook, sig: Signature) {
  return (ctx: AvContext): SkillFx => {
    const k = new Kit(ctx, `av-${sig.id}-dash`)
    const { scene } = ctx
    const ramp = rampOf(sig)
    const trail = k.part(stripMesh(scene, `${N(k)}-trail`, 1, 1.2, 10), "ribbon", ramp, { tex: k.tex(look.streak, true), scroll: [-4, 0], tile: [3, 1], noise: 0.55, taper: 0.4, gain: 1.2 }, null)
    // o rastro de pé: a mesma fita, em pé, na altura do peito (silhueta da passagem)
    const wake = look.dash === "dust" || look.dash === "smoke" ? null : k.part(stripMesh(scene, `${N(k)}-wake`, 1, 1.1, 10), "ribbon", edgeOf(sig), { tex: k.tex(look.streak, true), scroll: [-6, 0], tile: [3, 1], noise: 0.6, taper: 0.3, gain: 0.9 }, null)
    const bolt = look.dash === "bolt" ? new BoltRibbon(scene, `${N(k)}-bolt`, 12, 0.22) : null
    const boltM = bolt ? new EnergyMaterial(scene, `${N(k)}-bolt-m`, { mode: "ribbon", ramp: edgeOf(sig), noise: 0.15, taper: 0.4, gain: 1.8, twoSided: true }) : null
    if (bolt && boltM) {
      bolt.mesh.material = boltM.mat
      k.parts.push({ mesh: bolt.mesh as Mesh, m: boltM })
    }
    const kick = grains(k, look, sig, "kick", look.smoke ? 20 : 26, [1, 4])
    const end = impactSet(k, look, sig, 2.4)
    const start = new Vector3()
    const at = new Vector3()
    const pts: Vector3[] = []
    let yaw = 0
    let t = 0
    let on = false
    let fade = -1
    let puff = 0
    let jitter = 0
    const place = () => {
      const len = Math.max(0.01, Math.hypot(at.x - start.x, at.z - start.z))
      yaw = Math.atan2(at.x - start.x, at.z - start.z) || yaw
      trail.mesh.position.set(start.x, 0.03, start.z)
      trail.mesh.rotation.y = yaw
      trail.mesh.scaling.z = len
      if (wake) {
        wake.mesh.position.set(start.x, ctx.bodyHeight() * 0.5, start.z)
        wake.mesh.rotation.set(0, yaw, Math.PI / 2)
        wake.mesh.scaling.z = len
      }
    }
    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          on = true
          fade = -1
          t = 0
          yaw = a.facing
          start.copyFrom(a.at)
          at.copyFrom(a.at)
          trail.mesh.setEnabled(true)
          wake?.mesh.setEnabled(true)
          bolt?.mesh.setEnabled(true)
          kick.fire(new Vector3(a.at.x, 0.2, a.at.z), 10)
          place()
        } else if (m === "impact" || m === "end") {
          if (!on) return
          on = false
          fade = 0
          end.fire(new Vector3(at.x, 0.6, at.z))
          if (m === "impact") ctx.shake(0.08 + look.weight * 0.18)
        }
      },
      track(_id: number, p: Vector3) {
        if (!on) return
        at.set(p.x, 0, p.z)
        place()
      },
      step(dt: number) {
        t += dt
        jitter -= dt
        puff -= dt
        let alive = end.step(dt, t)
        if (on) {
          trail.m.set(t, t, 0.85, 0)
          wake?.m.set(t, t, 0.6, 0)
          if (puff <= 0) {
            puff = look.smoke ? 0.05 : 0.07
            kick.fire(new Vector3(at.x, 0.25, at.z), look.smoke ? 3 : 2)
          }
          if (bolt && boltM && jitter <= 0) {
            jitter = 0.04
            boltPoints(new Vector3(start.x, 0.6, start.z), new Vector3(at.x, 1, at.z), 12, 0.25, pts)
            bolt.update(pts, ctx.eye(), 1)
            boltM.set(t, t, 1, 0)
          }
          return true
        }
        if (fade >= 0) {
          fade += dt
          const life = 0.35 + look.weight * 0.4
          const u = Math.min(1, fade / life)
          trail.m.set(t, 1, 0.85 * (1 - u), u)
          wake?.m.set(t, 1, 0.6 * (1 - u), u)
          boltM?.set(t, 1, Math.max(0, 1 - fade / 0.12), 0)
          if (fade > 0.12) bolt?.mesh.setEnabled(false)
          if (u >= 1) {
            trail.mesh.setEnabled(false)
            wake?.mesh.setEnabled(false)
            fade = -1
          } else alive = true
        }
        return alive
      },
      stop() {
        on = false
        fade = -1
        k.stop()
      },
      dispose() {
        k.dispose()
      },
    }
  }
}

// ───────────────────────────────── ESCUDO ─────────────────────────────────

/** `mult`: o Poder Máximo usa o mesmo escudo maior (07/12, Alex: "igual o escudo dele, mas 3x maior"). */
export function familyShield(look: FamilyLook, sig: Signature, mult = 1) {
  return (ctx: AvContext): SkillFx => {
    const k = new Kit(ctx, `av-${sig.id}-shield`)
    const { scene, tier } = ctx
    const hi = tier !== "low"
    const ramp = rampOf(sig)
    const edge = edgeOf(sig)
    const shell = k.tex(look.shell, true)
    const layers: (Part & { spin: number })[] = []
    const plates: (Part & { a: number })[] = []
    const H = 2.4
    if (look.shield === "spiral") {
      for (let i = 0; i < (hi ? 3 : 2); i++) {
        // prova 07/12: com fresnel baixo virava um cilindro de vidro que escondia o corpo — só a borda acende
        const p = k.part(tubeMesh(scene, `${N(k)}-sp${i}`, 1.05 - i * 0.06, 0.9 + i * 0.1, H, 28, 6, 2.4 + i * 0.6), "shell", i ? edge : ramp, { tex: shell, scroll: [0, 1.5 + i], tile: [2, 1], noise: 0.75, gain: 0.95, fresnel: 3.2 })
        layers.push({ ...p, spin: (i % 2 ? -1 : 1) * (2.2 + i) })
      }
    } else if (look.shield === "flames") {
      for (let i = 0; i < 2; i++) {
        const p = k.part(tubeMesh(scene, `${N(k)}-fl${i}`, 1.05 + i * 0.1, 0.5, H + 0.4 - i * 0.4, 24, 5, 0.6), "shell", i ? edge : ramp, { tex: shell, scroll: [0, -2.2 - i], tile: [3, 1], noise: 0.75, gain: 1.3, fresnel: 2.4 })
        layers.push({ ...p, spin: i ? -0.8 : 0.6 })
      }
    } else if (look.shield === "dome") {
      const d = CreateSphere(`${N(k)}-dome`, { diameter: 3, segments: hi ? 16 : 10, slice: 0.55 }, scene)
      d.setEnabled(false)
      d.isPickable = false
      const p = k.part(d, "shell", ramp, { tex: shell, tile: [4, 2], scroll: [0.15, 0], noise: 0.3, gain: 1.2, fresnel: 2.6 })
      layers.push({ ...p, spin: 0.3 })
    } else if (look.shield === "orbit") {
      for (let i = 0; i < (hi ? 3 : 2); i++) {
        const p = k.part(arcMesh(scene, `${N(k)}-or${i}`, 1.25, 3.2, 0.35, 28, 0), "ribbon", i ? edge : ramp, { tex: shell, scroll: [-3, 0], tile: [2, 1], noise: 0.5, taper: 0.9, gain: 1.4 })
        p.mesh.rotation.x = (i - 1) * 0.5
        layers.push({ ...p, spin: 3 + i * 1.3 })
      }
    }
    if (look.shield === "plates") {
      // prova 07/12: placas da altura do corpo viravam uma parede que escondia quem defende — anel fechado até o peito
      const n = hi ? 9 : 7
      const rock = look.sfx === "stone"
      for (let i = 0; i < n; i++) {
        const p = k.part(shardMesh(scene, `${N(k)}-pl${i}`, 0.42, H * (0.42 + (i % 3) * 0.07), 5, 0.45), rock ? "rock" : "shell", ramp, { tex: shell, tile: [1, 2], gain: 1.3, fresnel: 2 })
        plates.push({ ...p, a: (i / n) * Math.PI * 2 })
      }
    }
    const ping = grains(k, look, sig, "ping", 22, [2, 6])
    const hitFlash = k.part(quadMesh(scene, `${N(k)}-hit`, 1.4, true), "plane", edge, { tex: k.tex(look.grain), noise: 0, gain: 1.7 }, null)
    hitFlash.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
    let t = 0
    let up = -1
    let down = -1
    let hitT = -1
    const scaleK = () => Math.max(0.7, ctx.bodyHeight() / 1.9) * mult
    const show = (on: boolean) => {
      for (const l of layers) l.mesh.setEnabled(on)
      for (const p of plates) p.mesh.setEnabled(on)
    }
    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          up = 0
          down = -1
          t = 0
          k.root.position.set(a.at.x, 0, a.at.z)
          k.root.scaling.setAll(scaleK())
          for (const p of plates) {
            p.mesh.position.set(Math.sin(p.a) * 0.95, 0, Math.cos(p.a) * 0.95)
            p.mesh.rotation.set(Math.cos(p.a) * 0.3, p.a, -Math.sin(p.a) * 0.3)
          }
          show(true)
          ping.fire(new Vector3(a.at.x, 0.3, a.at.z), 12)
        } else if (m === "hit") {
          hitT = 0
          hitFlash.mesh.position.copyFrom(a.at)
          hitFlash.mesh.setEnabled(true)
          ping.fire(a.at, 10)
        } else if (m === "end") {
          if (up < 0) return
          down = 0
        }
      },
      track(_id: number, p: Vector3) {
        k.root.position.set(p.x, 0, p.z)
      },
      step(dt: number) {
        t += dt
        if (up < 0) return false
        up += dt
        const grow = Math.min(1, up / (0.18 + look.weight * 0.15))
        const gone = down >= 0 ? Math.min(1, (down += dt) / 0.35) : 0
        const pulse = hitT >= 0 ? Math.max(0, 1 - hitT / 0.2) : 0
        for (const l of layers) {
          l.mesh.rotation.y += dt * l.spin
          l.mesh.scaling.set(1, Math.max(0.01, grow * (1 + gone * 0.4)), 1)
          l.m.set(t, up, (0.55 + pulse * 0.5) * (1 - gone), gone)
        }
        for (const p of plates) {
          // placas sobem do chão; no fim desmoronam (afundam e esfarelam)
          p.mesh.scaling.set(1, Math.max(0.01, grow * (1 - gone * 0.6)), 1)
          p.mesh.position.y = -gone * 0.8
          p.m.set(t, up, 1 - gone * 0.5, gone)
        }
        if (hitT >= 0) {
          hitT += dt
          hitFlash.mesh.scaling.setAll(0.6 + hitT * 4)
          hitFlash.m.set(t, hitT, Math.max(0, 1 - hitT / 0.14), 0)
          if (hitT > 0.14) {
            hitFlash.mesh.setEnabled(false)
            hitT = -1
          }
        }
        if (gone >= 1) {
          show(false)
          up = -1
          return false
        }
        return true
      },
      stop() {
        up = -1
        k.stop()
      },
      dispose() {
        k.dispose()
      },
    }
  }
}

// ───────────────────────────────── PODER ─────────────────────────────────

export function familyUlt(look: FamilyLook, sig: Signature) {
  return (ctx: AvContext): SkillFx => {
    const k = new Kit(ctx, `av-${sig.id}-ult`)
    const { scene } = ctx
    const ramp = rampOf(sig)
    // aura: coluna que gira no corpo na carga, fica mais forte até o disparo
    const aura = k.part(tubeMesh(scene, `${N(k)}-aura`, 0.8, 0.5, 2.5, 24, 4, 1.2), "shell", ramp, { tex: k.tex(look.shell, true), scroll: [0, 2.4], tile: [3, 1], noise: 0.75, gain: 1.2, fresnel: 3 })
    const ring = k.part(quadMesh(scene, `${N(k)}-ring`, 5), "radial", edgeOf(sig), { tex: k.tex(look.ground), noise: 0.4, gain: 1.4, ring: 0.1 })
    ring.mesh.position.y = 0.05
    const gather = grains(k, look, sig, "gather", 30, [1, 3])
    const out = impactSet(k, look, sig, 4 + look.weight * 2)
    let t = 0
    let charge = -1
    let rel = -1
    const at = new Vector3()
    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          charge = 0
          rel = -1
          t = 0
          at.copyFrom(a.at)
          k.root.position.set(a.at.x, 0, a.at.z)
          k.root.scaling.setAll(Math.max(0.7, ctx.bodyHeight() / 1.9))
          aura.mesh.setEnabled(true)
          ring.mesh.setEnabled(true)
        } else if (m === "impact") {
          rel = 0
          out.fire(new Vector3(at.x, ctx.bodyHeight() * 0.55, at.z))
        } else if (m === "end") {
          if (rel < 0 && charge >= 0) rel = 0
        }
      },
      track(_id: number, p: Vector3) {
        at.set(p.x, 0, p.z)
        k.root.position.set(p.x, 0, p.z)
      },
      step(dt: number) {
        t += dt
        let alive = out.step(dt, t)
        if (charge < 0) return alive
        charge += dt
        const c = Math.min(1, charge / 0.85)
        if (rel < 0) {
          aura.mesh.rotation.y += dt * (2 + c * 6)
          aura.mesh.scaling.set(1.15 - c * 0.25, 0.6 + c * 0.5, 1.15 - c * 0.25)
          aura.m.set(t, c, 0.25 + c * 0.45, 0)
          ring.mesh.scaling.setAll(1.2 - c * 0.6)
          ring.m.set(t, 0.3 + c * 0.5, 0.5 + c * 0.5, 0)
          if (Math.random() < 0.6) gather.fire(new Vector3(at.x + (Math.random() - 0.5) * 2.4, 0.2 + Math.random() * 1.6, at.z + (Math.random() - 0.5) * 2.4), 2)
          return true
        }
        rel += dt
        const u = Math.min(1, rel / 0.4)
        aura.mesh.scaling.set(0.9 + u * 1.2, 1.1 + u * 0.6, 0.9 + u * 1.2)
        aura.m.set(t, 1, 1 - u, u)
        ring.mesh.scaling.setAll(0.6 + u * 1.4)
        ring.m.set(t, 1, 1 - u, u)
        if (u >= 1) {
          aura.mesh.setEnabled(false)
          ring.mesh.setEnabled(false)
          charge = -1
        } else alive = true
        return alive
      },
      stop() {
        charge = -1
        rel = -1
        k.stop()
      },
      dispose() {
        k.dispose()
      },
    }
  }
}
