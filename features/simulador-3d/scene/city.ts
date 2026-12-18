// A cena da cidade do Simulador 3D (Babylon). Importado só por `dynamic import`
// na rota /politica/simulador: o Babylon não entra no bundle das outras páginas.
//
// B1: terreno (chão, vias, quadras) + duas malhas por prédio (corpo e vidro).
// B2 (direção de arte): materiais PBR (concreto fosco, vidro refletindo o céu),
// céu pintado em canvas + sonda de reflexo, sombra suave, e as peças repetidas
// (palmeiras, árvores, carros, torres de fundo) em thin instances: uma chamada de
// desenho por tipo. Nada é baixado: zero bytes de arte.

import { reducedMotion } from "../ui/prefs"
import { CreateScreenshotUsingRenderTargetAsync } from "@babylonjs/core/Misc/screenshotTools.pure"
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
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial"
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Matrix, Quaternion, Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents"
import { Ray } from "@babylonjs/core/Culling/ray"
import "@babylonjs/core/Meshes/thinInstanceMesh"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"

import type { BuildingId } from "../types"
import { BUILDERS } from "../buildings"
import { andaimeGeo, carMinLevel, entulhoGeo, florGeo, guindasteGeo, levelDecor, tapumeGeo } from "../buildings/decor"
import { C, lamp } from "../buildings/kit"
import { CAR_COLORS, carGeo, palmGeo, towerGeo, treeGeo, type Prop, type PropKind } from "../buildings/props"
import { Geo, mix, rng, wave, type RGB } from "./geo"
import { HORIZON, createSky } from "./env"
import { PANORAMA, PROJECT_SITES, SCENE_REGISTRY, SITE_HALF, WORLD, entryOf, type CameraPreset } from "./registry"
import { projectParts } from "../buildings/projects"
import { residenceCosmetics } from "../buildings/residence"
import { createLife } from "./life"
import type { MarketProjectWon } from "../types"

export type CityStats = { fps: number; drawCalls: number; meshes: number; triangles: number; heapMB: number | null }

/** Âncora do alerta na tela (px CSS do canvas). */
export type AnchorOnScreen = { id: BuildingId; x: number; y: number; depth: number; onScreen: boolean; occluded: boolean; /** RPG B3: distância da câmera em metros */ dist: number }

export type CityHandle = {
  focus: (id: BuildingId | null) => void
  /** Moldura dourada em volta do lote escolhido (null = some). */
  select: (id: BuildingId | null) => void
  /** RPG B2: moldura dourada (clássica) ou contorno azul luminoso (ref. 01). */
  setSelectStyle: (style: "gold" | "blue") => void
  /** RPG B4: painel lateral cobre `px` à direita; a câmera centra o alvo no que sobra. */
  setViewInset: (px: number) => void
  /** RPG B4: foto da vista atual (JPEG data URL) para o topo do painel. */
  snapshot: (w: number, h: number) => Promise<string | null>
  /** RPG B6: foto de um prédio pela câmera dele (sem esperar o voo); `low` = mais perto do chão. */
  snapshotOf: (id: BuildingId, w: number, h: number, low?: boolean) => Promise<string | null>
  /** RPG B6: para de desenhar a cidade (o último quadro fica na tela) enquanto outra cena 3D está aberta. */
  setPaused: (on: boolean) => void
  /** Onde cada âncora de alerta cai na tela agora (chamar a cada quadro). */
  anchors: () => AnchorOnScreen[]
  /** `projectId` = clicou num projeto de empresa ganho (B8). */
  onPick: (cb: (id: BuildingId | null, projectId?: string) => void) => void
  /** B8: projetos de empresa ganhos no mapa (fase e progresso). */
  setProjects: (list: MarketProjectWon[]) => void
  focusProject: (id: string) => void
  /** Onde o rótulo de cada projeto cai na tela. */
  projectAnchors: () => { id: string; x: number; y: number; onScreen: boolean }[]
  /** RPG B8: anel de luz no chão do lote (+ coluna dourada na subida), ~1,8 s; nada com movimento reduzido. */
  celebrate: (id: BuildingId, dir: "sobe" | "cai") => void
  /** B9: trânsito e gente na rua (0–1; null = metade). */
  setLife: (traffic: number | null, crowd: number | null) => void
  lifeCounts: () => { cars: number; peds: number }
  /** B7: nível visual 1–5 de cada prédio (null/ausente = 3, o normal). */
  setLevels: (levels: Partial<Record<BuildingId, number | null>>) => void
  /** B10: bens cosméticos comprados aparecem na residência. */
  setCosmetics: (owned: string[]) => void
  stats: () => CityStats
  dispose: () => void
}

/** Vias: [centro, largura]. A avenida principal é a de z = 0. */
const ROADS_Z: [number, number][] = [[-85, 10], [0, 18], [85, 10]]
const ROADS_X: [number, number][] = [[-80, 10], [0, 14], [80, 10]]
const FAR = 320
const LOT_Y = 0.17
const H = WORLD.half

/** Quadras (faixas entre as vias) e a calçada de 3 m em volta do miolo. */
const BANDS_X: [number, number][] = [[-H, -85], [-75, -7], [7, 75], [85, H]]
const BANDS_Z: [number, number][] = [[-H, -90], [-80, -9], [9, 80], [90, H]]
function blocks(): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  for (const [z0, z1] of BANDS_Z) {
    const xs = z0 >= 90 ? [BANDS_X[0], [-75, 75] as [number, number], BANDS_X[3]] : BANDS_X
    for (const [x0, x1] of xs) out.push([x0, z0, x1, z1])
  }
  return out
}

/** Grama da maquete: verde claro com manchas mais secas (varia suave por vértice). */
const GRASS: RGB = [0.25, 0.47, 0.2]
const GRASS_DRY: RGB = [0.42, 0.52, 0.27]
const grassAt = (x: number, z: number): RGB => mix(GRASS, GRASS_DRY, 0.5 + 0.5 * wave(x, z) * 0.9)

/** Campo além da cidade: não recebe sombra (fica fora do mapa de sombra). */
function outerField(): Geo {
  const g = new Geo()
  const R = FAR + 900
  // anel em quatro faixas, cada uma em grade para a cor variar
  g.grid(-R, -R, R, -H, 24, 0, grassAt)
  g.grid(-R, H, R, R, 24, 0, grassAt)
  g.grid(-R, -H, -H, H, 12, 0, grassAt)
  g.grid(H, -H, R, H, 12, 0, grassAt)
  // vias seguem até o horizonte
  for (const [z, w] of ROADS_Z) {
    g.rect(-R, z - w / 2, -H, z + w / 2, 0.03, C.asphalt)
    g.rect(H, z - w / 2, R, z + w / 2, 0.03, C.asphalt)
  }
  for (const [x, w] of ROADS_X) {
    g.rect(x - w / 2, -R, x + w / 2, -H, 0.031, C.asphalt)
    if (x !== 0) g.rect(x - w / 2, H, x + w / 2, R, 0.031, C.asphalt)
  }
  return g
}

function terrain(): Geo {
  const g = new Geo()
  g.grid(-H, -H, H, H, 34, 0, grassAt)
  // vias (mesma cor onde se cruzam: sem briga de profundidade visível)
  for (const [z, w] of ROADS_Z) g.rect(-H, z - w / 2, H, z + w / 2, 0.03, C.asphalt)
  for (const [x, w] of ROADS_X) g.rect(x - w / 2, -H, x + w / 2, x === 0 ? 80 : H, 0.031, C.asphalt)
  // canteiro central da avenida e faixas
  for (const [a, b] of [[-H, -7], [7, H]] as const) {
    g.box(a, 0, -1.2, b, 0.22, 1.2, C.concDk, C.grassDk)
    g.dashes(a, -4.6, b, -4.6, 0.04, C.stripe)
    g.dashes(a, 4.6, b, 4.6, 0.04, C.stripe)
  }
  // faixas de pedestre no cruzamento central
  for (const zc of [-11, 11]) for (let x = -6; x <= 6; x += 1.2) g.rect(x - 0.35, zc - 1.6, x + 0.35, zc + 1.6, 0.045, C.stripe)
  for (const xc of [-9, 9]) for (let z = -8; z <= 8; z += 1.2) g.rect(xc - 1.6, z - 0.35, xc + 1.6, z + 0.35, 0.045, C.stripe)
  // quadras: calçada elevada (3 m) e miolo de grama
  for (const [x0, z0, x1, z1] of blocks()) {
    g.box(x0, 0, z0, x1, 0.15, z1, C.pave, C.pave)
    g.grid(x0 + 3, z0 + 3, x1 - 3, z1 - 3, 4, 0.16, grassAt)
  }
  // postes nas duas calçadas da avenida
  for (let x = -H + 10; x < H; x += 26) {
    if (Math.abs(x) < 12) continue
    lamp(g, x, -10.4, 8)
    lamp(g, x, 10.4, 8)
  }
  return g
}

/** Ocupa algum prédio esta quadra? (a quadra vazia ganha bosque até a fatia B7). */
function occupied(b: [number, number, number, number]) {
  return SCENE_REGISTRY.some((e) => e.anchor[0] > b[0] && e.anchor[0] < b[2] && e.anchor[2] > b[1] && e.anchor[2] < b[3])
}

/** Cai num lote de projeto de empresa (B8)? Lá não nasce árvore nem prédio de fundo. */
const ALL_SITES = [...PROJECT_SITES.polo_industrial, ...PROJECT_SITES.centro_comercial]
const onSite = (x: number, z: number) => ALL_SITES.some((s) => Math.abs(x - s.x) < SITE_HALF.w + 4 && Math.abs(z - s.z) < SITE_HALF.d + 4)

/** Peças da cidade fora dos lotes: palmeiras no canteiro, árvores de rua, carros, bosques e o anel de fundo. */
function cityProps(): Prop[] {
  const out: Prop[] = []
  const r = rng(2026)
  // palmeiras no canteiro central da avenida
  for (let x = -H + 6; x < H; x += 13) if (Math.abs(x) > 12) out.push({ k: "palmeira", x, z: 0, y: 0.22, rot: r() * 6.28, s: 0.95 + r() * 0.2 })
  // árvores e palmeiras de calçada, por quadra (1,6 m para dentro do meio-fio)
  for (const b of blocks()) {
    const [x0, z0, x1, z1] = b
    const onAvenue = z0 === 9 || z1 === -9
    for (let x = x0 + 6; x <= x1 - 6; x += 15) {
      for (const z of [z0 + 1.6, z1 - 1.6]) {
        const avenueSide = (z0 === 9 && z < 10) || (z1 === -9 && z > -10)
        out.push(avenueSide || onAvenue ? { k: "palmeira", x, z, y: 0.15, rot: r() * 6.28, s: 0.85 + r() * 0.25 } : { k: "arvore", x, z, y: 0.15, rot: r() * 6.28, s: 0.75 + r() * 0.3 })
      }
    }
    if (!occupied(b)) {
      // bosque solto com algumas palmeiras
      const n = Math.round(((x1 - x0) * (z1 - z0)) / 480)
      for (let i = 0; i < n; i++) {
        const x = x0 + 6 + r() * (x1 - x0 - 12), z = z0 + 6 + r() * (z1 - z0 - 12)
        out.push({ k: r() < 0.18 ? "palmeira" : "arvore", x, z, y: 0.16, rot: r() * 6.28, s: 0.8 + r() * 0.5 })
      }
    }
  }
  // as vias ficam para o trânsito que anda (B9, scene/life.ts)
  const nearCross = (v: number, roads: [number, number][]) => roads.some(([c, w]) => Math.abs(v - c) < w / 2 + 6)
  // cinturão verde logo além da cidade
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2, d = H + 8 + r() * 38
    const x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d * 1.05
    if (nearCross(z, ROADS_Z) || nearCross(x, ROADS_X) || onSite(x, z)) continue
    out.push({ k: "arvore", x, z, rot: r() * 6.28, s: 0.9 + r() * 0.6 })
  }
  // anel de prédios ao fundo (bairros vizinhos), entre 230 e 520 m
  const TOWER_COLS: RGB[] = [
    [0.96, 0.95, 0.92],
    [0.93, 0.9, 0.84],
    [0.88, 0.88, 0.87],
    [0.95, 0.93, 0.9],
    [0.82, 0.86, 0.9],
  ]
  for (let i = 0; i < 170; i++) {
    const a = r() * Math.PI * 2, d = 230 + Math.pow(r(), 0.8) * 290
    const x = Math.cos(a) * d, z = Math.sin(a) * d
    if (nearCross(z, ROADS_Z) || nearCross(x, ROADS_X) || onSite(x, z)) continue
    const tall = r() < 0.35
    const h = tall ? 45 + r() * 45 : 14 + r() * 26
    const w = 12 + r() * 12, dp = 12 + r() * 10
    out.push({ k: r() < 0.68 ? "torreA" : "torreB", x, z, rot: Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.15, s: [w, h, dp], col: TOWER_COLS[Math.floor(r() * TOWER_COLS.length)] })
  }
  return out
}

export async function createCity(canvas: HTMLCanvasElement, opts: { lite?: boolean } = {}): Promise<CityHandle> {
  const lite = !!opts.lite
  const engine = new Engine(canvas, !lite, { stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }, false)
  engine.setHardwareScalingLevel(lite ? 1 : 1 / Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(HORIZON.r, HORIZON.g, HORIZON.b, 1)
  scene.skipPointerMovePicking = true
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogColor = HORIZON
  scene.fogStart = 420
  scene.fogEnd = 1250

  // luz de dia claro: o tone mapping ACES segura o branco do concreto sem estourar
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 0.95
  ip.contrast = 1.25

  const hemi = new HemisphericLight("ceu", new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.42
  hemi.diffuse = new Color3(0.86, 0.92, 1)
  hemi.groundColor = new Color3(0.5, 0.48, 0.42)
  const sun = new DirectionalLight("sol", new Vector3(-0.45, -0.8, 0.4), scene)
  sun.position = new Vector3(180, 320, -160)
  sun.intensity = 3.1
  sun.diffuse = new Color3(1, 0.97, 0.9)

  const pbr = (name: string, o: { rough: number; metal?: number; env?: number; twoSided?: boolean }) => {
    const m = new PBRMaterial(name, scene)
    m.albedoColor = new Color3(1, 1, 1)
    m.metallic = o.metal ?? 0
    m.roughness = o.rough
    m.environmentIntensity = o.env ?? 0.6
    // sem a textura BRDF padrão (RGBD): em parte das GPUs ela chega como NaN e o
    // ACES pinta tudo de preto; a aproximação analítica basta para a maquete
    m.environmentBRDFTexture = null
    if (o.twoSided) {
      m.backFaceCulling = false
      m.twoSidedLighting = true
    }
    return m
  }
  // concreto claro fosco (a cor vem do vértice)
  const body = pbr("sim3d-corpo", { rough: 0.86, env: 0.5 })
  // vidro: liso e meio espelhado; reflete o céu e o anel de prédios
  const glass = pbr("sim3d-vidro", { rough: 0.06, metal: 0.55, env: 1.25 })
  const veg = pbr("sim3d-vegetacao", { rough: 0.92, env: 0.35, twoSided: true })
  const car = pbr("sim3d-carro", { rough: 0.38, metal: 0.08, env: 0.8 })
  // acabamento gasto dos níveis 1 e 2 (B7)
  const worn = (name: string, f: number, rough: number) => {
    const m = pbr(name, { rough, env: 0.4 })
    m.albedoColor = new Color3(f, f * 0.98, f * 0.94)
    return m
  }
  const bodyW2 = worn("sim3d-corpo-obra", 0.86, 0.92)
  const bodyW1 = worn("sim3d-corpo-gasto", 0.7, 0.97)
  const glassW = pbr("sim3d-vidro-sujo", { rough: 0.35, metal: 0.3, env: 0.55 })
  glassW.albedoColor = new Color3(0.62, 0.62, 0.6)
  const bg = pbr("sim3d-fundo", { rough: 0.7, metal: 0.1, env: 0 })
  // o que aparece no reflexo (campo e prédios de fundo) não pode ler a própria sonda
  // (laço de realimentação no WebGL): material sem reflexo
  const far = pbr("sim3d-longe", { rough: 0.9, env: 0 })

  const ground = terrain().build("sim3d-terreno", scene, body)
  ground.isPickable = false
  ground.receiveShadows = true
  ground.freezeWorldMatrix()
  const field = outerField().build("sim3d-campo", scene, far)
  field.isPickable = false
  field.freezeWorldMatrix()

  const casters: Mesh[] = []
  const props: Prop[] = cityProps()
  const lotMeshes = new Map<BuildingId, { body?: Mesh; glass?: Mesh }>()
  for (const e of SCENE_REGISTRY) {
    const build = BUILDERS[e.buildingId]
    if (!build) continue
    const P = build()
    // carros do estacionamento aparecem conforme o nível; peças de nível em volta
    let ci = 0
    for (const p of P.props) if (p.k === "carro") Object.assign(p, { b: e.buildingId, lv: [carMinLevel(ci++), 5] })
    for (const p of levelDecor(e.buildingId, e.bounds.w, e.bounds.d)) P.props.push({ ...p, b: e.buildingId })
    const lm: { body?: Mesh; glass?: Mesh } = {}
    lotMeshes.set(e.buildingId, lm)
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
      lm[kind === "corpo" ? "body" : "glass"] = m
    }
    // peças do lote: do espaço local para o mundo (mesma rotação do prédio)
    const c = Math.cos(e.rotY), s = Math.sin(e.rotY)
    for (const p of P.props) {
      props.push({ ...p, x: e.anchor[0] + p.x * c + p.z * s, z: e.anchor[2] - p.x * s + p.z * c, y: (p.y ?? 0) + LOT_Y, rot: (p.rot ?? 0) + e.rotY })
    }
  }

  // ── peças repetidas: uma malha por tipo, thin instances ──
  // receive: false = só projeta (peça pequena demais para o texel de 0,2 m: daria acne)
  const KINDS: Record<PropKind, { geo: () => Geo; mat: PBRMaterial; shadow: boolean; receive?: boolean }> = {
    palmeira: { geo: palmGeo, mat: veg, shadow: true },
    arvore: { geo: treeGeo, mat: veg, shadow: true },
    carro: { geo: carGeo, mat: car, shadow: true, receive: false },
    torreA: { geo: () => towerGeo("A"), mat: bg, shadow: false },
    torreB: { geo: () => towerGeo("B"), mat: bg, shadow: false },
    tapume: { geo: tapumeGeo, mat: body, shadow: true },
    andaime: { geo: andaimeGeo, mat: body, shadow: true },
    entulho: { geo: entulhoGeo, mat: body, shadow: true },
    flor: { geo: florGeo, mat: body, shadow: true },
    guindaste: { geo: guindasteGeo, mat: body, shadow: true },
  }
  // peças que dependem do nível: matriz guardada para acender/apagar (escala 0)
  const levelSets: { mesh: Mesh; mats: Float32Array; list: Prop[]; full: Float32Array }[] = []
  const bgMeshes: Mesh[] = []
  const tmpQ = new Quaternion(), tmpS = new Vector3(), tmpT = new Vector3(), tmpM = new Matrix()
  for (const kind of Object.keys(KINDS) as PropKind[]) {
    const list = props.filter((p) => p.k === kind)
    if (!list.length) continue
    const def = KINDS[kind]
    const mesh = def.geo().build(`sim3d-${kind}`, scene, def.mat)
    const mats = new Float32Array(list.length * 16)
    const cols = new Float32Array(list.length * 4)
    list.forEach((p, i) => {
      const sc = p.s ?? 1
      if (typeof sc === "number") tmpS.set(sc, sc, sc)
      else tmpS.set(sc[0], sc[1], sc[2])
      Quaternion.RotationYawPitchRollToRef(p.rot ?? 0, 0, 0, tmpQ)
      tmpT.set(p.x, p.y ?? 0, p.z)
      Matrix.ComposeToRef(tmpS, tmpQ, tmpT, tmpM)
      tmpM.copyToArray(mats, i * 16)
      const col = p.col ?? [1, 1, 1]
      cols.set([col[0], col[1], col[2], 1], i * 4)
    })
    if (list.some((p) => p.b)) levelSets.push({ mesh, mats, list, full: mats.slice() })
    mesh.thinInstanceSetBuffer("matrix", mats, 16, false)
    mesh.thinInstanceSetBuffer("color", cols, 4, true)
    mesh.thinInstanceRefreshBoundingInfo(false)
    mesh.isPickable = false
    mesh.receiveShadows = def.receive ?? def.shadow
    mesh.freezeWorldMatrix()
    if (def.shadow) casters.push(mesh)
    else bgMeshes.push(mesh)
  }

  const life = createLife(scene, {
    roadsZ: ROADS_Z,
    roadsX: ROADS_X,
    stopX0: 80,
    half: H,
    blocks: blocks(),
    plaza: [entryOf("praca")!.anchor[0], entryOf("praca")!.anchor[2]],
    carGeo: carGeo(),
    carColors: CAR_COLORS,
    carMat: car,
    personMat: body,
  })
  life.set(null, null)

  const sky = createSky(scene, [field, ...bgMeshes], lite)
  for (const m of [body, glass, veg, car, bodyW1, bodyW2, glassW]) m.reflectionTexture = sky.probe.cubeTexture

  let shadows: ShadowGenerator | null = null
  if (!lite) {
    shadows = new ShadowGenerator(2048, sun)
    shadows.usePercentageCloserFiltering = true
    shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
    shadows.darkness = 0.32
    shadows.bias = 0.0015
    shadows.normalBias = 0.02
    for (const m of casters) shadows.addShadowCaster(m, false)
    sun.autoUpdateExtends = false
    sun.shadowMinZ = 1
    sun.shadowMaxZ = 700
    sun.orthoLeft = -H - 30
    sun.orthoRight = H + 30
    sun.orthoTop = H + 30
    sun.orthoBottom = -H - 30
    // cena estática: o mapa de sombra é desenhado uma vez só
    const map = shadows.getShadowMap()
    if (map) map.refreshRate = 0
  }
  // o PBR compila em paralelo: a sombra e o reflexo tirados no 1º quadro saem sem
  // as malhas que ainda não estavam prontas. Com tudo pronto, tira de novo (uma vez).
  scene.executeWhenReady(() => {
    shadows?.getShadowMap()?.resetRefreshCounter()
    sky.probe.cubeTexture.resetRefreshCounter()
  })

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
  cam.maxZ = 2400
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
    // B13: movimento reduzido = a câmera pula, sem voo
    fly = { from, to: { ...to, alpha: a }, t0: performance.now(), dur: reducedMotion() ? 0 : 900 }
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const L = (a: number, b: number, t: number) => a + (b - a) * t

  scene.onBeforeRenderObservable.add(() => {
    if (fly) {
      const t = fly.dur <= 0 ? 1 : Math.min(1, (performance.now() - fly.t0) / fly.dur)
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

  let pickCb: ((id: BuildingId | null, projectId?: string) => void) | null = null
  scene.onPointerObservable.add((pi) => {
    if (pi.type !== PointerEventTypes.POINTERTAP || !pickCb) return
    const hit = scene.pick(scene.pointerX, scene.pointerY, (m) => !!m.metadata?.buildingId)
    const md = hit?.pickedMesh?.metadata as { buildingId?: BuildingId; projectId?: string } | undefined
    pickCb(md?.buildingId ?? null, md?.projectId)
  })

  // projetos de empresa ganhos (B8): uma malha por projeto, refeita quando a fase muda
  const projMeshes = new Map<string, { sig: string; meshes: Mesh[]; site: { x: number; z: number; rotY: number } }>()
  const setProjects = (list: MarketProjectWon[]) => {
    const used = new Set<string>()
    const slotOf = new Map<string, number>()
    for (const kind of ["polo_industrial", "centro_comercial"] as const) list.filter((p) => p.building === kind).forEach((p, i) => slotOf.set(p.id, i))
    for (const p of list) {
      const sites = PROJECT_SITES[p.building as keyof typeof PROJECT_SITES]
      const slot = slotOf.get(p.id) ?? 0
      if (!sites || slot >= sites.length) continue
      used.add(p.id)
      const sig = `${p.phase}:${p.phase === "obra" ? Math.round(p.progress * 10) : 0}:${slot}`
      const cur = projMeshes.get(p.id)
      if (cur?.sig === sig) continue
      cur?.meshes.forEach((m) => m.dispose())
      const site = sites[slot]
      const P = projectParts(p)
      const meshes: Mesh[] = []
      for (const [kind, geo, mat] of [["corpo", P.body, body], ["vidro", P.glass, glass]] as const) {
        if (!geo.count) continue
        const m = geo.build(`sim3d-projeto-${p.id}-${kind}`, scene, mat)
        m.position.set(site.x, LOT_Y - 0.1, site.z)
        m.rotation.y = site.rotY
        m.metadata = { buildingId: p.building, projectId: p.id }
        m.receiveShadows = true
        m.freezeWorldMatrix()
        if (kind === "corpo") shadows?.addShadowCaster(m, false)
        meshes.push(m)
      }
      projMeshes.set(p.id, { sig, meshes, site })
    }
    for (const [id, cur] of projMeshes) {
      if (used.has(id)) continue
      cur.meshes.forEach((m) => m.dispose())
      projMeshes.delete(id)
    }
    shadows?.getShadowMap()?.resetRefreshCounter()
  }
  // bens da residência (B10): uma malha de corpo e uma de vidro, refeitas quando a lista muda
  let cosSig = ""
  let cosMeshes: Mesh[] = []
  const setCosmetics = (owned: string[]) => {
    const sig = [...owned].sort().join(",")
    if (sig === cosSig) return
    cosSig = sig
    cosMeshes.forEach((m) => m.dispose())
    cosMeshes = []
    const e = entryOf("residencia")
    if (!e || !owned.length) {
      shadows?.getShadowMap()?.resetRefreshCounter()
      return
    }
    const P = residenceCosmetics(owned)
    for (const [kind, geo, mat] of [["corpo", P.body, body], ["vidro", P.glass, glass]] as const) {
      if (!geo.count) continue
      const m = geo.build(`sim3d-residencia-bens-${kind}`, scene, mat)
      m.position.set(e.anchor[0], e.anchor[1] + LOT_Y, e.anchor[2])
      m.rotation.y = e.rotY
      m.metadata = { buildingId: "residencia" }
      m.receiveShadows = true
      m.freezeWorldMatrix()
      if (kind === "corpo") shadows?.addShadowCaster(m, false)
      cosMeshes.push(m)
    }
    shadows?.getShadowMap()?.resetRefreshCounter()
  }
  const projTmp = new Vector3()
  const projectAnchors = () => {
    const rw = engine.getRenderWidth(), rh = engine.getRenderHeight()
    const sx = canvas.clientWidth / rw, sy = canvas.clientHeight / rh
    const vp = cam.viewport.toGlobal(rw, rh)
    const tm = scene.getTransformMatrix()
    return [...projMeshes].map(([id, { site }]) => {
      Vector3.ProjectToRef(new Vector3(site.x, 16, site.z), Matrix.IdentityReadOnly, tm, vp, projTmp)
      return { id, x: projTmp.x * sx, y: projTmp.y * sy, onScreen: projTmp.z > 0 && projTmp.z < 1 && projTmp.x >= 0 && projTmp.x <= rw && projTmp.y >= 0 && projTmp.y <= rh }
    })
  }

  // ── moldura de seleção: 4 réguas douradas no chão do lote, sem luz e sem sombra ──
  const selMat = new StandardMaterial("sim3d-selecao", scene)
  selMat.disableLighting = true
  selMat.emissiveColor = new Color3(0.95, 0.72, 0.02)
  let selMesh: Mesh | null = null
  let selGlow: Mesh | null = null
  let selStyle: "gold" | "blue" = "gold"
  let selId: BuildingId | null = null
  const glowMat = new StandardMaterial("sim3d-selecao-brilho", scene)
  glowMat.disableLighting = true
  glowMat.emissiveColor = new Color3(0.3, 0.85, 1)
  glowMat.alpha = 0.3
  glowMat.backFaceCulling = false
  const setSelectStyle = (style: "gold" | "blue") => {
    selStyle = style
    selMat.emissiveColor = style === "blue" ? new Color3(0.35, 0.88, 1) : new Color3(0.95, 0.72, 0.02)
    select(selId)
  }
  const select = (id: BuildingId | null) => {
    selMesh?.dispose()
    selMesh = null
    selGlow?.dispose()
    selGlow = null
    selId = id
    const e = id ? entryOf(id) : null
    if (!e) return
    const g = new Geo()
    const w = e.bounds.w / 2 + 3, d = e.bounds.d / 2 + 3, t = 0.9, y0 = 0.02, y1 = 0.12
    const gold: RGB = [1, 1, 1]
    g.box(-w, y0, -d, w, y1, -d + t, gold)
    g.box(-w, y0, d - t, w, y1, d, gold)
    g.box(-w, y0, -d, -w + t, y1, d, gold)
    g.box(w - t, y0, -d, w, y1, d, gold)
    const m = g.build(`sim3d-selecao-${e.buildingId}`, scene, selMat)
    m.position.set(e.anchor[0], e.anchor[1] + LOT_Y, e.anchor[2])
    m.rotation.y = e.rotY
    m.isPickable = false
    m.freezeWorldMatrix()
    selMesh = m
    if (selStyle === "blue") {
      // véu azul baixo em volta do lote: o "contorno luminoso" da ref. 01
      const v = new Geo()
      const h = 2.2, th = 0.05
      v.box(-w, y1, -d, w, h, -d + th, gold)
      v.box(-w, y1, d - th, w, h, d, gold)
      v.box(-w, y1, -d, -w + th, h, d, gold)
      v.box(w - th, y1, -d, w, h, d, gold)
      const gm = v.build(`sim3d-selecao-veu-${e.buildingId}`, scene, glowMat)
      gm.position.copyFrom(m.position)
      gm.rotation.y = e.rotY
      gm.isPickable = false
      gm.freezeWorldMatrix()
      selGlow = gm
    }
  }

  // ── âncoras de alerta: mundo → tela; oclusão por raio a cada 8 quadros ──
  const anchorWorld = SCENE_REGISTRY.map((e) => {
    const [ax, ay, az] = e.alertAnchor
    const c = Math.cos(e.rotY), s = Math.sin(e.rotY)
    return { id: e.buildingId, p: new Vector3(e.anchor[0] + ax * c + az * s, e.anchor[1] + LOT_Y + ay, e.anchor[2] - ax * s + az * c) }
  })
  const occluded = new Map<BuildingId, boolean>()
  const ray = new Ray(Vector3.Zero(), new Vector3(0, 0, 1), 1)
  let occFrame = 0
  scene.onAfterRenderObservable.add(() => {
    if (++occFrame % 8) return
    const eye = cam.globalPosition
    for (const a of anchorWorld) {
      const dir = a.p.subtract(eye)
      const dist = dir.length()
      ray.origin.copyFrom(eye)
      ray.direction.copyFrom(dir.scaleInPlace(1 / dist))
      ray.length = dist
      const hit = scene.pickWithRay(ray, (m) => !!m.metadata?.buildingId && m.metadata.buildingId !== a.id)
      occluded.set(a.id, !!hit?.hit && hit.distance < dist - 1)
    }
  })
  const tmp = new Vector3()
  const anchors = () => {
    const rw = engine.getRenderWidth(), rh = engine.getRenderHeight()
    const sx = canvas.clientWidth / rw, sy = canvas.clientHeight / rh
    const vp = cam.viewport.toGlobal(rw, rh)
    const tm = scene.getTransformMatrix()
    return anchorWorld.map(({ id, p }) => {
      Vector3.ProjectToRef(p, Matrix.IdentityReadOnly, tm, vp, tmp)
      const onScreen = tmp.z > 0 && tmp.z < 1 && tmp.x >= 0 && tmp.x <= rw && tmp.y >= 0 && tmp.y <= rh
      return { id, x: tmp.x * sx, y: tmp.y * sy, depth: tmp.z, onScreen, occluded: occluded.get(id) ?? false, dist: Vector3.Distance(cam.globalPosition, p) }
    })
  }

  const instr = new SceneInstrumentation(scene)
  instr.captureFrameTime = false

  if (process.env.NODE_ENV !== "production") (window as unknown as { __sim3d?: Scene }).__sim3d = scene
  const frame = () => scene.render()
  engine.runRenderLoop(frame)
  let paused = false
  const ro = new ResizeObserver(() => {
    engine.resize()
    // pausada, o redimensionamento limpa a tela: redesenha um quadro
    if (paused) scene.render()
  })
  ro.observe(canvas)

  const ZERO = new Float32Array(16)
  const setLevels = (levels: Partial<Record<BuildingId, number | null>>) => {
    const lvOf = (id: BuildingId) => {
      const v = levels[id]
      return v == null ? 3 : Math.max(1, Math.min(5, Math.round(v)))
    }
    for (const set of levelSets) {
      set.list.forEach((p, i) => {
        if (!p.b || !p.lv) return
        const l = lvOf(p.b)
        set.mats.set(l >= p.lv[0] && l <= p.lv[1] ? set.full.subarray(i * 16, i * 16 + 16) : ZERO, i * 16)
      })
      set.mesh.thinInstanceBufferUpdated("matrix")
      set.mesh.thinInstanceRefreshBoundingInfo(false)
    }
    for (const [id, lm] of lotMeshes) {
      const l = lvOf(id)
      if (lm.body) lm.body.material = l === 1 ? bodyW1 : l === 2 ? bodyW2 : body
      if (lm.glass) lm.glass.material = l === 1 ? glassW : glass
    }
    // a sombra é estática: redesenha uma vez com as peças novas
    shadows?.getShadowMap()?.resetRefreshCounter()
  }
  setLevels({})

  // ── RPG B4: deslocamento do alvo na tela (painel lateral) ──
  let insetPx = 0
  cam.targetScreenOffset = new Vector2(0, 0)
  scene.onBeforeRenderObservable.add(() => {
    const w = canvas.clientWidth || 1
    if (!insetPx) {
      if (cam.targetScreenOffset.x !== 0) cam.targetScreenOffset.x = 0
      return
    }
    const visW = 2 * cam.radius * Math.tan(cam.fov / 2) * (w / (canvas.clientHeight || 1))
    cam.targetScreenOffset.x = (insetPx / 2 / w) * visW
  })
  const setViewInset = (px: number) => {
    insetPx = Math.max(0, px)
  }
  const snapshot = async (w: number, h: number) => {
    try {
      return await CreateScreenshotUsingRenderTargetAsync(engine, cam, { width: w, height: h }, "image/jpeg", 1, true, undefined, false, false, false, 0.85)
    } catch {
      return null
    }
  }

  const snapshotOf = async (id: BuildingId, w: number, h: number, low = false) => {
    const e = entryOf(id)
    if (!e) return snapshot(w, h)
    const p = e.cameraPreset
    const shot = new ArcRotateCamera("sim3d-shot", p.alpha, low ? Math.min(1.42, p.beta + 0.22) : p.beta, low ? p.radius * 0.82 : p.radius, new Vector3(...p.target), scene)
    shot.minZ = cam.minZ
    shot.maxZ = cam.maxZ
    shot.fov = cam.fov
    try {
      return await CreateScreenshotUsingRenderTargetAsync(engine, shot, { width: w, height: h }, "image/jpeg", 1, true, undefined, false, false, false, 0.85)
    } catch {
      return null
    } finally {
      shot.dispose()
    }
  }
  // ── RPG B8: subida/queda de nível do setor — anel que abre (sobe) ou fecha (cai) e
  // uma coluna de luz dourada só na subida. Duas malhas temporárias, sem luz e sem sombra.
  const celebrate = (id: BuildingId, dir: "sobe" | "cai") => {
    const e = entryOf(id)
    if (!e || reducedMotion()) return
    const up = dir === "sobe"
    const r = Math.max(e.bounds.w, e.bounds.d) / 2 + 5
    const n = 56
    const white: RGB = [1, 1, 1]
    const ringG = new Geo()
    const colG = new Geo()
    const rc = r * 0.78, hc = 30
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1)
      ringG.quad([c0 * r * 0.9, 0, s0 * r * 0.9], [c1 * r * 0.9, 0, s1 * r * 0.9], [c1 * r, 0, s1 * r], [c0 * r, 0, s0 * r], white, [0, 1, 0])
      if (up) colG.quad([c0 * rc, 0, s0 * rc], [c1 * rc, 0, s1 * rc], [c1 * rc, hc, s1 * rc], [c0 * rc, hc, s0 * rc], white)
    }
    const mat = (name: string, c: Color3) => {
      const m = new StandardMaterial(name, scene)
      m.disableLighting = true
      m.emissiveColor = c
      m.backFaceCulling = false
      m.alpha = 0
      return m
    }
    const tint = up ? new Color3(1, 0.82, 0.36) : new Color3(0.95, 0.4, 0.3)
    const ring = ringG.build(`sim3d-fx-anel-${id}`, scene, mat("sim3d-fx-anel", tint))
    const col = up ? colG.build(`sim3d-fx-coluna-${id}`, scene, mat("sim3d-fx-coluna", new Color3(1, 0.86, 0.45))) : null
    const base = new Vector3(e.anchor[0], e.anchor[1] + LOT_Y + 0.25, e.anchor[2])
    for (const m of col ? [ring, col] : [ring]) {
      m.position.copyFrom(base)
      m.isPickable = false
    }
    const t0 = performance.now()
    const D = 1800
    const ease = (x: number) => 1 - Math.pow(1 - x, 3)
    const obs = scene.onBeforeRenderObservable.add(() => {
      const t = Math.min(1, (performance.now() - t0) / D)
      const k = ease(t)
      const sc = up ? 0.55 + 0.6 * k : 1.15 - 0.5 * k
      ring.scaling.set(sc, 1, sc)
      ring.material!.alpha = (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85) * (up ? 0.9 : 0.65)
      if (col) {
        col.scaling.set(1, 0.25 + 0.75 * k, 1)
        col.material!.alpha = (t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75) * 0.26
      }
      if (t >= 1) {
        scene.onBeforeRenderObservable.remove(obs)
        for (const m of col ? [ring, col] : [ring]) {
          m.material?.dispose()
          m.dispose()
        }
      }
    })
  }

  const setPaused = (on: boolean) => {
    if (on === paused) return
    paused = on
    if (on) engine.stopRenderLoop(frame)
    else engine.runRenderLoop(frame)
  }

  return {
    setViewInset,
    snapshot,
    snapshotOf,
    setPaused,
    celebrate,
    setLife: (t, c) => life.set(t, c),
    lifeCounts: () => life.counts(),
    setLevels,
    setCosmetics,
    setProjects,
    projectAnchors,
    focusProject(id) {
      const p = projMeshes.get(id)
      if (!p) return
      const front = p.site.rotY === 0 ? -Math.PI / 2 - 0.5 : Math.PI / 2 - 0.5
      flyTo({ alpha: front, beta: 1.05, radius: 90, target: [p.site.x, 4, p.site.z] })
    },
    focus(id) {
      const e = id ? entryOf(id) : null
      flyTo(e ? e.cameraPreset : PANORAMA)
    },
    onPick(cb) {
      pickCb = cb
    },
    select,
    setSelectStyle,
    anchors,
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
      selMesh?.dispose()
      for (const p of projMeshes.values()) p.meshes.forEach((m) => m.dispose())
      life.dispose()
      instr.dispose()
      shadows?.dispose()
      sky.dispose()
      scene.dispose()
      engine.dispose()
    },
  }
}
