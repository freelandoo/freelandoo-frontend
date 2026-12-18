// features/meu-mundo/laminas/combat-av/special/shields.ts — ESCUDO PRÓPRIO de cada personagem (08/12/2026).
//
// Pedido do Alex (07/12): "o poder que vem antes da invocação, como as pedras verdes do golem, para os
// outros cada um com seu poder especial diferente antes do summon, e mais as habilidades e escudos
// especiais". O Máximo é o ESCUDO da ficha × 3 + selo + aparição (max.ts); então o escudo próprio é, ao
// mesmo tempo, o Escudo do personagem e o que nasce antes da aparição no Máximo.
//
// Cada escudo é uma lista de CAMADAS (dados, sem código por personagem): anel de peças (lasca, coluna,
// lâmina, painel, cristal, pedregulho, pena), parede espiral/chama, cúpula, fitas em arco, disco atrás das
// costas (sol, lua, roda), marca no chão, raios saltando e grãos. Unidade = corpo de 1,9 m com o anel a
// ~1 m; o jogo escala pela altura (× 3 no Máximo). Peças de um anel = UMA malha com instâncias.
// A regra (sim/fight.ts) não muda: é só apresentação.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import "@babylonjs/core/Meshes/instancedMesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import type { Signature } from "../../abilities/signatures"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "../combat-av"
import type { EnergyMaterial, EnergyMode } from "../energy-material"
import { arcMesh, boltPoints, BoltRibbon, boulderMesh, quadMesh, shardMesh, tubeMesh } from "../geo"
import { Burst } from "../parts"
import { edgeOf, Kit, rampOf, type Ramp } from "../family/fx"
import type { FamilyLook } from "../family/looks"

/** Peça de um anel. */
export type PieceMesh = "shard" | "column" | "blade" | "panel" | "tri" | "boulder" | "feather" | "spike" | "fin" | "plate" | "tusk"

export type Layer =
  /** Anel de peças em volta do corpo. */
  | {
      k: "ring"
      mesh: PieceMesh
      n: number
      /** Raio do anel e altura da peça (m, corpo de 1,9). */
      r: number
      h: number
      /** Largura relativa (escala x/z da peça). */
      w?: number
      y?: number
      /** Inclinação: + para fora, − para dentro (rad). */
      lean?: number
      /** Giro do anel (rad/s). */
      spin?: number
      /** Flutua (m). */
      bob?: number
      /** Como nasce: cresce do chão, cai do alto, ou estoura do centro. */
      rise?: "grow" | "drop" | "pop"
      mode?: EnergyMode
      tex?: string
      /** Usa a rampa de borda (cor secundária). */
      edge?: boolean
      gain?: number
      /** Peça deitada de lado (lâmina horizontal, pena em leque). */
      roll?: number
    }
  /** Parede de fitas espirais / chama (cilindro aberto). */
  | { k: "tube"; r0: number; r1: number; h: number; twist: number; n?: number; spin: number; scroll?: [number, number]; tex?: string; edge?: boolean; fresnel?: number; gain?: number; y?: number }
  /** Cúpula (meia esfera ou mais). */
  | { k: "dome"; d: number; slice: number; tex?: string; tile?: [number, number]; spin?: number; edge?: boolean; gain?: number }
  /** Fitas em arco: horizontais (anel) ou de pé (costela, chifre). */
  | { k: "arcs"; n: number; r: number; sweep: number; w: number; y?: number; spin: number; tilt?: number; stand?: "arch" | "moon"; hk?: number; phase?: number; tex?: string; edge?: boolean; gain?: number }
  /** Disco de pé atrás das costas (sol, lua, roda), gira no próprio eixo. */
  | { k: "disc"; size: number; y: number; back: number; tex?: string; spin?: number; ring?: number; edge?: boolean; gain?: number }
  /** Marca no chão. */
  | { k: "floor"; size: number; tex?: string; ring?: number; spin?: number; edge?: boolean }
  /** Raios saltando entre pontos do anel. */
  | { k: "bolts"; n: number; r: number; h: number }
  /** Grãos contínuos (brilho ou fumaça). */
  | { k: "motes"; tex: string; smoke?: boolean; up?: number; size?: [number, number]; r?: number; rate?: number }

export interface ShieldRecipe {
  /** Nome conceitual (só documento). */
  name: string
  layers: Layer[]
}

/** Uma camada viva: liga/desliga e anima pelo crescer/sumir/pulsar do escudo. */
interface Live {
  show(on: boolean): void
  step(t: number, up: number, grow: number, gone: number, pulse: number, dt: number): void
}

const pieceMesh = (k: Kit, name: string, m: PieceMesh): Mesh => {
  const s = k.ctx.scene
  switch (m) {
    case "column":
      return shardMesh(s, name, 0.28, 1, 6, 0.95)
    case "blade":
      return shardMesh(s, name, 0.14, 1, 4, 0.02)
    case "spike":
      return shardMesh(s, name, 0.16, 1, 5, 0.04)
    case "panel":
      return shardMesh(s, name, 0.5, 1, 4, 0.92)
    case "tri":
      return shardMesh(s, name, 0.45, 1, 3, 0.06)
    case "boulder":
      return boulderMesh(s, name, 0.34, 0.3, 0.32, name.length)
    case "feather":
      return shardMesh(s, name, 0.2, 1, 4, 0)
    // 08/12 (monstros): barbatana (triângulo fino), placa de carapaça/casca (hexágono largo), presa (fina e pontuda)
    case "fin":
      return shardMesh(s, name, 0.5, 1, 3, 0.02)
    case "plate":
      return shardMesh(s, name, 0.55, 1, 6, 0.75)
    case "tusk":
      return shardMesh(s, name, 0.13, 1, 6, 0.02)
    default:
      return shardMesh(s, name, 0.3, 1, 5, 0.18)
  }
}
/** Achatamento de cada peça (x, z): painel e pena são placas, lâmina é fina. */
const FLAT: Partial<Record<PieceMesh, [number, number]>> = { panel: [1, 0.16], feather: [1, 0.22], blade: [1, 0.35], fin: [1, 0.12], plate: [1, 0.18] }

const ease = (u: number) => u * u * (3 - 2 * u)
/** Sobe passando ~10% do ponto e assenta (espinho brotando com força). */
const backOut = (u: number) => {
  const v = u - 1
  return 1 + 2.7 * v * v * v + 1.7 * v * v
}
/** Peças finas que ganham núcleo claro por dentro (cristal), 08/12. */
const CORE = new Set<PieceMesh>(["spike", "blade", "tusk", "shard"])

function ringLayer(k: Kit, L: Extract<Layer, { k: "ring" }>, i0: number, ramp: Ramp, edge: Ramp): Live {
  const name = `${k.root.name}-r${i0}`
  const base = pieceMesh(k, name, L.mesh)
  const mode = L.mode ?? "shell"
  // 08/12 ("brilhos mais bonitos"): sem textura a casca saía branca chapada (o shader joga tudo no núcleo);
  // as rachaduras dão veios de luz e deixam o corpo na cor do personagem
  const tex = L.tex ? k.tex(L.tex, true) : mode === "shell" ? k.tex("gl_cracks", true) : null
  const p = k.part(base, mode, L.edge ? edge : ramp, { tex, tile: [1, 2], gain: L.gain ?? 1.3, fresnel: 2, noise: 0.35 }, null)
  // núcleo: a mesma peça mais fina e bem clara dentro da casca (uma chamada a mais por anel; fora do low)
  const coreBase = mode === "shell" && CORE.has(L.mesh) && k.ctx.tier !== "low" ? pieceMesh(k, `${name}-c`, L.mesh) : null
  const core = coreBase ? k.part(coreBase, "shell", ramp, { tex, tile: [1, 2], gain: (L.gain ?? 1.3) + 0.3, fresnel: 0.8, noise: 0.35 }, null) : null
  if (coreBase) coreBase.position.y = -200
  // a instância só desenha com a base ligada: ela fica enterrada e só liga junto com o escudo
  p.mesh.position.y = -200
  const holder = new TransformNode(`${name}-h`, k.ctx.scene)
  holder.parent = k.root
  // 18/12: o anel de peças entra com a idade do show (growth.ts) — as instâncias desenham mesmo com a base apagada
  k.grow(3, (vis) => holder.setEnabled(vis))
  const [fx, fz] = FLAT[L.mesh] ?? [1, 1]
  const w = L.w ?? 1
  const items: { inst: InstancedMesh; cinst: InstancedMesh | null; a: number; ph: number }[] = Array.from({ length: L.n }, (_, i) => {
    const inst = base.createInstance(`${name}-${i}`)
    inst.parent = holder
    inst.setEnabled(false)
    inst.isPickable = false
    inst.alwaysSelectAsActiveMesh = true
    let cinst: InstancedMesh | null = null
    if (coreBase) {
      cinst = coreBase.createInstance(`${name}-c${i}`)
      cinst.parent = holder
      cinst.setEnabled(false)
      cinst.isPickable = false
      cinst.alwaysSelectAsActiveMesh = true
    }
    return { inst, cinst, a: (i / L.n) * Math.PI * 2, ph: i * 1.7 }
  })
  const y0 = L.y ?? 0
  return {
    show(on) {
      base.setEnabled(on)
      coreBase?.setEnabled(on)
      for (const it of items) {
        it.inst.setEnabled(on)
        it.cinst?.setEnabled(on)
      }
      if (on) holder.rotation.y = 0
    },
    step(t, up, grow, gone, pulse, dt) {
      holder.rotation.y += dt * (L.spin ?? 0)
      p.m.set(t, up, (0.85 + pulse * 0.4) * (1 - gone * 0.6), gone)
      // clarão ao brotar: acende forte enquanto sobe e assenta na cor
      const birth = 1 - Math.min(1, grow)
      p.m.gain((L.gain ?? 1.3) + pulse * 0.8 + birth * 0.7)
      if (core) {
        core.m.set(t, up, (0.9 + pulse * 0.4) * (1 - gone * 0.8), gone)
        core.m.gain((L.gain ?? 1.3) + 0.3 + pulse * 0.8 + birth * 0.7)
      }
      items.forEach((it, i) => {
        // cada peça nasce um pouco depois da anterior (o anel "fecha" em volta)
        const u = Math.max(0, Math.min(1, grow * 1.35 - (i / items.length) * 0.35))
        const g = L.rise === "grow" || !L.rise ? backOut(u) : ease(u)
        const bob = L.bob ? Math.sin(t * 2.2 + it.ph) * L.bob : 0
        let y = y0 + bob
        let sy = L.h
        let s = w
        if (L.rise === "drop") y += (1 - g) * 3.2
        else if (L.rise === "pop") s *= Math.max(0.01, g)
        else sy *= Math.max(0.01, g)
        y -= gone * L.h * 0.7
        it.inst.position.set(Math.sin(it.a) * L.r, y, Math.cos(it.a) * L.r)
        it.inst.rotation.set(L.lean ?? 0, it.a, L.roll ?? 0)
        it.inst.scaling.set(s * fx, L.rise === "pop" ? L.h * Math.max(0.01, g) : sy, s * fz)
        if (it.cinst) {
          it.cinst.position.copyFrom(it.inst.position)
          it.cinst.rotation.copyFrom(it.inst.rotation)
          it.cinst.scaling.set(it.inst.scaling.x * 0.3, it.inst.scaling.y * 0.95, it.inst.scaling.z * 0.3)
        }
      })
    },
  }
}

export function specialShield(look: FamilyLook, sig: Signature, recipe: ShieldRecipe, mult = 1) {
  return (ctx: AvContext): SkillFx => {
    const k = new Kit(ctx, `av-${sig.id}-sshield${mult > 1 ? "-max" : ""}`)
    const { scene, tier } = ctx
    const hi = tier !== "low"
    const ramp = rampOf(sig)
    const edge = edgeOf(sig)
    const lives: Live[] = []
    const bursts: { b: Burst; L: Extract<Layer, { k: "motes" }> }[] = []
    const bolts: { r: BoltRibbon; m: EnergyMaterial; L: Extract<Layer, { k: "bolts" }>; pts: Vector3[] }[] = []

    recipe.layers.forEach((L, i) => {
      const nm = `${k.root.name}-${i}`
      // no Máximo (3×) o anel de peças vai só até o peito, como as placas do Golem: parede inteira tampava a aparição
      if (L.k === "ring") lives.push(ringLayer(k, mult > 1 && L.h > 1.1 && !L.y ? { ...L, h: 1.1 } : L, i, ramp, edge))
      else if (L.k === "tube") {
        const n = Math.min(L.n ?? 1, hi ? 3 : 2)
        const ps = Array.from({ length: n }, (_, j) => {
          const p = k.part(tubeMesh(scene, `${nm}-${j}`, L.r0 - j * 0.07, L.r1 + j * 0.08, L.h, 28, 6, L.twist + j * 0.6), "shell", L.edge || j ? edge : ramp, { tex: L.tex ? k.tex(L.tex, true) : null, scroll: L.scroll ?? [0, 1.6 + j], tile: [2, 1], noise: 0.7, gain: L.gain ?? 1, fresnel: L.fresnel ?? 3 })
          p.mesh.position.y = L.y ?? 0
          return { p, spin: (j % 2 ? -1 : 1) * L.spin * (1 + j * 0.3) }
        })
        lives.push({
          show: (on) => ps.forEach((x) => x.p.mesh.setEnabled(on)),
          step(t, up, grow, gone, pulse, dt) {
            for (const x of ps) {
              x.p.mesh.rotation.y += dt * x.spin
              x.p.mesh.scaling.set(1, Math.max(0.01, grow * (1 + gone * 0.4)), 1)
              x.p.m.set(t, up, (0.6 + pulse * 0.5) * (1 - gone), gone)
            }
          },
        })
      } else if (L.k === "dome") {
        const d = CreateSphere(nm, { diameter: L.d, segments: hi ? 16 : 10, slice: L.slice }, scene)
        d.setEnabled(false)
        d.isPickable = false
        d.alwaysSelectAsActiveMesh = true
        const p = k.part(d, "shell", L.edge ? edge : ramp, { tex: L.tex ? k.tex(L.tex, true) : null, tile: L.tile ?? [4, 2], scroll: [0.15, 0], noise: 0.3, gain: L.gain ?? 1.15, fresnel: 2.8 })
        lives.push({
          show: (on) => p.mesh.setEnabled(on),
          step(t, up, grow, gone, pulse, dt) {
            p.mesh.rotation.y += dt * (L.spin ?? 0.3)
            const g = ease(Math.min(1, grow))
            p.mesh.scaling.set(g, g * (1 - gone * 0.3), g)
            p.m.set(t, up, (0.55 + pulse * 0.6) * (1 - gone), gone)
          },
        })
      } else if (L.k === "arcs") {
        const n = hi ? L.n : Math.max(1, Math.ceil(L.n * 0.67))
        const holder = new TransformNode(`${nm}-h`, scene)
        holder.parent = k.root
        const ps = Array.from({ length: n }, (_, j) => {
          const p = k.part(arcMesh(scene, `${nm}-${j}`, L.r, L.sweep, L.w, 28, 0), "ribbon", L.edge || j % 2 ? edge : ramp, { tex: L.tex ? k.tex(L.tex, true) : null, scroll: [-3, 0], tile: [2, 1], noise: 0.5, taper: 0.9, gain: L.gain ?? 1.4 }, holder)
          const a = (j / n) * Math.PI * 2 + (L.phase ?? 0)
          if (L.stand === "arch") {
            // de pé, nasce no chão do lado de fora e curva por cima (costela, chifre, raiz): o rolo deixa o arco
            // no plano vertical, o arfagem o gira para começar no chão, o giro o põe na sua direção
            p.mesh.rotation.set(-L.sweep / 2 - (L.tilt ?? 0), a, Math.PI / 2)
            p.mesh.position.y = L.y ?? 0
          } else if (L.stand === "moon") {
            // de pé, centrado na altura y (crescente que orbita)
            p.mesh.rotation.set(L.tilt ?? 0, a, Math.PI / 2)
            p.mesh.position.y = L.y ?? 1.2
          } else {
            p.mesh.rotation.set((j - (n - 1) / 2) * (L.tilt ?? 0.5), a, 0)
            p.mesh.position.y = L.y ?? 1.2
          }
          return p
        })
        lives.push({
          show(on) {
            ps.forEach((p) => p.mesh.setEnabled(on))
            if (on) holder.rotation.y = 0
          },
          step(t, up, grow, gone, pulse, dt) {
            holder.rotation.y += dt * L.spin
            const g = ease(Math.min(1, grow))
            holder.scaling.set(g, L.stand === "arch" ? g * (L.hk ?? 1) : 1, g)
            for (const p of ps) p.m.set(t, up, (0.75 + pulse * 0.4) * (1 - gone), gone, Math.min(1, grow * 1.2), 0)
          },
        })
      } else if (L.k === "disc") {
        const p = k.part(quadMesh(scene, nm, L.size, true), "radial", L.edge ? edge : ramp, { tex: L.tex ? k.tex(L.tex) : null, noise: 0.25, gain: L.gain ?? 1.5, ring: L.ring ?? 0.1 })
        p.mesh.position.set(0, L.y, -L.back)
        lives.push({
          show: (on) => p.mesh.setEnabled(on),
          step(t, up, grow, gone, pulse, dt) {
            p.mesh.rotation.z += dt * (L.spin ?? 0.4)
            p.m.set(t, 0.05 + ease(Math.min(1, grow)) * 0.95, (0.9 + pulse * 0.3) * (1 - gone), gone)
          },
        })
      } else if (L.k === "floor") {
        const p = k.part(quadMesh(scene, nm, L.size), "radial", L.edge ? edge : ramp, { tex: L.tex ? k.tex(L.tex) : null, noise: 0.35, gain: 1.3, ring: L.ring ?? 0.1 })
        p.mesh.position.y = 0.05
        lives.push({
          show: (on) => p.mesh.setEnabled(on),
          step(t, up, grow, gone, pulse, dt) {
            p.mesh.rotation.y += dt * (L.spin ?? 0.2)
            p.m.set(t, 0.05 + ease(Math.min(1, grow)) * 0.95, (0.85 + pulse * 0.3) * (1 - gone), gone)
          },
        })
      } else if (L.k === "bolts") {
        for (let j = 0; j < (hi ? L.n : Math.max(1, L.n - 1)); j++) {
          const r = new BoltRibbon(scene, `${nm}-${j}`, 9, 0.07)
          const m = k.part(r.mesh as Mesh, "ribbon", edge, { noise: 0.2, taper: 0.4, gain: 1.7 }, null).m
          bolts.push({ r, m, L, pts: [] })
        }
      } else if (L.k === "motes") {
        const b = k.burst(
          new Burst(scene, nm, tier, {
            tex: L.smoke ? k.smokeTex() : k.tex(L.tex),
            cap: 40,
            from: L.smoke ? sig.pal[3] : sig.pal[4],
            to: L.smoke ? sig.pal[1] : sig.pal[2],
            size: L.size ?? (L.smoke ? [0.3, 0.7] : [0.06, 0.18]),
            life: [0.5, 1.1],
            speed: [0.3, 1.2],
            gravity: L.up ?? 1.5,
            smoke: !!L.smoke,
            up: true,
            spin: L.smoke ? 1 : 0,
          }),
        )
        bursts.push({ b, L })
      }
    })

    const hitFlash = k.part(quadMesh(scene, `${k.root.name}-hit`, 1.4, true), "plane", edge, { tex: k.tex(look.grain), noise: 0, gain: 1.7 }, null)
    hitFlash.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
    const ping = k.burst(new Burst(scene, `${k.root.name}-ping`, tier, { tex: k.tex(look.grain), cap: 22, from: sig.pal[4], to: sig.pal[2], size: [0.08, 0.22], life: [0.2, 0.45], speed: [2, 6], gravity: look.gravity, stretch: true }))

    let t = 0
    let up = -1
    let down = -1
    let hitT = -1
    let jitter = 0
    let emit = 0
    const scaleK = () => Math.max(0.7, ctx.bodyHeight() / 1.9) * mult
    const show = (on: boolean) => {
      for (const l of lives) l.show(on)
      for (const b of bolts) b.r.mesh.setEnabled(on)
    }
    const P = new Vector3()
    const Q = new Vector3()
    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          up = 0
          down = -1
          t = 0
          k.root.position.set(a.at.x, 0, a.at.z)
          k.root.rotation.y = a.facing
          k.root.scaling.setAll(scaleK())
          show(true)
          ping.fire(new Vector3(a.at.x, 0.3, a.at.z), 12)
        } else if (m === "hit") {
          hitT = 0
          hitFlash.mesh.position.copyFrom(a.at)
          hitFlash.mesh.scaling.setAll(mult)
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
        const grow = Math.min(1, up / (0.22 + look.weight * 0.15))
        const gone = down >= 0 ? Math.min(1, (down += dt) / 0.4) : 0
        const pulse = hitT >= 0 ? Math.max(0, 1 - hitT / 0.2) : 0
        for (const l of lives) l.step(t, up, grow, gone, pulse, dt)
        const sk = k.root.scaling.x
        // raios: saltam entre dois pontos do anel, tremem a cada 50 ms
        jitter -= dt
        if (bolts.length && jitter <= 0 && gone < 1) {
          jitter = 0.05
          for (const b of bolts) {
            const a0 = Math.random() * Math.PI * 2
            const a1 = a0 + 0.6 + Math.random() * 1.4
            const yaw = k.root.rotation.y
            const o = k.root.position
            P.set(o.x + Math.sin(a0 + yaw) * b.L.r * sk, (0.2 + Math.random() * b.L.h) * sk, o.z + Math.cos(a0 + yaw) * b.L.r * sk)
            Q.set(o.x + Math.sin(a1 + yaw) * b.L.r * sk, (0.2 + Math.random() * b.L.h) * sk, o.z + Math.cos(a1 + yaw) * b.L.r * sk)
            boltPoints(P, Q, 9, 0.22 * sk, b.pts)
            b.r.update(b.pts, ctx.eye(), sk)
            b.m.set(t, 1, (Math.random() < 0.75 ? 1 : 0.2) * ease(grow) * (1 - gone), 0)
          }
        }
        // grãos subindo do anel
        emit -= dt
        if (bursts.length && emit <= 0 && gone < 0.5) {
          emit = 0.06
          const o = k.root.position
          for (const { b, L } of bursts) {
            const a = Math.random() * Math.PI * 2
            const r = (L.r ?? 1) * sk * (0.7 + Math.random() * 0.4)
            b.fire(new Vector3(o.x + Math.sin(a) * r, 0.2 * sk + Math.random() * 1.6 * sk, o.z + Math.cos(a) * r), L.rate ?? 2)
          }
        }
        if (hitT >= 0) {
          hitT += dt
          hitFlash.mesh.scaling.setAll((0.6 + hitT * 4) * mult)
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
        show(false)
        k.stop()
      },
      dispose() {
        k.dispose()
      },
    }
  }
}
