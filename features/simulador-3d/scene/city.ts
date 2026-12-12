// A cena da cidade do Simulador 3D (Babylon). Importado só por `dynamic import`
// na rota /politica/simulador: o Babylon não entra no bundle das outras páginas.
//
// Uma malha de terreno (chão, vias, quadras) + duas malhas por prédio (corpo e
// vidro). Tudo estático: matriz congelada, sem textura, cor por vértice.

import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera"
import "@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput"
import "@babylonjs/core/Cameras/Inputs/arcRotateCameraKeyboardMoveInput"
import "@babylonjs/core/Cameras/Inputs/arcRotateCameraMouseWheelInput"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator"
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents"
import "@babylonjs/core/Culling/ray"
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"

import type { BuildingId } from "../types"
import { BUILDERS } from "../buildings"
import { C } from "../buildings/kit"
import { Geo } from "./geo"
import { PANORAMA, SCENE_REGISTRY, WORLD, entryOf, type CameraPreset } from "./registry"

export type CityStats = { fps: number; drawCalls: number; meshes: number; triangles: number; heapMB: number | null }

export type CityHandle = {
  focus: (id: BuildingId | null) => void
  onPick: (cb: (id: BuildingId | null) => void) => void
  stats: () => CityStats
  dispose: () => void
}

const SKY = new Color3(0.72, 0.83, 0.93)

/** Vias: [centro, largura]. A avenida principal é a de z = 0. */
const ROADS_Z: [number, number][] = [[-85, 10], [0, 18], [85, 10]]
const ROADS_X: [number, number][] = [[-80, 10], [0, 14], [80, 10]]
const FAR = 320
const LOT_Y = 0.17

/** Campo além da cidade: não recebe sombra (fica fora do mapa de sombra). */
function outerField(): Geo {
  const g = new Geo()
  const R = FAR + 400, H = WORLD.half
  g.rect(-R, -R, R, -H, 0, C.grass)
  g.rect(-R, H, R, R, 0, C.grass)
  g.rect(-R, -H, -H, H, 0, C.grass)
  g.rect(H, -H, R, H, 0, C.grass)
  return g
}

function terrain(): Geo {
  const g = new Geo()
  const H = WORLD.half
  g.rect(-H, -H, H, H, 0, C.grass)
  // vias (mesma cor onde se cruzam: sem briga de profundidade visível)
  for (const [z, w] of ROADS_Z) g.rect(-FAR, z - w / 2, FAR, z + w / 2, 0.03, C.asphalt)
  for (const [x, w] of ROADS_X) g.rect(x - w / 2, -FAR, x + w / 2, x === 0 ? 80 : FAR, 0.031, C.asphalt)
  // canteiro central da avenida e faixas
  for (const [a, b] of [[-FAR, -7], [7, FAR]] as const) {
    g.box(a, 0, -1.2, b, 0.22, 1.2, C.concDk, C.grassDk)
    g.dashes(a, -4.6, b, -4.6, 0.04, C.stripe)
    g.dashes(a, 4.6, b, 4.6, 0.04, C.stripe)
  }
  // faixas de pedestre no cruzamento central
  for (const zc of [-11, 11]) for (let x = -6; x <= 6; x += 1.2) g.rect(x - 0.35, zc - 1.6, x + 0.35, zc + 1.6, 0.045, C.stripe)
  for (const xc of [-9, 9]) for (let z = -8; z <= 8; z += 1.2) g.rect(xc - 1.6, z - 0.35, xc + 1.6, z + 0.35, 0.045, C.stripe)
  // quadras: calçada elevada (3 m) e miolo de grama
  const bandsX: [number, number][] = [[-H, -85], [-75, -7], [7, 75], [85, H]]
  const bandsZ: [number, number][] = [[-H, -90], [-80, -9], [9, 80], [90, H]]
  for (const [z0, z1] of bandsZ) {
    const xs = z0 >= 90 ? [bandsX[0], [-75, 75] as [number, number], bandsX[3]] : bandsX
    for (const [x0, x1] of xs) {
      g.box(x0, 0, z0, x1, 0.15, z1, C.pave, C.pave)
      g.rect(x0 + 3, z0 + 3, x1 - 3, z1 - 3, 0.16, C.grass)
    }
  }
  return g
}

export async function createCity(canvas: HTMLCanvasElement, opts: { lite?: boolean } = {}): Promise<CityHandle> {
  const lite = !!opts.lite
  const engine = new Engine(canvas, !lite, { stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }, false)
  engine.setHardwareScalingLevel(lite ? 1 : 1 / Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(SKY.r, SKY.g, SKY.b, 1)
  scene.skipPointerMovePicking = true
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogColor = SKY
  scene.fogStart = 240
  scene.fogEnd = 620

  const hemi = new HemisphericLight("ceu", new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.62
  hemi.groundColor = new Color3(0.55, 0.52, 0.46)
  const sun = new DirectionalLight("sol", new Vector3(-0.45, -0.8, 0.4), scene)
  sun.position = new Vector3(180, 320, -160)
  sun.intensity = 1.05

  const body = new StandardMaterial("sim3d-corpo", scene)
  body.diffuseColor = new Color3(1, 1, 1)
  body.specularColor = new Color3(0.06, 0.06, 0.06)
  const glass = new StandardMaterial("sim3d-vidro", scene)
  glass.diffuseColor = new Color3(0.85, 0.9, 0.95)
  glass.specularColor = new Color3(0.9, 0.9, 0.9)
  glass.specularPower = 96
  glass.emissiveColor = new Color3(0.05, 0.08, 0.11)

  const ground = terrain().build("sim3d-terreno", scene, body)
  ground.isPickable = false
  ground.receiveShadows = true
  ground.freezeWorldMatrix()
  const field = outerField().build("sim3d-campo", scene, body)
  field.isPickable = false
  field.freezeWorldMatrix()

  const casters: Mesh[] = []
  for (const e of SCENE_REGISTRY) {
    const build = BUILDERS[e.buildingId]
    if (!build) continue
    const P = build()
    for (const [kind, geo, mat] of [["corpo", P.body, body], ["vidro", P.glass, glass]] as const) {
      if (!geo.count) continue
      const m = geo.build(`sim3d-${e.buildingId}-${kind}`, scene, mat)
      // lote em cima da quadra (calçada 0,15 m + grama 0,16 m)
      m.position.set(e.anchor[0], e.anchor[1] + LOT_Y, e.anchor[2])
      m.rotation.y = e.rotY
      m.metadata = { buildingId: e.buildingId }
      m.receiveShadows = true
      m.freezeWorldMatrix()
      if (kind === "corpo") casters.push(m)
    }
  }

  let shadows: ShadowGenerator | null = null
  if (!lite) {
    shadows = new ShadowGenerator(2048, sun)
    shadows.usePercentageCloserFiltering = true
    shadows.bias = 0.0015
    shadows.normalBias = 0.02
    for (const m of casters) shadows.addShadowCaster(m, false)
    sun.autoUpdateExtends = false
    sun.shadowMinZ = 1
    sun.shadowMaxZ = 700
    sun.orthoLeft = -WORLD.half - 30
    sun.orthoRight = WORLD.half + 30
    sun.orthoTop = WORLD.half + 30
    sun.orthoBottom = -WORLD.half - 30
    // cena estática: o mapa de sombra é desenhado uma vez só
    const map = shadows.getShadowMap()
    if (map) map.refreshRate = 0
  }

  // ── câmera oblíqua: zoom, pan no plano do chão, rotação com inclinação limitada ──
  const cam = new ArcRotateCamera("sim3d-cam", PANORAMA.alpha, PANORAMA.beta, PANORAMA.radius, new Vector3(...PANORAMA.target), scene)
  cam.lowerBetaLimit = 0.45
  cam.upperBetaLimit = 1.28
  cam.lowerRadiusLimit = 35
  cam.upperRadiusLimit = 340
  cam.wheelDeltaPercentage = 0.01
  cam.pinchDeltaPercentage = 0.004
  cam.panningSensibility = 40
  cam.mapPanning = true
  cam.panningInertia = 0.85
  cam.minZ = 1
  cam.maxZ = 1600
  cam.fov = 0.75
  cam.attachControl(canvas, true)

  // voo suave até um preset (foco no prédio ou volta ao panorama)
  let fly: { from: CameraPreset; to: CameraPreset; t0: number; dur: number } | null = null
  const nowPreset = (): CameraPreset => ({ alpha: cam.alpha, beta: cam.beta, radius: cam.radius, target: [cam.target.x, cam.target.y, cam.target.z] })
  const flyTo = (to: CameraPreset) => {
    const from = nowPreset()
    // caminho curto em alpha
    let a = to.alpha
    while (a - from.alpha > Math.PI) a -= Math.PI * 2
    while (a - from.alpha < -Math.PI) a += Math.PI * 2
    fly = { from, to: { ...to, alpha: a }, t0: performance.now(), dur: 900 }
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const L = (a: number, b: number, t: number) => a + (b - a) * t

  scene.onBeforeRenderObservable.add(() => {
    if (fly) {
      const t = Math.min(1, (performance.now() - fly.t0) / fly.dur)
      const k = ease(t)
      cam.alpha = L(fly.from.alpha, fly.to.alpha, k)
      cam.beta = L(fly.from.beta, fly.to.beta, k)
      cam.radius = L(fly.from.radius, fly.to.radius, k)
      cam.target.set(
        L(fly.from.target[0], fly.to.target[0], k),
        L(fly.from.target[1], fly.to.target[1], k),
        L(fly.from.target[2], fly.to.target[2], k),
      )
      if (t >= 1) fly = null
    }
    const h = WORLD.panHalf
    const tg = cam.target
    if (tg.x > h) tg.x = h
    if (tg.x < -h) tg.x = -h
    if (tg.z > h) tg.z = h
    if (tg.z < -h) tg.z = -h
    if (tg.y < 0) tg.y = 0
    if (tg.y > 40) tg.y = 40
  })

  // arrastar/rodar cancela o voo em andamento
  const stopFly = () => {
    fly = null
  }
  canvas.addEventListener("pointerdown", stopFly)
  canvas.addEventListener("wheel", stopFly, { passive: true })

  let pickCb: ((id: BuildingId | null) => void) | null = null
  scene.onPointerObservable.add((pi) => {
    if (pi.type !== PointerEventTypes.POINTERTAP || !pickCb) return
    const hit = scene.pick(scene.pointerX, scene.pointerY, (m) => !!m.metadata?.buildingId)
    pickCb((hit?.pickedMesh?.metadata?.buildingId as BuildingId | undefined) ?? null)
  })

  const instr = new SceneInstrumentation(scene)
  instr.captureFrameTime = false

  engine.runRenderLoop(() => scene.render())
  const ro = new ResizeObserver(() => engine.resize())
  ro.observe(canvas)

  return {
    focus(id) {
      const e = id ? entryOf(id) : null
      flyTo(e ? e.cameraPreset : PANORAMA)
    },
    onPick(cb) {
      pickCb = cb
    },
    stats() {
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
      return {
        fps: Math.round(engine.getFps()),
        drawCalls: instr.drawCallsCounter.current,
        meshes: scene.getActiveMeshes().length,
        triangles: Math.round(scene.getActiveIndices() / 3),
        heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
      }
    },
    dispose() {
      ro.disconnect()
      canvas.removeEventListener("pointerdown", stopFly)
      canvas.removeEventListener("wheel", stopFly)
      instr.dispose()
      shadows?.dispose()
      scene.dispose()
      engine.dispose()
    },
  }
}
