// features/meu-mundo/paint/engine/aim-camera.ts — PAINT (mm3d-35): câmera por cima do ombro.
//
// Terceira pessoa com a mira no centro da tela: atrás e um pouco à direita do
// personagem, girando livre em volta dele (guinada) e para cima/baixo (até
// quase o pé — "olhe para baixo e atire no pé" do degrau). Se uma pedra fica
// entre o personagem e a câmera, ela chega mais perto na hora e volta devagar.
// A MIRA é o raio da câmera pelo centro da tela: o tiro sai da arma em
// direção ao ponto que esse raio acerta.

import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import "@babylonjs/core/Culling/ray"
import type { Scene } from "@babylonjs/core/scene"
import { raycast } from "../sim/collide"
import type { Solid, Vec3 } from "../sim/map"
import { tallness } from "../../engine/portrait"

/** Distância atrás do ombro (mm3d-38c: um pouco mais longe; na ilha do chefão, `far`). */
const DIST = 5
const DIST_FAR = 6
const SHOULDER = 0.62
const PIVOT_H = 1.62
const MIN_PITCH = -0.75 // olhando para cima
const MAX_PITCH = 1.38 // quase o pé
// além do alcance da preta (340 m, TUNING.range) e bem dentro do maxZ da câmera
const AIM_FAR = 360
// A mira do PC (Alex, 2026-11-21: "a mira tem que ficar na linha da arma"): um
// ponto FIXO no espaço da câmera — à esquerda do eixo (a arma fica do lado
// esquerdo do corpo e a câmera no ombro direito), na altura do ombro, ~2 m à
// frente do personagem. Fica parado na tela; o tiro vai para onde ele aponta.
const RET_X = -1.75
const RET_Y = 0.12
const RET_AHEAD = 2

export class AimCamera {
  readonly camera: TargetCamera
  /** Guinada (rad, 0 = olhando para +z) e arfagem (rad, + = para baixo). */
  yaw = 0
  pitch = 0.22
  private actual = DIST
  /** Ilha do chefão: câmera mais afastada (ele tem 10 m). */
  far = false
  private py = 0
  private ready = false
  private readonly target = new Vector3()

  constructor(scene: Scene) {
    this.camera = new TargetCamera("paint-camera", new Vector3(0, 4, -6), scene)
    this.camera.minZ = 0.15
    this.camera.maxZ = 900 // 2026-11-21: fases 2× mais largas (o longe foi junto)
    this.camera.fov = 0.95
  }

  look(dx: number, dy: number, sens = 0.0026) {
    this.yaw += dx * sens
    this.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch + dy * sens))
  }

  snap(facing: number) {
    this.yaw = facing
    this.pitch = 0.22
    this.ready = false
  }

  /** Onde fica a mira do PC na tela (px CSS do canvas `w` × `h`). */
  reticleAt(w: number, h: number) {
    const z = Math.max(3, this.actual + RET_AHEAD)
    const tv = Math.tan(this.camera.fov / 2)
    const nx = RET_X / (z * tv * (w / Math.max(1, h)))
    const ny = RET_Y / (z * tv)
    return { x: (w / 2) * (1 + nx), y: (h / 2) * (1 - ny) }
  }

  /** Para onde a câmera olha (unitário). */
  forward(): Vec3 {
    const c = Math.cos(this.pitch)
    return { x: Math.sin(this.yaw) * c, y: -Math.sin(this.pitch), z: Math.cos(this.yaw) * c }
  }

  /** Direita no plano (para o ombro e para andar de lado). */
  right(): Vec3 {
    return { x: Math.cos(this.yaw), y: 0, z: -Math.sin(this.yaw) }
  }

  update(dt: number, x: number, y: number, z: number, solids: readonly Solid[]) {
    // altura do pivô segue o corpo com um pouco de atraso (pulo não chacoalha)
    if (!this.ready) {
      this.py = y
      this.actual = DIST
      this.ready = true
    } else {
      const k = 1 - Math.exp(-(y < this.py ? 14 : 9) * dt)
      this.py += (y - this.py) * k
    }
    const f = this.forward()
    const r = this.right()
    // perto do chão olhando para baixo: a câmera sobe um pouco
    const pivot = { x: x + r.x * SHOULDER, y: this.py + PIVOT_H + Math.max(0, this.pitch - 0.6) * 0.5, z: z + r.z * SHOULDER }
    const back = { x: -f.x, y: -f.y, z: -f.z }
    // celular em pé (2026-11-03, Alex: "deixa o Paint mais afastado", 2 vezes): até 2,35× mais longe
    const dist = (this.far ? DIST_FAR : DIST) * (1 + 1.35 * tallness(this.camera.getScene()))
    const hit = raycast(solids, pivot, back, dist + 0.3)
    const want = hit ? Math.max(0.6, hit.t - 0.35) : dist
    if (want < this.actual) this.actual = want
    else this.actual += (want - this.actual) * (1 - Math.exp(-4 * dt))
    this.camera.position.set(pivot.x + back.x * this.actual, pivot.y + back.y * this.actual, pivot.z + back.z * this.actual)
    this.target.set(pivot.x + f.x * 10, pivot.y + f.y * 10, pivot.z + f.z * 10)
    this.camera.setTarget(this.target)
  }

  /**
   * Onde a mira acerta por um PONTO da tela (cursor no PC, dedo no celular;
   * px do canvas). null = o meio da tela.
   */
  aimPointAt(sx: number | null, sy: number | null, solids: readonly Solid[], bodies?: (o: Vec3, d: Vec3, maxT: number) => number | null): Vec3 {
    if (sx === null || sy === null) return this.aimPoint(solids, bodies)
    const scene = this.camera.getScene()
    const ray = scene.createPickingRay(sx, sy, null, this.camera)
    const o = { x: ray.origin.x, y: ray.origin.y, z: ray.origin.z }
    const d = { x: ray.direction.x, y: ray.direction.y, z: ray.direction.z }
    // começa perto do personagem (o que está entre a câmera e ele não conta)
    const skip = this.actual * 0.75
    const s = { x: o.x + d.x * skip, y: o.y + d.y * skip, z: o.z + d.z * skip }
    const hit = raycast(solids, s, d, AIM_FAR)
    let t = hit ? hit.t : AIM_FAR
    const tb = bodies?.(s, d, t)
    if (tb !== null && tb !== undefined && tb < t) t = tb
    return { x: s.x + d.x * t, y: s.y + d.y * t, z: s.z + d.z * t }
  }

  /**
   * Onde a mira acerta: o raio do centro da tela contra o mundo e os corpos
   * (função de quem chama). Sem nada no caminho, um ponto longe.
   */
  aimPoint(solids: readonly Solid[], bodies?: (o: Vec3, d: Vec3, maxT: number) => number | null): Vec3 {
    const p = this.camera.position
    const o = { x: p.x, y: p.y, z: p.z }
    const d = this.forward()
    // começa na altura do personagem (não acerta o que está entre a câmera e ele)
    const skip = this.actual + 0.4
    const s = { x: o.x + d.x * skip, y: o.y + d.y * skip, z: o.z + d.z * skip }
    const hit = raycast(solids, s, d, AIM_FAR)
    let t = hit ? hit.t : AIM_FAR
    const tb = bodies?.(s, d, t)
    if (tb !== null && tb !== undefined && tb < t) t = tb
    return { x: s.x + d.x * t, y: s.y + d.y * t, z: s.z + d.z * t }
  }

  dispose() {
    this.camera.dispose()
  }
}
