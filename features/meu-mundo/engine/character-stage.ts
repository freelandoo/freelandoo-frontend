// features/meu-mundo/engine/character-stage.ts — o PALCO do personagem (STATUS, Criogenia, Hall).
//
// Um canvas transparente por cima da imagem do palco (object-fit: cover), com
// o personagem de pé no pedestal, respirando (Idle) e girando quando se
// arrasta. Posição e escala saem do recorte "cover" da imagem (STAGE), então
// os pés ficam no pedestal em qualquer proporção de tela — porte do
// PedestalViewer da RA da Casa Views (three.js) para o Babylon do jogo.
//
// O HOLOGRAMA (embrião da Criogenia, a alma no STATUS) é o mesmo esquema do Sergio
// rosa da Casa Views: fresnel, scanlines, varredura, tremida, base e feixe.
// materialize: uma linha sobe pelo corpo e, abaixo dela, o holograma vira o
// personagem de verdade. O holograma é um plugin de material
// sobre o material do avatar — assim ele segue o esqueleto animado.
//
// O corpo vem do AvatarLibrary do jogo (mesmos arquivos, mesmas animações).
// Este palco tem motor e cena próprios: fechar a tela descarta tudo.

import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Material } from "@babylonjs/core/Materials/material"
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase"
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines"
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { Constants } from "@babylonjs/core/Engines/constants"
import { AvatarLibrary, type AvatarRig } from "./avatars"
import { coverScene, releaseEngine, tuneEngine } from "./gpu-life"

/** Medidas do palco, em pixels da imagem: pés no topo do pedestal e altura da figura. */
export const STAGE = { w: 1672, h: 941, feetX: 836, feetY: 548, figure: 380 } as const
import type { BodyId } from "../types"

const FOV = (24 * Math.PI) / 180
/** O holograma flutua um pouco acima do pedestal (como na RA). */
const HOLO_LIFT = 0.07
/** Velocidade da linha que solidifica (altura por segundo). */
const SOLID_SPEED = 0.42
/** Duração do brilho de "equipou" (s). */
const FLASH_TIME = 1.3
/** Do topo do esqueleto (HeadTop_End) ao topo do cabelo. */
const HAIR = 1.06

// ═══ holograma: plugin do material do avatar ═══════════════════════════════
// (mm3d-49: também o da garagem da Corrida — as peças são exportadas)
// A = (pés y, altura, tempo, tremida) · B = (revelado, sólido, opacidade, —)
// C = cor · D = destaque. Alturas normalizadas: 0 nos pés, 1 no topo.
export class HoloPlugin extends MaterialPluginBase {
  feet = 0
  height = 1
  time = 0
  glitch = 0
  reveal = 0
  solid = 0
  opacity = 1
  color = new Color3(1, 0.17, 0.57)
  accent = new Color3(1, 0.82, 0.91)

  constructor(material: Material) {
    super(material, "MmHolo", 200, { MMHOLO: false })
    this._enable(true)
  }

  getClassName() {
    return "MmHoloPlugin"
  }

  prepareDefines(defines: MaterialDefines) {
    defines["MMHOLO"] = true
  }

  getUniforms() {
    return {
      ubo: [
        { name: "mmHoloA", size: 4, type: "vec4" },
        { name: "mmHoloB", size: 4, type: "vec4" },
        { name: "mmHoloC", size: 3, type: "vec3" },
        { name: "mmHoloD", size: 3, type: "vec3" },
      ],
      vertex: "uniform vec4 mmHoloA;",
      fragment: "uniform vec4 mmHoloA;\nuniform vec4 mmHoloB;\nuniform vec3 mmHoloC;\nuniform vec3 mmHoloD;",
    }
  }

  bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat4("mmHoloA", this.feet, this.height, this.time, this.glitch)
    ubo.updateFloat4("mmHoloB", this.reveal, this.solid, this.opacity, 0)
    ubo.updateColor3("mmHoloC", this.color)
    ubo.updateColor3("mmHoloD", this.accent)
  }

  getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType === "vertex") {
      return {
        CUSTOM_VERTEX_DEFINITIONS: "varying float mmHoloY;",
        CUSTOM_VERTEX_MAIN_END: "mmHoloY = (worldPos.y - mmHoloA.x) / mmHoloA.y;",
      }
    }
    if (shaderType === "fragment") {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: "varying float mmHoloY;",
        CUSTOM_FRAGMENT_MAIN_BEGIN: "if (mmHoloY > mmHoloB.x) discard;",
        // Mesma receita do holograma da RA (features/acasaviews/ra/hologram.ts).
        CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
          if (mmHoloY > mmHoloB.y) {
            vec3 mmV = normalize(vEyePosition.xyz - vPositionW);
            float fres = pow(1.0 - clamp(abs(dot(normalW, mmV)), 0.0, 1.0), 2.2);
            float lum = smoothstep(0.02, 0.6, dot(baseColor.rgb, vec3(0.299, 0.587, 0.114)));
            float t = mmHoloA.z;
            float scan = 0.72 + 0.28 * sin(mmHoloY * 420.0 - t * 7.0);
            float sweep = exp(-pow((mmHoloY - fract(t * 0.28) * 1.3 + 0.15) * 22.0, 2.0));
            float flicker = 0.93 + 0.07 * sin(t * 41.0) * sin(t * 17.0) - mmHoloA.w * 0.25;
            float edge = (1.0 - step(0.999, mmHoloB.x)) * smoothstep(mmHoloB.x - 0.025, mmHoloB.x, mmHoloY)
                       + step(0.001, mmHoloB.y) * smoothstep(mmHoloB.y + 0.03, mmHoloB.y, mmHoloY);
            vec3 hc = mmHoloC * (0.35 + 1.1 * lum) * scan + mmHoloD * (fres * 1.3 + sweep * 0.9 + edge * 3.0);
            float ha = clamp((0.28 + 0.55 * lum * scan + fres * 0.9 + sweep * 0.45 + edge) * flicker * mmHoloB.z, 0.0, 1.0);
            color = vec4(hc, ha);
          } else {
            float seam = (1.0 - step(1.0, mmHoloB.y)) * smoothstep(mmHoloB.y - 0.06, mmHoloB.y, mmHoloY);
            color = vec4(color.rgb + mix(mmHoloC, mmHoloD, seam) * seam * 2.5, 1.0);
          }`,
      }
    }
    return null
  }
}

// ═══ peças do holograma: base com anéis e feixe ════════════════════════════
export function ringTexture(scene: Scene) {
  const S = 256
  const tex = new DynamicTexture("mm-stage-ring", { width: S, height: S }, scene, true)
  tex.hasAlpha = true
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, S, S)
  const c = S / 2
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c)
  glow.addColorStop(0, "rgba(255,255,255,0.55)")
  glow.addColorStop(0.6, "rgba(255,255,255,0.12)")
  glow.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, S, S)
  ctx.strokeStyle = "white"
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(c, c, c * 0.95, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 3
  ctx.setLineDash([22, 16])
  ctx.beginPath()
  ctx.arc(c, c, c * 0.8, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([3, 10])
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(c, c, c * 0.68, 0, Math.PI * 2)
  ctx.stroke()
  tex.update(true)
  return tex
}

export function beamTexture(scene: Scene) {
  const tex = new DynamicTexture("mm-stage-beam", { width: 128, height: 128 }, scene, true)
  tex.hasAlpha = true
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x++) {
    const streak = 0.55 + 0.45 * Math.sin(x * 0.9) * Math.sin(x * 0.27)
    const g = ctx.createLinearGradient(0, 128, 0, 0)
    g.addColorStop(0, `rgba(255,255,255,${0.3 * streak})`)
    g.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = g
    ctx.fillRect(x, 0, 1, 128)
  }
  tex.update(true)
  return tex
}

export function shadowTexture(scene: Scene) {
  const tex = new DynamicTexture("mm-stage-shadow", { width: 64, height: 64 }, scene, false)
  tex.hasAlpha = true
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(0,0,0,0.6)")
  g.addColorStop(1, "rgba(0,0,0,0)")
  ctx.clearRect(0, 0, 64, 64)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  tex.update(true)
  return tex
}

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export interface StageLook {
  body: BodyId
  /** true = holograma (embrião, alma) */
  holo: boolean
  color: string
  accent: string
  /** Cores do personagem (mm3d-36); "" = textura original. */
  look?: string
}

/**
 * Enquadramento sem imagem de fundo (apresentação 14, palco da Ficha): frações do canvas.
 * feetX/feetY = onde ficam os pés; figure = altura do personagem.
 */
export interface StageFrame {
  feetX: number
  feetY: number
  figure: number
  /** Sem giro sozinho nem na entrada: o personagem fica de frente (só gira arrastando). */
  still?: boolean
  /** Ângulo "de frente" quando `still` (rad). */
  face?: number
}

export class CharacterStage {
  private readonly engine: Engine
  private readonly scene: Scene
  private readonly camera: TargetCamera
  private readonly lib: AvatarLibrary
  private readonly pivot: TransformNode
  private readonly spin: TransformNode
  private readonly holder: TransformNode
  private readonly base: Mesh
  private readonly beam: Mesh
  private readonly baseMat: StandardMaterial
  private readonly beamMat: StandardMaterial
  private readonly shadow: Mesh
  private readonly ro: ResizeObserver
  private rig: AvatarRig | null = null
  private mats: StandardMaterial[] = []
  private plugins: HoloPlugin[] = []
  private seq = 0
  private disposed = false
  private t = 0
  private sinceShow = 0
  private enter = 1
  private holo = false
  private solidTarget = 0
  private solidDone: (() => void) | null = null
  /** "Congelou" (freezer do Laboratório, 02/12/2026): o sólido desce até virar holograma de gelo. */
  private freezing = false
  private glitch = 0
  private glitchTimer = 2
  // brilho de "equipou" (tela de equipamentos): sobe pelo corpo e some
  private flashT = 0
  private flashColor = Color3.White()
  /** Emissivo de cada material antes do brilho (os avatares já nascem com emissivo próprio). */
  private matGlow: Color3[] = []
  // arrasto
  private dragging = false
  private lastX = 0
  private velocity = 0
  private idle = 4
  private readonly unbind: () => void
  private readonly uncover: () => void

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly reduced: boolean,
    private frameBox?: StageFrame,
  ) {
    // premultipliedAlpha: o holograma escreve cor já multiplicada pela
    // transparência e o canvas fica por cima da imagem do palco.
    this.engine = new Engine(canvas, true, { stencil: false, premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: false }, false)
    // o palco é um menu: a cena de trás (rua, centro) desenha a 12 quadros enquanto ele vive
    tuneEngine(this.engine, { menu: true })
    this.uncover = coverScene()
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5))
    const scene = (this.scene = new Scene(this.engine))
    scene.clearColor = new Color4(0, 0, 0, 0)
    scene.skipPointerMovePicking = true
    scene.skipPointerDownPicking = true
    scene.skipPointerUpPicking = true
    this.camera = new TargetCamera("mm-stage-cam", new Vector3(0, 0, -10), scene)
    this.camera.fov = FOV
    this.camera.minZ = 0.05
    this.camera.setTarget(Vector3.Zero())

    const hemi = new HemisphericLight("mm-stage-hemi", new Vector3(0.2, 1, -0.4), scene)
    hemi.intensity = 0.85
    hemi.groundColor = new Color3(0.35, 0.18, 0.24)
    // o neon do palco banha o personagem por trás
    const rim = new DirectionalLight("mm-stage-rim", new Vector3(0.6, -0.3, 1), scene)
    rim.intensity = 0.55
    rim.diffuse = new Color3(1, 0.2, 0.4)

    this.pivot = new TransformNode("mm-stage-pivot", scene)
    this.spin = new TransformNode("mm-stage-spin", scene)
    this.spin.parent = this.pivot
    this.holder = new TransformNode("mm-stage-holder", scene)
    this.holder.parent = this.spin
    this.lib = new AvatarLibrary(scene)

    // sombra de contato (personagem sólido)
    const sm = new StandardMaterial("mm-stage-shadow", scene)
    sm.diffuseTexture = shadowTexture(scene)
    sm.useAlphaFromDiffuseTexture = true
    sm.disableLighting = true
    sm.emissiveColor = Color3.Black()
    this.shadow = MeshBuilder.CreateGround("mm-stage-shadow", { width: 0.7, height: 0.5 }, scene)
    this.shadow.material = sm
    this.shadow.parent = this.pivot
    this.shadow.position.y = 0.004

    // base com anéis e feixe (holograma)
    this.baseMat = new StandardMaterial("mm-stage-base", scene)
    this.baseMat.diffuseTexture = ringTexture(scene)
    this.baseMat.opacityTexture = this.baseMat.diffuseTexture
    this.baseMat.disableLighting = true
    this.baseMat.alphaMode = Constants.ALPHA_ADD
    this.baseMat.backFaceCulling = false
    this.base = MeshBuilder.CreateGround("mm-stage-base", { width: 0.9, height: 0.9 }, scene)
    this.base.material = this.baseMat
    this.base.parent = this.pivot
    this.base.position.y = 0.006

    this.beamMat = new StandardMaterial("mm-stage-beam", scene)
    this.beamMat.diffuseTexture = beamTexture(scene)
    this.beamMat.opacityTexture = this.beamMat.diffuseTexture
    this.beamMat.disableLighting = true
    this.beamMat.alphaMode = Constants.ALPHA_ADD
    this.beamMat.backFaceCulling = false
    this.beamMat.disableDepthWrite = true
    this.beam = MeshBuilder.CreateCylinder("mm-stage-beam", { diameterTop: 0.92, diameterBottom: 0.8, height: 1.3, tessellation: 48, cap: 0 }, scene)
    this.beam.material = this.beamMat
    this.beam.parent = this.pivot
    this.beam.position.y = 0.65
    for (const m of [this.shadow, this.base, this.beam]) m.isPickable = false

    this.unbind = this.bindDrag()
    this.ro = new ResizeObserver(() => this.layout())
    this.ro.observe(canvas)
    this.layout()
    this.engine.runRenderLoop(() => this.frame())
  }

  /**
   * Mostra um corpo (holograma ou sólido). Trocas rápidas: vale a última.
   * `quiet` (mm3d-36): só mudaram as cores — sem a animação de entrada.
   */
  async show(look: StageLook, quiet = false) {
    const my = ++this.seq
    const rig = await this.lib.create(look.body, look.look ?? "")
    await Promise.resolve()
    if (this.disposed || my !== this.seq) {
      rig.dispose()
      return
    }
    this.clearRig()
    // voador (Brasa) de pé na vitrine: pairando, a figura passa do recorte
    rig.grounded = true
    this.rig = rig
    // Altura pelos ossos (a caixa da malha com esqueleto não serve): pés no
    // pedestal e figura com altura 1 — medida antes de pendurar (raiz na
    // origem, pose de repouso). O cabelo passa um pouco do topo da cabeça.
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
    rig.setParent(this.holder)
    const H = maxY - minY > 0.1 ? (maxY - minY) * HAIR : 1.8
    const s = 1 / H
    this.holder.scaling.setAll(s)
    this.holder.position.y = -minY * s

    const color = Color3.FromHexString(look.color)
    const accent = Color3.FromHexString(look.accent)
    const byMat = new Map<Material, StandardMaterial>()
    for (const m of rig.meshes) {
      const src = m.material as StandardMaterial | null
      if (!src) continue
      let mat = byMat.get(src)
      if (!mat) {
        mat = src.clone(`${src.name}-stage`) as StandardMaterial
        // O clone de uma DynamicTexture (cores, mm3d-36) nasce vazia e nunca
        // fica pronta — a malha some. Usa as texturas da fonte (compartilhadas).
        mat.diffuseTexture = src.diffuseTexture
        mat.emissiveTexture = src.emissiveTexture
        const p = new HoloPlugin(mat)
        p.color = color
        p.accent = accent
        this.plugins.push(p)
        this.mats.push(mat)
        this.matGlow.push(mat.emissiveColor.clone())
        byMat.set(src, mat)
      }
      m.material = mat
    }
    this.setHolo(look.holo)
    if (quiet) return
    this.sinceShow = 0
    this.enter = this.reduced ? 1 : 0
    this.idle = 4
    if (this.frameBox?.still) {
      this.spin.rotation.y = this.frameBox.face ?? 0
      this.velocity = 0
    }
  }

  /** Baixa corpos antes (a AvatarLibrary guarda): o "Adulto" de segurar da escolha troca na hora (07/12). */
  preload(bodies: BodyId[]) {
    for (const b of bodies) void this.lib.create(b).then((r) => r.dispose()).catch(() => {})
  }

  /** Troca o enquadramento (pés e altura) sem recriar o palco: a tela de criação muda com o tamanho da janela (18/12). */
  reframe(frame: StageFrame) {
    if (this.disposed) return
    this.frameBox = frame
    this.layout()
  }

  /** Tira o personagem do palco. */
  hide() {
    this.seq++
    this.clearRig()
  }

  /**
   * Brilho no personagem (tela de equipamentos, 2026-11-12): o anel acende nos pés, o feixe
   * sobe pelo corpo e o corpo inteiro clareia na cor; tudo some em ~1,3 s. Sem malha nem
   * material novo: reaproveita a base e o feixe do holograma.
   */
  flash(hex: string) {
    if (this.disposed || this.holo) return
    this.flashColor = Color3.FromHexString(hex)
    this.flashT = this.reduced ? 0.5 : FLASH_TIME
  }

  /**
   * "Congelou" (freezer do Laboratório, 02/12/2026): o inverso do materialize — a linha desce e o
   * personagem vira holograma de gelo. Já holograma: nada a fazer.
   */
  freeze(): Promise<void> {
    if (this.holo || !this.rig) return Promise.resolve()
    this.setHolo(true)
    this.sinceShow = 3 // o holograma já aparece inteiro (sem a revelação de baixo para cima)
    if (this.reduced) return Promise.resolve()
    for (const p of this.plugins) p.solid = 1.0
    this.freezing = true
    return new Promise((r) => (this.solidDone = r))
  }

  /** "Comprou": a linha sobe e o holograma vira o personagem. */
  materialize(): Promise<void> {
    this.freezing = false
    if (!this.holo) return Promise.resolve()
    this.solidTarget = 1.02
    if (this.reduced) {
      for (const p of this.plugins) p.solid = 1.02
      this.setHolo(false)
      return Promise.resolve()
    }
    return new Promise((r) => (this.solidDone = r))
  }

  private setHolo(on: boolean) {
    this.holo = on
    this.solidTarget = on ? 0 : 1.02
    for (const p of this.plugins) p.solid = on ? 0 : 1.02
    for (const m of this.mats) {
      // Holograma: transparente, com passada de profundidade (só a superfície da frente aparece).
      m.transparencyMode = on ? Material.MATERIAL_ALPHABLEND : Material.MATERIAL_OPAQUE
      m.needDepthPrePass = on
    }
  }

  private clearRig() {
    this.rig?.dispose()
    this.rig = null
    for (const m of this.mats) m.dispose(false, false)
    this.mats = []
    this.matGlow = []
    this.flashT = 0
    this.plugins = []
    this.freezing = false
    this.solidDone?.()
    this.solidDone = null
  }

  private bindDrag() {
    const c = this.canvas
    const down = (e: PointerEvent) => {
      this.dragging = true
      this.lastX = e.clientX
      this.velocity = 0
      c.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!this.dragging) return
      const dx = e.clientX - this.lastX
      this.lastX = e.clientX
      const r = -dx * 0.012
      this.spin.rotation.y += r
      this.velocity = r * 60
      this.idle = 0
    }
    const up = () => (this.dragging = false)
    c.addEventListener("pointerdown", down)
    c.addEventListener("pointermove", move)
    c.addEventListener("pointerup", up)
    c.addEventListener("pointercancel", up)
    return () => {
      c.removeEventListener("pointerdown", down)
      c.removeEventListener("pointermove", move)
      c.removeEventListener("pointerup", up)
      c.removeEventListener("pointercancel", up)
    }
  }

  /** Câmera e pés a partir do recorte "cover" do palco (como o coverLayout da RA). */
  private layout() {
    const W = this.canvas.clientWidth || window.innerWidth
    const H = this.canvas.clientHeight || window.innerHeight
    this.engine.resize()
    const s = Math.max(W / STAGE.w, H / STAGE.h)
    const fb = this.frameBox
    const feetX = fb ? W * fb.feetX : (W - STAGE.w * s) / 2 + STAGE.feetX * s
    const feetY = fb ? H * fb.feetY : (H - STAGE.h * s) / 2 + STAGE.feetY * s
    const figurePx = fb ? H * fb.figure : STAGE.figure * s
    const dist = H / (figurePx * 2 * Math.tan(FOV / 2))
    this.camera.position.set(0, 0, -dist)
    this.camera.setTarget(Vector3.Zero())
    this.pivot.position.set((feetX - W / 2) / figurePx, -(feetY - H / 2) / figurePx, 0)
  }

  private frame() {
    const dt = Math.min(this.engine.getDeltaTime() / 1000, 0.1)
    this.t += dt
    const rig = this.rig
    if (rig) {
      rig.update(dt, 0, 0)
      if (!this.dragging) {
        this.idle += dt
        this.velocity *= Math.exp(-dt * 3)
        const auto = this.idle > 2.5 && !this.reduced && !this.frameBox?.still ? 0.5 : 0
        this.spin.rotation.y += (this.velocity + auto * Math.min(1, (this.idle - 2.5) / 1.5)) * dt
      }
      if (this.enter < 1) {
        this.enter = Math.min(1, this.enter + dt / 0.9)
        const e = easeOutCubic(this.enter)
        this.spin.scaling.setAll(0.6 + 0.4 * e)
        if (!this.frameBox?.still) this.spin.rotation.y += (1 - e) * dt * 9
      }
      const t = (this.sinceShow += dt)
      const solid = this.plugins[0]?.solid ?? 1
      const solidK = clamp01(solid)
      const lift = this.holo ? HOLO_LIFT * (1 - solidK) + Math.sin(this.t * 1.3) * 0.012 * (1 - solidK) : 0
      this.spin.position.y = lift + (1 - easeOutCubic(this.enter)) * 0.35
      this.glitchTimer -= dt
      if (this.glitchTimer <= 0) {
        this.glitch = 1
        this.glitchTimer = 2.5 + Math.random() * 4
      }
      this.glitch = Math.max(0, this.glitch - dt * 6)
      const reveal = this.holo ? (t < 0.3 ? 0 : easeOutCubic(Math.min((t - 0.3) / 2.2, 1)) * 1.01) : 1.01
      const feet = this.spin.getAbsolutePosition().y
      const height = this.spin.scaling.y
      let next = solid
      if (this.freezing) {
        next = Math.max(0, solid - dt * SOLID_SPEED)
        if (next <= 0) {
          this.freezing = false
          this.solidDone?.()
          this.solidDone = null
        }
      } else if (solid < this.solidTarget) next = Math.min(this.solidTarget, solid + dt * SOLID_SPEED)
      for (const p of this.plugins) {
        p.time = this.t
        p.glitch = this.glitch
        p.reveal = reveal
        p.feet = feet
        p.height = height
        p.solid = next
      }
      if (this.holo && next >= 1.02) {
        this.setHolo(false)
        navigator.vibrate?.([20, 40, 20])
        this.solidDone?.()
        this.solidDone = null
      }
      // base e feixe só enquanto há holograma
      const show = this.holo ? 1 - solidK : 0
      const baseIn = this.holo ? easeOutCubic(Math.min(t / 0.5, 1)) : 0
      this.base.visibility = baseIn * show
      this.base.scaling.setAll(0.2 + 0.8 * baseIn)
      this.base.rotation.y += dt * 0.4
      this.beam.visibility = clamp01((t - 0.2) / 0.6) * show
      this.shadow.visibility = 1 - show
      // sem luz, a cor do material tinge a textura branca
      this.baseMat.diffuseColor = this.plugins[0]?.color ?? Color3.White()
      this.beamMat.diffuseColor = this.baseMat.diffuseColor
      if (this.flashT > 0 && !this.holo) {
        this.flashT = Math.max(0, this.flashT - dt)
        const k = 1 - this.flashT / FLASH_TIME // 0 → 1
        const env = Math.sin(Math.PI * Math.min(1, k)) // sobe e desce
        this.baseMat.diffuseColor = this.flashColor
        this.beamMat.diffuseColor = this.flashColor
        this.base.visibility = env
        this.base.scaling.setAll(0.6 + 0.9 * easeOutCubic(k))
        this.beam.visibility = env * 0.9
        // o feixe cresce dos pés à cabeça
        const rise = 0.15 + 0.85 * easeOutCubic(Math.min(1, k * 1.6))
        this.beam.scaling.y = rise
        this.beam.position.y = 0.65 * rise
        this.shadow.visibility = 1 - env * 0.6
        this.mats.forEach((m, i) => m.emissiveColor.copyFrom(this.flashColor).scaleInPlace(env * 0.55).addInPlace(this.matGlow[i]))
        if (this.flashT === 0) {
          this.mats.forEach((m, i) => m.emissiveColor.copyFrom(this.matGlow[i]))
          this.beam.scaling.y = 1
          this.beam.position.y = 0.65
        }
      }
    } else {
      this.base.visibility = 0
      this.beam.visibility = 0
      this.shadow.visibility = 0
    }
    this.scene.render()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.seq++
    this.unbind()
    this.ro.disconnect()
    this.engine.stopRenderLoop()
    this.clearRig()
    this.lib.dispose()
    this.scene.dispose()
    releaseEngine(this.engine)
    this.uncover()
  }
}
