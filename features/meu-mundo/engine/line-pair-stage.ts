// features/meu-mundo/engine/line-pair-stage.ts — 07/12: o palco da escolha da LINHA DE CORPO.
//
// Pedido do Alex: escolheu vampiro ou raposa e uma das duas linhas (Brasa/Rochedo, Manopla/Bruxa) →
// aparecem o menino e a menina daquela linha em 3D, animados, lado a lado, para escolher; cada um tem um
// botão "Adulto" de SEGURAR que troca o corpo pelo adulto enquanto está apertado.
//
// Um canvas e um motor só (não dois CharacterStage): os dois personagens no mesmo palco, cada um no seu
// pedestal (25% e 75% da largura). Tamanho real em metros: o adulto (2,7–2,9 m) aparece bem maior que o
// jovem e a câmera recua suave quando ele cresce. Corpos guardados na AvatarLibrary (segurar de novo = na hora).
import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { Constants } from "@babylonjs/core/Engines/constants"
import { AvatarLibrary, type AvatarRig } from "./avatars"
import { coverScene, releaseEngine, tuneEngine } from "./gpu-life"
import { ringTexture, shadowTexture } from "./character-stage"
import type { BodyId } from "../types"

const FOV = (26 * Math.PI) / 180
/** O cabelo/chifre passa um pouco do osso do topo da cabeça. */
const HAIR = 1.08
/** Meia-largura mínima reservada para cada um (m): asas e caudas abertas. */
const HALF_W = 1.25

interface Slot {
  pivot: TransformNode
  holder: TransformNode
  shadow: Mesh
  ring: Mesh
  rig: AvatarRig | null
  body: BodyId | null
  seq: number
  /** Altura medida pelos ossos (m). */
  h: number
  /** 0 → 1: entrada (cresce de baixo). */
  enter: number
  face: number
}

export class LinePairStage {
  private readonly engine: Engine
  private readonly scene: Scene
  private readonly camera: TargetCamera
  private readonly lib: AvatarLibrary
  private readonly slots: [Slot, Slot]
  private readonly ringMat: StandardMaterial
  private readonly ro: ResizeObserver
  private readonly uncover: () => void
  private disposed = false
  private selected = 0
  private t = 0
  /** Altura do quadro (m) e posição da câmera, suavizadas. */
  private frameH = 2.2
  private camDist = 10

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly reduced: boolean,
    accent: string,
  ) {
    this.engine = new Engine(canvas, true, { stencil: false, premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: false }, false)
    tuneEngine(this.engine, { menu: true })
    this.uncover = coverScene()
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5))
    const scene = (this.scene = new Scene(this.engine))
    scene.clearColor = new Color4(0, 0, 0, 0)
    scene.skipPointerMovePicking = true
    scene.skipPointerDownPicking = true
    scene.skipPointerUpPicking = true
    this.camera = new TargetCamera("mm-pair-cam", new Vector3(0, 1, -10), scene)
    this.camera.fov = FOV
    this.camera.minZ = 0.05

    const hemi = new HemisphericLight("mm-pair-hemi", new Vector3(0.2, 1, -0.4), scene)
    hemi.intensity = 0.9
    hemi.groundColor = new Color3(0.35, 0.2, 0.26)
    const rim = new DirectionalLight("mm-pair-rim", new Vector3(0.6, -0.3, 1), scene)
    rim.intensity = 0.5
    rim.diffuse = Color3.FromHexString(accent)

    this.lib = new AvatarLibrary(scene)
    const sm = new StandardMaterial("mm-pair-shadow", scene)
    sm.diffuseTexture = shadowTexture(scene)
    sm.useAlphaFromDiffuseTexture = true
    sm.disableLighting = true
    sm.emissiveColor = Color3.Black()
    this.ringMat = new StandardMaterial("mm-pair-ring", scene)
    this.ringMat.diffuseTexture = ringTexture(scene)
    this.ringMat.opacityTexture = this.ringMat.diffuseTexture
    this.ringMat.disableLighting = true
    this.ringMat.alphaMode = Constants.ALPHA_ADD
    this.ringMat.backFaceCulling = false
    this.ringMat.diffuseColor = Color3.FromHexString(accent)
    const mk = (i: number): Slot => {
      const pivot = new TransformNode(`mm-pair-pivot-${i}`, scene)
      const holder = new TransformNode(`mm-pair-holder-${i}`, scene)
      holder.parent = pivot
      const shadow = MeshBuilder.CreateGround(`mm-pair-shadow-${i}`, { width: 1.1, height: 0.8 }, scene)
      shadow.material = sm
      shadow.parent = pivot
      shadow.position.y = 0.004
      const ring = MeshBuilder.CreateGround(`mm-pair-ring-${i}`, { width: 1.5, height: 1.5 }, scene)
      ring.material = this.ringMat
      ring.parent = pivot
      ring.position.y = 0.006
      for (const m of [shadow, ring]) m.isPickable = false
      // de frente para a câmera (o avatar nasce olhando para +z) e um pouco para o meio
      return { pivot, holder, shadow, ring, rig: null, body: null, seq: 0, h: 1.7, enter: 1, face: Math.PI + (i === 0 ? 0.28 : -0.28) }
    }
    this.slots = [mk(0), mk(1)]
    this.ro = new ResizeObserver(() => this.engine.resize())
    this.ro.observe(canvas)
    this.engine.resize()
    this.engine.runRenderLoop(() => this.frame())
  }

  /** Baixa os corpos antes (o adulto do botão de segurar aparece na hora). */
  preload(bodies: BodyId[]) {
    for (const b of bodies) void this.lib.create(b).then((r) => r.dispose()).catch(() => {})
  }

  /** Põe um corpo num pedestal (0 = esquerda, 1 = direita). Trocas rápidas: vale a última. */
  async show(i: 0 | 1, body: BodyId, grow = false) {
    const s = this.slots[i]
    if (s.body === body && s.rig) return
    s.body = body
    const my = ++s.seq
    const rig = await this.lib.create(body)
    await Promise.resolve()
    if (this.disposed || my !== s.seq) {
      rig.dispose()
      return
    }
    s.rig?.dispose()
    s.rig = rig
    let minY = Infinity
    let maxY = -Infinity
    rig.root.computeWorldMatrix(true)
    for (const n of rig.root.getDescendants(false)) {
      if (!(n instanceof TransformNode) || !n.name.startsWith("mixamorig:")) continue
      n.computeWorldMatrix(true)
      const y = n.getAbsolutePosition().y
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    rig.setParent(s.holder)
    s.h = maxY - minY > 0.1 ? (maxY - minY) * HAIR : 1.7
    s.holder.position.y = -minY
    s.enter = this.reduced || !grow ? 1 : 0
  }

  /** Quem está escolhido (o anel acende embaixo dele). */
  select(i: 0 | 1) {
    this.selected = i
  }

  private frame() {
    const dt = Math.min(this.engine.getDeltaTime() / 1000, 0.1)
    this.t += dt
    const W = this.canvas.clientWidth || 1
    const H = this.canvas.clientHeight || 1
    const aspect = W / H
    // quadro: a maior altura dos dois + folga; câmera recua suave quando o adulto aparece
    const want = Math.max(this.slots[0].h, this.slots[1].h, 1.2) * 1.12
    const k = 1 - Math.exp(-dt * (this.reduced ? 30 : 5))
    this.frameH += (want - this.frameH) * k
    const tanV = Math.tan(FOV / 2)
    const dist = Math.max(this.frameH / 2 / tanV, (4 * HALF_W) / 2 / (tanV * aspect))
    this.camDist += (dist - this.camDist) * (this.camDist === 10 ? 1 : k)
    const visW = 2 * this.camDist * tanV * aspect
    const cy = this.frameH * 0.47
    this.camera.position.set(0, cy, -this.camDist)
    this.camera.setTarget(new Vector3(0, cy, 0))
    this.slots.forEach((s, i) => {
      s.pivot.position.x = (i === 0 ? -1 : 1) * (visW / 4)
      s.pivot.position.y = 0
      const rig = s.rig
      s.ring.visibility = rig && i === this.selected ? 0.75 + 0.25 * Math.sin(this.t * 3) : 0
      s.ring.rotation.y += dt * 0.5
      const r = Math.max(0.6, s.h * 0.42)
      s.ring.scaling.setAll(r)
      s.shadow.scaling.setAll(r)
      s.shadow.visibility = rig ? 1 : 0
      if (!rig) return
      rig.update(dt, 0, 0)
      if (s.enter < 1) s.enter = Math.min(1, s.enter + dt / 0.45)
      const e = 1 - Math.pow(1 - s.enter, 3)
      s.holder.scaling.setAll(0.7 + 0.3 * e)
      s.holder.rotation.y = s.face + (this.reduced ? 0 : Math.sin(this.t * 0.6 + i * 1.7) * 0.12)
    })
    this.scene.render()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.ro.disconnect()
    this.engine.stopRenderLoop()
    for (const s of this.slots) {
      s.seq++
      s.rig?.dispose()
      s.rig = null
    }
    this.lib.dispose()
    this.scene.dispose()
    releaseEngine(this.engine)
    this.uncover()
  }
}
