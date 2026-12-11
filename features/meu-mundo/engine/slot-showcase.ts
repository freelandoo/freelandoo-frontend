// features/meu-mundo/engine/slot-showcase.ts — a VITRINE dos personagens (cards girando), 11/12/2026.
//
// Porte do SlotTurntable da RA da Casa Views (three.js) para o Babylon do jogo: UM motor fora da tela
// desenha todos os cards, um por vez, e copia o quadro para o <canvas> 2D de cada card. Um contexto
// WebGL por card estouraria o limite e a memória do iPhone. Só desenha os cards visíveis, a ~30 fps.
// O corpo vem do AvatarLibrary (mesmos arquivos e animações do jogo): o personagem respira no idle
// enquanto gira. Corpo sem idle próprio fica só com a respiração.

import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { AvatarLibrary, type AvatarRig } from "./avatars"
import { releaseEngine } from "./gpu-life"
import type { BodyId } from "../types"

const FOV = (26 * Math.PI) / 180
/** O personagem ocupa ~74% da altura do card, um pouco acima do centro (embaixo vai o nome). */
const FILL = 0.74
const CENTER_FROM_TOP = 0.44
const SPEED = 0.45 // rad/s
const FRAME_MS = 1000 / 30
/** Do topo do esqueleto ao topo do cabelo (o mesmo do palco). */
const HAIR = 1.06
/** Corpos baixando ao mesmo tempo (o resto espera na fila). */
const MAX_LOADING = 2

interface Slot {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  body: BodyId
  spin: TransformNode
  rig: AvatarRig | null
  loading: boolean
  visible: boolean
  ready: boolean
  onReady: () => void
}

export class SlotShowcase {
  private readonly canvas = document.createElement("canvas")
  private readonly engine: Engine
  private readonly scene: Scene
  private readonly camera: TargetCamera
  private readonly lib: AvatarLibrary
  private slots: Slot[] = []
  private readonly io: IntersectionObserver
  private raf = 0
  private last = 0
  private paused = false
  private disposed = false
  private loadingCount = 0

  constructor(private readonly reduced: boolean) {
    this.canvas.width = 2
    this.canvas.height = 2
    this.engine = new Engine(this.canvas, true, { stencil: false, premultipliedAlpha: false, alpha: true, preserveDrawingBuffer: true }, false)
    const scene = (this.scene = new Scene(this.engine))
    scene.clearColor = new Color4(0, 0, 0, 0)
    scene.skipPointerMovePicking = true
    scene.skipPointerDownPicking = true
    scene.skipPointerUpPicking = true
    this.camera = new TargetCamera("mm-shelf-cam", new Vector3(0, 0, -10), scene)
    this.camera.fov = FOV
    this.camera.minZ = 0.05
    const hemi = new HemisphericLight("mm-shelf-hemi", new Vector3(0.2, 1, -0.4), scene)
    hemi.intensity = 0.9
    hemi.groundColor = new Color3(0.22, 0.16, 0.34)
    // contraluz roxo: o recorte da plataforma games
    const rim = new DirectionalLight("mm-shelf-rim", new Vector3(0.6, -0.3, 1), scene)
    rim.intensity = 0.7
    rim.diffuse = new Color3(0.62, 0.36, 1)
    this.lib = new AvatarLibrary(scene)

    // Câmera: figura com altura 1, pés em y = 0, enquadrada como na vitrine da Casa Views.
    const H = 1 / FILL
    const dist = H / 2 / Math.tan(FOV / 2)
    const ndcY = 1 - 2 * CENTER_FROM_TOP
    const targetY = 0.5 - (ndcY * H) / 2
    this.camera.position.set(0, targetY, -dist)
    this.camera.setTarget(new Vector3(0, targetY, 0))

    this.io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const s = this.slots.find((x) => x.canvas === e.target)
        if (s) s.visible = e.isIntersecting
      }
      this.pump()
      this.loop()
    })
  }

  /** Um card: o corpo só baixa quando o card aparece na tela. */
  add(canvas: HTMLCanvasElement, body: BodyId, onReady: () => void) {
    const ctx = canvas.getContext("2d")
    if (!ctx || this.disposed) return
    const spin = new TransformNode("mm-shelf-spin", this.scene)
    // cada card começa num ângulo diferente: a vitrine não gira em uníssono
    spin.rotation.y = -0.5 + this.slots.length * 0.9
    spin.setEnabled(false)
    this.slots.push({ canvas, ctx, body, spin, rig: null, loading: false, visible: false, ready: false, onReady })
    this.io.observe(canvas)
  }

  /** Para de desenhar (pedestal ou RA abertos por cima). */
  setPaused(v: boolean) {
    this.paused = v
    this.loop()
  }

  clear() {
    for (const s of this.slots) {
      this.io.unobserve(s.canvas)
      s.rig?.dispose()
      s.spin.dispose()
    }
    this.slots = []
  }

  private pump() {
    for (const s of this.slots) {
      if (this.loadingCount >= MAX_LOADING) return
      if (!s.visible || s.rig || s.loading) continue
      s.loading = true
      this.loadingCount++
      void this.load(s).finally(() => {
        s.loading = false
        this.loadingCount--
        this.pump()
        this.loop()
      })
    }
  }

  private async load(s: Slot) {
    let rig: AvatarRig
    try {
      rig = await this.lib.create(s.body)
    } catch {
      return // sem o corpo: o card fica com o retrato
    }
    if (this.disposed || !this.slots.includes(s)) {
      rig.dispose()
      return
    }
    rig.grounded = true
    // Altura pelos ossos (a caixa da malha com esqueleto não serve): pés em 0 e figura com altura 1.
    let minY = Infinity
    let maxY = -Infinity
    rig.root.computeWorldMatrix(true)
    for (const n of rig.root.getDescendants(false)) {
      if (!(n instanceof TransformNode)) continue
      n.computeWorldMatrix(true)
      if (!n.name.startsWith("mixamorig:")) continue
      const y = n.getAbsolutePosition().y
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    const holder = new TransformNode("mm-shelf-holder", this.scene)
    holder.parent = s.spin
    rig.setParent(holder)
    const H = maxY - minY > 0.1 ? (maxY - minY) * HAIR : 1.8
    holder.scaling.setAll(1 / H)
    holder.position.y = -minY / H
    s.rig = rig
  }

  private loop() {
    const active = !this.paused && !this.disposed && this.slots.some((s) => s.visible && s.rig)
    if (active && !this.raf) this.raf = requestAnimationFrame((t) => this.frame(t))
    if (!active && this.raf) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    }
  }

  private frame(now: number) {
    this.raf = 0
    if (now - this.last >= FRAME_MS || !this.last) {
      const dt = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0
      this.last = now
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const live = this.slots.filter((s) => s.visible && s.rig)
      this.engine.beginFrame()
      live.forEach((s, i) => {
        const w = Math.round(s.canvas.clientWidth * dpr)
        const h = Math.round(s.canvas.clientHeight * dpr)
        if (!w || !h) return
        if (s.canvas.width !== w || s.canvas.height !== h) {
          s.canvas.width = w
          s.canvas.height = h
        }
        if (this.canvas.width !== w || this.canvas.height !== h) this.engine.setSize(w, h)
        s.rig!.update(dt, 0, 0)
        if (!this.reduced) s.spin.rotation.y += SPEED * dt
        for (const o of this.slots) o.spin.setEnabled(o === s)
        // as animações andam uma vez por quadro (todas as figuras estão na mesma cena)
        this.scene.render(true, i > 0)
        s.ctx.clearRect(0, 0, w, h)
        s.ctx.drawImage(this.canvas, 0, 0)
        if (!s.ready) {
          s.ready = true
          s.onReady()
        }
      })
      this.engine.endFrame()
    }
    this.loop()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.io.disconnect()
    this.clear()
    this.lib.dispose()
    this.scene.dispose()
    releaseEngine(this.engine)
  }
}
