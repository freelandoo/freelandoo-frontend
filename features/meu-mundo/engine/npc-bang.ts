// features/meu-mundo/engine/npc-bang.ts — o "!" amarelo flutuando em cima do NPC (02/12,
// pedido do Alex): quem tem conversa nova para você (npc-marks.ts). Uma textura e um
// material por cena; cada NPC ganha só um plano (billboard) preso ao corpo dele. Um
// único observador por cena faz todos quicarem e pulsarem.

import type { Scene } from "@babylonjs/core/scene"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3 } from "@babylonjs/core/Maths/math.color"

interface Shared {
  mat: StandardMaterial
  tex: DynamicTexture
  marks: Set<NpcBang>
  t: number
  off: () => void
}
const perScene = new WeakMap<Scene, Shared>()

function shared(scene: Scene): Shared {
  const have = perScene.get(scene)
  if (have) return have
  const S = 128
  const tex = new DynamicTexture("mm-npc-bang", { width: S, height: S * 2 }, scene, true)
  tex.hasAlpha = true
  const g = tex.getContext() as unknown as CanvasRenderingContext2D
  g.clearRect(0, 0, S, S * 2)
  // brilho em volta
  const glow = g.createRadialGradient(S / 2, S, 4, S / 2, S, S * 0.95)
  glow.addColorStop(0, "rgba(255, 214, 90, 0.55)")
  glow.addColorStop(1, "rgba(255, 180, 40, 0)")
  g.fillStyle = glow
  g.fillRect(0, 0, S, S * 2)
  // o "!": traço + ponto, amarelo com contorno escuro
  g.lineJoin = "round"
  g.lineWidth = 12
  g.strokeStyle = "#3a2208"
  g.fillStyle = "#FFD23F"
  const bar = () => {
    g.beginPath()
    g.moveTo(S / 2 - 20, 26)
    g.lineTo(S / 2 + 20, 26)
    g.lineTo(S / 2 + 12, 168)
    g.lineTo(S / 2 - 12, 168)
    g.closePath()
  }
  bar()
  g.stroke()
  g.fill()
  g.beginPath()
  g.arc(S / 2, 212, 20, 0, Math.PI * 2)
  g.stroke()
  g.fill()
  // reflexo
  g.fillStyle = "rgba(255, 255, 230, 0.7)"
  g.fillRect(S / 2 - 12, 34, 7, 110)
  tex.update(true)
  const mat = new StandardMaterial("mm-npc-bang-mat", scene)
  mat.diffuseTexture = tex
  mat.emissiveColor = new Color3(1, 1, 1)
  mat.disableLighting = true
  mat.useAlphaFromDiffuseTexture = true
  mat.backFaceCulling = false
  const s: Shared = { mat, tex, marks: new Set(), t: 0, off: () => {} }
  const obs = scene.onBeforeRenderObservable.add(() => {
    if (!s.marks.size) return
    s.t += Math.min(scene.getEngine().getDeltaTime() / 1000, 0.1)
    for (const m of s.marks) m.tick(s.t)
  })
  s.off = () => scene.onBeforeRenderObservable.remove(obs)
  scene.onDisposeObservable.addOnce(() => {
    s.off()
    mat.dispose()
    tex.dispose()
    perScene.delete(scene)
  })
  perScene.set(scene, s)
  return s
}

export class NpcBang {
  private readonly plane: Mesh
  private readonly s: Shared
  private on = false
  private readonly phase: number

  constructor(
    scene: Scene,
    parent: TransformNode,
    private y: number,
  ) {
    this.s = shared(scene)
    this.phase = Math.random() * Math.PI * 2
    this.plane = MeshBuilder.CreatePlane("mm-npc-bang", { width: 0.42, height: 0.84 }, scene)
    this.plane.material = this.s.mat
    this.plane.billboardMode = 7
    this.plane.isPickable = false
    this.plane.parent = parent
    this.plane.position.y = y
    this.plane.setEnabled(false)
  }

  /** Altura (topo da cabeça + nome) — o corpo mudou de tamanho. */
  setY(y: number) {
    this.y = y
  }

  set(on: boolean) {
    if (on === this.on) return
    this.on = on
    this.plane.setEnabled(on)
    if (on) this.s.marks.add(this)
    else this.s.marks.delete(this)
  }

  tick(t: number) {
    const k = t * 3.2 + this.phase
    this.plane.position.y = this.y + Math.sin(k) * 0.09
    const p = 1 + Math.sin(k * 2) * 0.06
    this.plane.scaling.set(p, p, p)
  }

  dispose() {
    this.s.marks.delete(this)
    this.plane.dispose()
  }
}
