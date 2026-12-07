// features/meu-mundo/laminas/combat-av/kits/golem-ult.ts — Golem · Poder "Pedras Gêmeas" (Diretor Cinematográfico, 07/12).
//
// Conceito "Pedraverde de Pé" (MEU MUNDO 3D/pipeline/combat-av/estudio/direcao/golem-poder.md):
// os dois anciãos (as pedras dos ombros) voam às pontas do leque; o raio verde entre eles corre
// rente ao chão e por onde passa sobem as PAREDES DAS CASAS da vila (porta e janela recortadas),
// uma muralha em arco à frente dele; no dano a muralha TOMBA para frente sobre o alvo, a poeira
// opaca sobe em parede, as lajes afundam e o verde das juntas esfria. Sem coluna de luz, sem
// círculo no chão, sem tela verde. Escala pela régua do Alex (rochas 5×): laje de ~2× a altura.
//
// Relógio: a REGRA (`clock(t)` = `p.t` do Poder pelo diretor); no Studio, o próprio dt.
// Regra intocada: dano a 0,85 s no leque à frente (2,0 rad, 4,8 m).

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import "@babylonjs/core/Meshes/instancedMesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { boltPoints, BoltRibbon, boulderMesh, quadMesh } from "../geo"
import { avTex, Burst, TEX_BASE } from "../parts"

const RAMP_VEIN: [string, string, string] = ["#04140a", "#1fd14a", "#e6ffc8"]
// reboco/arenito das casas: um pouco mais claro que o corpo (são paredes, não o Golem)
const RAMP_WALL: [string, string, string] = ["#7d6b4e", "#1fd14a", "#e6ffc8"]

/** Momentos (tempo da regra, s). */
const T = { fly: 0.28, flyEnd: 0.5, plow: 0.45, plowEnd: 0.75, fire: 0.85, back: 1.15, backEnd: 1.55, sink: 1.15, sinkEnd: 1.75, end: 2.2 }
/**
 * Onde a muralha nasce: uma fileira de casas logo À FRENTE DO ALVO (`aim` do cast), centrada nele, e TODAS
 * tombam para o mesmo lado, por cima dele (revisão v2: em raio fixo, as lajes caíam em leque, para os lados).
 * Sem alvo, à frente na distância de sempre. Limites em K (K = altura/4).
 */
const WALL_GAP = 1.1
const WALL_MIN = 1.7
const WALL_MAX = 3.6
const WALL_FREE = 3.0
/** Altura da laje em K: ~1,6× o corpo (parede de casa, não pilar), régua 5×. */
const WALL_H = 6.4
/** Os anciãos ficam além das pontas da fileira (m em K). */
const ELDER_OUT = 1.3

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (u: number) => u * u * (3 - 2 * u)
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3)

/**
 * Parede de casa: laje com porta embaixo e janela no meio (recortes = caixas em volta).
 * Local: x = largura (-w/2..w/2), y = 0..h, z = -d..0 (a face de FORA em z=0, onde fica o pivô do tombo).
 * UV em metros (a textura de rocha não estica com o tamanho).
 */
function wallMesh(scene: Scene0, name: string, w: number, h: number, d: number, window: boolean) {
  const pos: number[] = []
  const uv: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    // 6 faces, normal dura por face
    const F: [number[], number[], number[], number[], number[]][] = [
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]],
      [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
      [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
      [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]],
      [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]],
    ]
    for (const [a, b, c, e, n] of F) {
      const k = pos.length / 3
      for (const v of [a, b, c, e]) {
        pos.push(v[0], v[1], v[2])
        nor.push(n[0], n[1], n[2])
        // planar em metros: frente/trás por x,y; lados por z,y; topo/base por x,z
        uv.push((n[0] !== 0 ? v[2] : v[0]) / 3, (n[1] !== 0 ? v[2] : v[1]) / 3)
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  }
  // vão de porta e janela GRANDES (lêem de longe: é uma casa, não um pilar)
  const dw = w * 0.42
  const dh = h * 0.32
  const wy0 = h * 0.5
  const wy1 = wy0 + h * 0.15
  box(-w / 2, -dw / 2, 0, h, -d, 0)
  box(dw / 2, w / 2, 0, h, -d, 0)
  if (window) {
    box(-dw / 2, dw / 2, dh, wy0, -d, 0)
    box(-dw / 2, dw / 2, wy1, h, -d, 0)
  } else box(-dw / 2, dw / 2, dh, h, -d, 0)
  const m = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = pos
  vd.normals = nor
  vd.uvs = uv
  vd.indices = idx
  vd.applyToMesh(m, false)
  m.isPickable = false
  return m
}
type Scene0 = AvContext["scene"]

interface Slab {
  pivot: TransformNode
  inst: InstancedMesh
  /** Posição na fileira, 0 (esquerda) a 1 (direita): o arado ergue nessa ordem. */
  u: number
  /** Deslocamento lateral (m) na fileira. */
  x: number
  h: number
  up: number
  fall: number
  landed: boolean
}

export function golemUlt(ctx: AvContext): SkillFx {
  const { scene, tier } = ctx
  const K = Math.max(0.6, ctx.bodyHeight() / 4)
  const low = tier === "low"
  // poucas e LARGAS (revisão v2: 6 lajes estreitas liam como pilares)
  const N = low ? 3 : tier === "mid" ? 4 : 5
  const rockTex = avTex(scene, "gl_rock", tier, true)
  rockTex.wrapU = rockTex.wrapV = Texture.WRAP_ADDRESSMODE
  const crackTex = avTex(scene, "gl_cracks", tier)
  const dustTex = new Texture(`${TEX_BASE}gl_dust-a${low ? "-128" : ""}.webp`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)

  // UMA malha de parede, N instâncias (1 chamada de desenho); base ligada e enterrada (instância só desenha com a base ligada)
  // fileira: lajes largas quase encostadas, alternando a profundidade (lêem uma a uma)
  const wallW = 2.4 * K
  const half = ((N - 1) * wallW * 0.94) / 2
  const wall = wallMesh(scene, "gl-ult-wall", wallW, WALL_H * K, 0.7 * K, !low)
  // reboco: blocos grandes (tile baixo), não o calçamento miúdo do corpo dele
  const wallM = new EnergyMaterial(scene, "gl-ult-wall-m", { mode: "rock", ramp: RAMP_WALL, tex: rockTex, tile: [0.42, 0.42], gain: 0.7 })
  wall.material = wallM.mat
  wall.alwaysSelectAsActiveMesh = true
  wall.position.y = -500
  const slabs: Slab[] = Array.from({ length: N }, (_, i) => {
    const pivot = new TransformNode(`gl-ult-pivot-${i}`, scene)
    const inst = wall.createInstance(`gl-ult-wall-${i}`)
    inst.parent = pivot
    inst.setEnabled(false)
    return { pivot, inst, u: i / (N - 1), x: 0, h: 1, up: -1, fall: -1, landed: false }
  })
  // anciãos de reserva (Studio, ou se o jogo não emprestar as pedras dele)
  const elderMesh = boulderMesh(scene, "gl-ult-elder", 0.38 * K, 0.34 * K, 0.34 * K, 7) as Mesh
  const elderM = new EnergyMaterial(scene, "gl-ult-elder-m", { mode: "rock", ramp: ["#5a4a33", "#1fd14a", "#e6ffc8"], tex: rockTex, tile: [2, 2], gain: 2.2 })
  elderMesh.material = elderM.mat
  elderMesh.setEnabled(true)
  elderMesh.position.y = -500
  const elderCopies = [elderMesh.createInstance("gl-ult-elder-0"), elderMesh.createInstance("gl-ult-elder-1")]
  elderCopies.forEach((e) => e.setEnabled(false))
  // raios verdes: um de cada ancião até o "arado" (o ponto que ergue as casas); depois ligam os dois
  const rays = [0, 1].map((i) => {
    const r = new BoltRibbon(scene, `gl-ult-ray-${i}`, 12, 0.34 * K)
    const m = new EnergyMaterial(scene, `gl-ult-ray-m-${i}`, { mode: "ribbon", ramp: RAMP_VEIN, noise: 0.2, taper: 0.3, gain: 2, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[] }
  })
  // chão afundado em arco (decalque) e poeira opaca
  const crater = quadMesh(scene, "gl-ult-crater", 13 * K)
  const craterM = new EnergyMaterial(scene, "gl-ult-crater-m", { mode: "plane", ramp: RAMP_VEIN, tex: crackTex, noise: 0.2, gain: 2.2, twoSided: true })
  crater.material = craterM.mat
  const dust = new Burst(scene, "gl-ult-dust", tier, { tex: dustTex, cap: 34, from: "#cfc6b4", to: "#8a8273", size: [2.4 * K, 5 * K], life: [0.9, 1.8], speed: [1.5, 5], gravity: 0.3, smoke: true, up: true, spin: 0.8 })
  const grit = new Burst(scene, "gl-ult-grit", tier, { tex: dustTex, cap: 36, from: "#e6ffc8", to: "#1fd14a", size: [0.1, 0.28], life: [0.4, 0.9], speed: [4, 10], gravity: -14, up: true })
  const tremor = new Burst(scene, "gl-ult-tremor", tier, { tex: dustTex, cap: 18, from: "#bdb3a0", to: "#8a8273", size: [0.12, 0.3], life: [0.25, 0.5], speed: [1.5, 3.5], gravity: -12, up: true })

  let t = -1
  let ruled = false
  let fired = false
  let lent = false
  const at = new Vector3()
  let f = 0
  const fwd = new Vector3()
  const right = new Vector3()
  const restA = new Vector3()
  const restB = new Vector3()
  const tipA = new Vector3()
  const tipB = new Vector3()
  const eA = new Vector3()
  const eB = new Vector3()
  const plow = new Vector3()
  /** Distância da fileira à frente dele e desvio lateral do centro (para cair no alvo). */
  let wallR = WALL_FREE * K
  let lat = 0

  /** Ponto da fileira: `x` lateral (m), `dz` à frente da linha; as pontas curvam de leve para ele (abraço). */
  const onRow = (x: number, dz: number, y: number, out: Vector3) => {
    const z = wallR + dz - 0.04 * x * x
    const xx = lat + x
    return out.set(at.x + fwd.x * z + right.x * xx, y, at.z + fwd.z * z + right.z * xx)
  }

  const hideAll = () => {
    slabs.forEach((s) => {
      s.inst.setEnabled(false)
      s.up = -1
      s.fall = -1
      s.landed = false
    })
    elderCopies.forEach((e) => e.setEnabled(false))
    rays.forEach((r) => r.r.mesh.setEnabled(false))
    crater.setEnabled(false)
    if (lent) ctx.elders?.(null, null)
    lent = false
    ctx.dim?.(1)
  }

  const fire = () => {
    if (fired) return
    fired = true
    slabs.forEach((s, i) => {
      // tombam do meio para as pontas (a muralha "cede" pelo centro)
      const mid = Math.abs(i - (N - 1) / 2) / Math.max(1, (N - 1) / 2)
      s.fall = -mid * 0.06
    })
    onRow(0, 3.2 * K, 0.035, crater.position)
    crater.rotation.y = f
    crater.setEnabled(true)
    ctx.shake(0.45)
    ctx.hitStop(0.1)
  }

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        hideAll()
        t = 0
        fired = false
        at.set(a.at.x, 0, a.at.z)
        f = a.facing
        fwd.set(Math.sin(f), 0, Math.cos(f))
        right.set(Math.cos(f), 0, -Math.sin(f))
        const H = ctx.bodyHeight()
        // onde as pedras ficam (atrás dos ombros): float-stones.ts põe ~0,12 H atrás, na altura da cabeça
        restA.copyFrom(at).addInPlace(right.scale(-0.3 * H)).addInPlace(fwd.scale(-0.12 * H)).addInPlaceFromFloats(0, 0.98 * H, 0)
        restB.copyFrom(at).addInPlace(right.scale(0.3 * H)).addInPlace(fwd.scale(-0.12 * H)).addInPlaceFromFloats(0, 0.98 * H, 0)
        // a fileira nasce logo à frente do alvo, centrada nele (o lado é limitado: nunca sai do leque)
        if (a.aim) {
          const dx = a.aim.x - at.x
          const dz = a.aim.z - at.z
          wallR = Math.max(WALL_MIN * K, Math.min(WALL_MAX * K, dx * fwd.x + dz * fwd.z - WALL_GAP * K))
          lat = Math.max(-1.5 * K, Math.min(1.5 * K, dx * right.x + dz * right.z))
        } else {
          wallR = WALL_FREE * K
          lat = 0
        }
        onRow(-(half + wallW / 2 + ELDER_OUT * K), 0.4 * K, 3.4 * K, tipA)
        onRow(half + wallW / 2 + ELDER_OUT * K, 0.4 * K, 3.4 * K, tipB)
        slabs.forEach((s, i) => {
          s.x = -half + 2 * half * s.u + (Math.random() - 0.5) * 0.15 * K
          s.h = 0.85 + Math.random() * 0.3
          onRow(s.x, (i % 2 ? 0.55 : 0) * K, 0, s.pivot.position)
          // todas tombam PARA A FRENTE (sobre o alvo); só giram de leve acompanhando a curva
          s.pivot.rotation.set(0, f + Math.atan(0.08 * s.x) * 0.6, (Math.random() - 0.5) * 0.05)
          s.inst.position.set(0, 0, 0)
          s.inst.scaling.set(0.92 + Math.random() * 0.12, s.h, 1)
        })
        tremor.fire(at, 6)
      } else if (m === "impact") {
        if (t < 0) t = T.fire
        fire()
      } else if (m === "end") {
        if (!fired && t >= 0) fire()
      }
    },
    track(_id: number, p: Vector3) {
      // o Golem não anda no Poder; se a regra empurrar, a muralha fica onde nasceu
      void p
    },
    clock(rt: number) {
      if (t < 0) return
      t = rt
      ruled = true
    },
    step(dt: number) {
      if (t < 0) return false
      if (!ruled) t += dt
      ruled = false
      if (!fired && t >= T.fire) fire()
      const eye = ctx.eye()
      // fundo escurece devagar (é peso, não flash) e volta depois da queda
      ctx.dim?.(t < 0.3 ? 1 - 0.28 * ease(t / 0.3) : t < 1.1 ? 0.72 : 0.72 + 0.28 * ease(clamp01((t - 1.1) / 0.4)))
      // tremor no chão na carga
      if (t < T.plow && Math.random() < 0.25) tremor.fire(at.add(new Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)), 2)

      // anciãos: saem dos ombros, ficam nas pontas, voltam
      const out = t < T.back ? easeOut(clamp01((t - T.fly) / (T.flyEnd - T.fly))) : 1 - ease(clamp01((t - T.back) / (T.backEnd - T.back)))
      const bob = Math.sin(t * 5) * 0.12 * K
      Vector3.LerpToRef(restA, tipA, out, eA)
      Vector3.LerpToRef(restB, tipB, out, eB)
      // arco no voo (sobem antes de descer na ponta)
      const arcUp = Math.sin(Math.PI * clamp01(out)) * 1.4 * K
      eA.y += arcUp + bob
      eB.y += arcUp - bob
      const flying = t >= T.fly && t < T.backEnd
      // longe dos ombros os anciãos crescem (protagonistas do Poder), voltam ao tamanho de sempre
      const grow = 1 + 1.1 * clamp01(out)
      if (flying) {
        lent = !!ctx.elders?.(eA, eB, grow) || lent
        if (!lent) {
          elderCopies[0].position.copyFrom(eA)
          elderCopies[1].position.copyFrom(eB)
          elderCopies.forEach((e) => e.scaling.setAll(grow))
          elderCopies[0].rotation.y += dt * 1.5
          elderCopies[1].rotation.y -= dt * 1.5
          elderCopies.forEach((e) => e.setEnabled(true))
        }
      } else if (t >= T.backEnd) {
        if (lent) ctx.elders?.(null, null)
        lent = false
        elderCopies.forEach((e) => e.setEnabled(false))
      }

      // raios: arado correndo o arco da esquerda para a direita; depois ligam os dois anciãos (a "verga")
      const pu = clamp01((t - T.plow) / (T.plowEnd - T.plow))
      const rayOn = t >= T.plow - 0.04 && t < T.fire + 0.08
      rays.forEach((r) => r.r.mesh.setEnabled(rayOn))
      if (rayOn) {
        onRow(-half + 2 * half * pu, 0, 0.1, plow)
        const linked = t >= T.plowEnd
        boltPoints(eA, linked ? eB : plow, 12, 0.05, rays[0].pts)
        boltPoints(eB, linked ? eA : plow, 12, 0.05, rays[1].pts)
        rays.forEach((r) => {
          r.r.update(r.pts, eye, linked ? 1.3 : 1)
          r.m.set(t, pu, t > T.fire ? Math.max(0, 1 - (t - T.fire) / 0.08) : 1, 0, 1, 0)
        })
        if (!linked && Math.random() < 0.5) grit.fire(plow, 3)
      }

      // lajes: sobem quando o arado passa, tombam no dano, afundam depois
      let any = t < T.end
      for (const s of slabs) {
        if (s.up < 0 && t >= T.plow && pu >= s.u - 0.02) {
          s.up = 0
          s.inst.setEnabled(true)
          dust.fire(s.pivot.position, 2)
          ctx.shake(0.08)
        }
        if (s.up >= 0 && s.up < 1) s.up = Math.min(1, s.up + dt / 0.14)
        // sobe com um repique (pedra pesada assentando)
        const rise = s.up < 0 ? 0 : s.up < 1 ? easeOut(s.up) * 1.04 : 1
        let fallA = 0
        if (fired && s.fall < 1.6) {
          s.fall += dt
          if (s.fall > 0) fallA = Math.min(Math.PI / 2 - 0.06, 0.5 * 34 * s.fall * s.fall)
          if (!s.landed && fallA >= Math.PI / 2 - 0.06) {
            s.landed = true
            // a laje bate: poeira em fila ao longo dela, cascalho verde
            const top = s.h * WALL_H * K
            for (let k = 0; k < 3; k++) {
              const d = (0.25 + k * 0.33) * top
              dust.fire(new Vector3(s.pivot.position.x + fwd.x * d, 0.4, s.pivot.position.z + fwd.z * d), 4)
            }
            grit.fire(s.pivot.position, 6)
          }
        } else if (fired) fallA = Math.PI / 2 - 0.06
        const sinkU = clamp01((t - T.sink) / (T.sinkEnd - T.sink))
        s.pivot.position.y = -(s.h * WALL_H * K) * (1 - rise) - sinkU * 0.9 * K
        s.pivot.rotation.x = fallA
      }
      // o verde das juntas esfria; as lajes desmoronam por buracos
      // juntas acesas de leve na subida, flare curto na queda, depois esfria (a pedra manda, não o verde)
      // pedra, não luz (revisão v2): veio fraco na subida, um lampejo curto na queda e apaga
      wallM.gain(fired ? Math.max(0.05, 0.7 - (t - T.fire) * 1.6) : 0.12 + pu * 0.2)
      wallM.set(t, pu, 1, Math.min(0.95, clamp01((t - T.sink) / (T.sinkEnd - T.sink)) * 0.95))
      elderM.set(t, 1, 1, 0)
      if (crater.isEnabled()) {
        const ct = t - T.fire
        crater.scaling.setAll(Math.min(1, 0.3 + ct * 5))
        craterM.set(t, ct, Math.max(0, 1 - Math.max(0, ct - 0.7) / 0.8), 0, 1, 0)
      }
      if (t >= T.end) {
        hideAll()
        t = -1
        any = false
      }
      return any
    },
    stop() {
      hideAll()
      dust.stop()
      grit.stop()
      tremor.stop()
      t = -1
    },
    dispose() {
      hideAll()
      slabs.forEach((s) => {
        s.inst.dispose()
        s.pivot.dispose()
      })
      elderCopies.forEach((e) => e.dispose())
      rays.forEach((r) => {
        r.m.dispose()
        r.r.mesh.dispose()
      })
      ;[wallM, elderM, craterM].forEach((m) => m.dispose())
      ;[wall, elderMesh, crater].forEach((m) => m.dispose())
      dust.dispose()
      grit.dispose()
      tremor.dispose()
      rockTex.dispose()
      crackTex.dispose()
      dustTex.dispose()
    },
  }
}

/** Câmera do Poder (AbilityDirector: dist para corpo de 1,8 m, escala pela altura). */
// revisão v1: a 2,6 a câmera colava nas costas (o corpo tapava tudo). Agora atrás do ombro e LONGE o bastante
// para o corpo inteiro (agachar, socar, puxar, empurrar) + a muralha caberem; recua ANTES do dano.
export const GOLEM_ULT_CAMERA = [
  // baixa, atrás do ombro direito, olhando para cima
  // 3/4 de costas: o corpo dele não tapa o alvo (revisão v2)
  { t: 0, yaw: 52, dist: 4.4, high: 0.38, look: 0.55, lead: 1.4, fov: 0.98 },
  { t: 0.3, yaw: 54, dist: 4.2, high: 0.34, look: 0.6, lead: 2.0, fov: 1.0 },
  // sobe com as paredes (tilt para cima)
  { t: 0.68, yaw: 56, dist: 4.4, high: 0.42, look: 0.9, lead: 2.8, fov: 1.04 },
  // recua e abre ANTES do tombo para caber a queda inteira
  { t: 0.8, yaw: 48, dist: 5.6, high: 0.95, look: 0.45, lead: 3.8, fov: 1.1 },
  { t: 1.2, yaw: 40, dist: 5.8, high: 1.0, look: 0.4, lead: 4.0, fov: 1.06 },
  { t: 1.75, yaw: 0, dist: 3.6, high: 0.9, look: 0.5, lead: 2, fov: 0.92 },
]
