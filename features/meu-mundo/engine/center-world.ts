// features/meu-mundo/engine/center-world.ts
//
// Constrói o Centro da cidade (mm3d-17) a partir da planta que veio do
// servidor (freelandoo-backend/src/utils/meuMundoCenter.js). É a MESMA para
// todas as salas: a sala só muda quem está nela.
//
// Desde o mm3d-53 o centro é STEAMPUNK, como os bairros: o desenho do chão,
// da praça, do pedestal, da cerca e do portal mora em steampunk/center.ts (com
// o kit do bairro); aqui só se monta. O estático vai em poucas malhas, uma por
// material (lajes, rua, areia, paralelepípedo, acabamento, luz, poças), em
// blocos de 110 m para a câmera recortar o que está atrás. Os prédios são os
// GLBs do pipeline (center-models: acabamento, cantaria, emblema e luz);
// enquanto um não chega — ou se falhar — fica no lugar um bloco simples com a
// pegada, a porta e a placa do local, para nunca haver buraco nem atravessar
// fachada (a colisão é sempre a do servidor).
//
// O que mexe (engrenagens de praça, portal e prédios; vapor das chaminés) é um
// SteamFx só: uma malha de engrenagem com thin instances e um sistema de
// partículas, com alcance pela distância e nada no perfil leve. Dia e noite
// pelo relógio de Brasília, igual ao bairro.
//
// Nada aqui carrega interior, animação de academia/luta ou casa de bairro.

import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Matrix } from "@babylonjs/core/Maths/math.vector"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { Scene } from "@babylonjs/core/scene"
import { GeoBuilder, frameOf, place, type RGB } from "./geometry"
import type { Box2 } from "./collision"
import type { BuiltWorld } from "./world"
import { CenterModels } from "./center-models"
import { buildCodePlace, isCodePlace } from "./center-code-places"
import { loadStatues } from "./statues"
import { QUALITY, type QualityTier } from "./quality"
import { ChunkedGeo, SteamGeo } from "./steampunk/geo"
import { TILE, createSteamMaterials } from "./steampunk/materials"
import { SteamFx } from "./steampunk/fx"
import { Sky, applyGrade, applyLights, brasiliaHour, nightFactor } from "./steampunk/atmosphere"
import { GroundShade, footShade } from "./steampunk/ground-shade"
import { createAmbientFx } from "./ambiente-fx/ambient-fx"
import { PortalVortex } from "../dominio/engine/portal-fx"
import { steamSkyline } from "./steampunk/neighborhood"
import { SP } from "./steampunk/palette"
import type { GearSpec } from "./steampunk/kit"
import type { V3 } from "./steampunk/geo"
import { GATE_TINT, centerBoundary, centerDomainGate, centerFronts, centerGround, centerPlaza, centerPortal, centerStreets, type CenterCtx } from "./steampunk/center"
import type { CenterGate, CenterLayout, CenterPlace, HouseCatalog, Interactable } from "../types"

export interface CenterLabels {
  /** Nome do local já traduzido. */
  place: (p: CenterPlace) => string
  /** Letreiro do portal (volta para casa). */
  portal: string
  /** 03/12: placa de cada portão dos Domínios ("I · Floresta da Lua"). */
  gate?: (g: CenterGate) => string
}

/** Os nomes do atlas, na ordem das células: os locais, o portal e os portões dos Domínios. */
export function centerSignNames(c: CenterLayout, labels: CenterLabels): string[] {
  return [...c.places.map((p) => labels.place(p)), labels.portal, ...(c.domainGates ?? []).map((g) => (labels.gate ? labels.gate(g) : g.domain))]
}

// Blocos de reserva: alvenaria com um tom por zona (a identidade vem do modelo).
const ZONE: Record<CenterPlace["zone"], RGB> = {
  comercial: SP.masonry,
  educacional: SP.masonryLight,
  atividades: SP.masonryDark,
  civica: SP.stoneLight,
}

// ── Atlas dos letreiros: um local por linha e o portal na última ─────────────
// (12 células de 84 px cabem nos 1024: 11 locais + portal; com os 18 de hoje
// a célula encolhe para caber todos.)
const ATLAS_W = 1024
const ATLAS_H = 2048
/** 03/12: atlas das placas dos portões dos Domínios (7 células de ~146 px). */
const GATE_ATLAS_H = 1024

function cellH(n: number) {
  return Math.floor(ATLAS_H / n)
}

/**
 * Placa vitoriana: fundo grafite, filete duplo de latão, rebites nas pontas e
 * o nome em creme — cabe na célula diminuindo a fonte (traduções longas).
 */
function drawLabels(tex: DynamicTexture, names: string[], atlasH = ATLAS_H) {
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  const H = Math.floor(atlasH / Math.max(1, names.length))
  ctx.clearRect(0, 0, ATLAS_W, atlasH)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  names.forEach((name, i) => {
    const y = i * H
    ctx.fillStyle = "#24272B"
    ctx.fillRect(0, y, ATLAS_W, H)
    ctx.strokeStyle = "#C69A37"
    ctx.lineWidth = 5
    ctx.strokeRect(8, y + 8, ATLAS_W - 16, H - 16)
    ctx.strokeStyle = "#7E5E22"
    ctx.lineWidth = 2
    ctx.strokeRect(17, y + 17, ATLAS_W - 34, H - 34)
    ctx.fillStyle = "#C69A37"
    for (const x of [30, ATLAS_W - 30]) {
      for (const yy of [y + 30, y + H - 30]) {
        ctx.beginPath()
        ctx.arc(x, yy, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    let size = Math.round(H * 0.56)
    const font = (s: number) => `800 ${s}px Georgia, "Times New Roman", serif`
    ctx.font = font(size)
    const text = name.toUpperCase()
    while (ctx.measureText(text).width > ATLAS_W - 110 && size > 26) {
      size -= 3
      ctx.font = font(size)
    }
    ctx.fillStyle = "#F3E6C8"
    ctx.fillText(text, ATLAS_W / 2, y + H / 2 + 2)
  })
  tex.update(true)
}

/** Largura do letreiro na fachada (m). */
export function boardWidth(p: CenterPlace) {
  return Math.min(p.model.width * 0.62, 7.4)
}
/** Altura do centro do letreiro (m): a faixa entre a porta e o emblema, reservada nos modelos. */
export const BOARD_Y = 3.5
const BOARD_H = 0.9

/** Bloco de reserva de um local: pegada, cornija, porta e janelas acesas. */
function fallbackBlock(g: SteamGeo, glow: SteamGeo, p: CenterPlace) {
  const f = frameOf(p.origin.x, p.origin.z, p.rotationY)
  const w = p.model.width - 0.6
  const d = p.model.depth - 0.6
  const h = p.size.h
  g.box(w, h, d, place(0, h / 2, d / 2 + 0.3, 0, f), ZONE[p.zone])
  g.box(w + 0.4, 0.3, d + 0.4, place(0, h + 0.15, d / 2 + 0.3, 0, f), SP.stoneLight)
  g.box(p.door.width, 2.5, 0.14, place(p.model.doorX, 1.25, 0.25, 0, f), SP.wood)
  for (const sx of [-0.32, 0.32]) {
    const wx = p.model.doorX + sx * w
    if (Math.abs(wx) + 1 > w / 2) continue
    glow.with("flat", () => glow.box(1.4, 1.3, 0.12, place(wx, 1.8, 0.26, 0, f), SP.windowGlow))
  }
}

/** Engrenagem do fx.json de um prédio: eixo (0 x, 1 y, 2 z) e posição no quadro do modelo → mundo. */
function gearOf([x, y, z, r, thick, speed, axis]: number[], placement: Matrix): GearSpec {
  const turn = axis === 0 ? Matrix.RotationZ(Math.PI / 2) : axis === 2 ? Matrix.RotationX(Math.PI / 2) : Matrix.Identity()
  return { m: turn.multiply(Matrix.Translation(x, y, z)).multiply(placement), r, thick, speed }
}

function ventOf([x, y, z]: number[], placement: Matrix): V3 {
  const a = Matrix.Translation(x, y, z).multiply(placement).asArray()
  return [a[12], a[13], a[14]]
}

export function buildCenterWorld(scene: Scene, c: CenterLayout, labels: CenterLabels, tier: QualityTier = "mid"): BuiltWorld {
  const mats = createSteamMaterials(scene, tier, { wall: true })

  const all = centerSignNames(c, labels)
  const nMain = c.places.length + 1
  const names = all.slice(0, nMain)
  const atlas = new DynamicTexture("mm-center-labels", { width: ATLAS_W, height: ATLAS_H }, scene, true)
  drawLabels(atlas, names)
  const H = cellH(names.length)
  const cellUV = (i: number): [number, number, number, number] => [0, 1 - ((i + 1) * H) / ATLAS_H, 1, 1 - (i * H) / ATLAS_H]
  const signMat = new StandardMaterial("mm-center-signs", scene)
  signMat.diffuseTexture = atlas
  signMat.specularColor = new Color3(0, 0, 0)
  signMat.emissiveColor = new Color3(0.42, 0.42, 0.42)
  signMat.backFaceCulling = false
  // 03/12: as placas dos portões dos Domínios num atlas próprio (células de ~146 px na proporção
  // da placa; no atlas dos prédios a célula encolheria e esticaria todos os letreiros)
  const gates = c.domainGates ?? []
  const gateNames = all.slice(nMain)
  const gateAtlas = gates.length ? new DynamicTexture("mm-center-gate-labels", { width: ATLAS_W, height: GATE_ATLAS_H }, scene, true) : null
  if (gateAtlas) drawLabels(gateAtlas, gateNames, GATE_ATLAS_H)
  const GH = Math.floor(GATE_ATLAS_H / Math.max(1, gateNames.length))
  const gateUV = (i: number): [number, number, number, number] => [0, 1 - ((i + 1) * GH) / GATE_ATLAS_H, 1, 1 - (i * GH) / GATE_ATLAS_H]
  const gateMat = gateAtlas ? signMat.clone("mm-center-gate-signs") : null
  if (gateMat && gateAtlas) gateMat.diffuseTexture = gateAtlas
  const gateSigns = new GeoBuilder()

  // Visual premium E3 (o mesmo do bairro, E2): variação do chão + oclusão de contato numa textura só,
  // pela 2ª UV de mundo, nos 4 materiais de chão; desenhada quando a colisão do servidor existe.
  const shade = new GroundShade(scene, c.dims.bound + 10, tier)
  shade.attach([mats.soil, mats.pavers, mats.road, mats.cobble])
  const geo = (uv: SteamGeo["uv"], ground = false) => {
    const g = new SteamGeo()
    g.uv = uv
    if (ground) g.uv2World = shade.area
    return g
  }
  const chunked = (uv: SteamGeo["uv"], ground = false) => {
    const g = new ChunkedGeo(110)
    g.uv = uv
    if (ground) g.uv2World = shade.area
    else g.vertexShade = footShade
    return g
  }
  const ctx: CenterCtx = {
    props: chunked("face"),
    glow: geo("flat"),
    pools: geo("face"),
    pavers: chunked(TILE.pavers, true),
    road: chunked(TILE.road, true),
    soil: geo(TILE.soil, true),
    cobble: geo(TILE.cobble, true),
    signs: new GeoBuilder(),
    boxes: [],
    viewOnly: [],
    gears: [],
    vents: [],
    detail: QUALITY[tier].vegetation, // E4: densidade de mato/flor/pedrinha pelo perfil (0,6 · 0,8 · 1)
    c,
  }
  centerGround(ctx)
  centerStreets(ctx)
  centerPlaza(ctx)
  centerBoundary(ctx)
  centerPortal(ctx, cellUV(c.places.length), BOARD_H)
  gates.forEach((g, i) => centerDomainGate(ctx, gateSigns, g, gateUV(i), BOARD_H))
  centerFronts(ctx, cellUV, BOARD_Y, BOARD_H, boardWidth)
  steamSkyline(ctx, c.dims.bound)

  const meshes: Mesh[] = []
  const layers = [
    [ctx.soil, mats.soil, "soil"],
    [ctx.road, mats.road, "road"],
    [ctx.pavers, mats.pavers, "pavers"],
    [ctx.cobble, mats.cobble, "cobble"],
    [ctx.props, mats.trim, "props"],
    [ctx.glow, mats.glow, "glow"],
    [ctx.pools, mats.pool, "pools"],
  ] as const
  for (const [g, m, name] of layers) {
    if (g instanceof ChunkedGeo) meshes.push(...g.buildChunks(`mm-center-${name}`, scene, m))
    else if (g.vertexCount) meshes.push(g.build(`mm-center-${name}`, scene, m))
  }
  meshes.push(ctx.signs.build("mm-center-signs", scene, signMat))
  if (gateMat && gates.length) meshes.push(gateSigns.build("mm-center-gate-signs", scene, gateMat))
  mats.freeze()
  signMat.freeze()
  gateMat?.freeze()

  // ── Céu, dia e noite, o que mexe ───────────────────────────────────────────
  // céu panorâmico (engine/sky, região "centro"): arte de dia e de noite misturadas pela hora em `sky.set`
  const sky = new Sky(scene, QUALITY[tier].maxZ * 0.9, { region: "centro", tier, serras: { seed: 7 } })
  const fx = new SteamFx(scene, mats, tier)
  // E5 (ambiente-fx): folhas de dia, vaga-lumes à noite — 1 chamada; a hora vem do mundo (abaixo)
  const ambient = createAmbientFx(scene, "centro", tier)
  const staticGears = ctx.gears
  const staticVents = ctx.vents
  const buildingGears: GearSpec[] = []
  const buildingVents: V3[] = []
  const refreshFx = () => fx.setStatic([...staticGears, ...buildingGears], [...staticVents, ...buildingVents])
  refreshFx()

  let night = -1
  let forcedHour: number | null = null
  let fogFrom = QUALITY[tier].fogStart
  const pools = meshes.filter((m) => m.material === mats.pool)
  const applyTime = () => {
    const n = nightFactor(forcedHour ?? brasiliaHour())
    if (Math.abs(n - night) < 0.005) return
    ambient?.setNight(n, night < 0)
    night = n
    applyLights(scene, n, "centro")
    sky.set(n, "centro")
    fx.setNight(n)
    // janelas e letreiros: mais apagados de dia, acesos à noite (como no bairro)
    const k = 0.58 + 0.42 * n
    mats.glow.emissiveColor.set(k, k, k)
    sky.setGrade(applyGrade(scene, n, "centro", fogFrom))
    // poça de luz um pouco mais forte: a noite do centro ficou mais escura e azul (E3)
    mats.pool.emissiveColor.set(1.45 * n, 1.32 * n, 1.12 * n)
    for (const m of pools) m.setEnabled(n > 0.02)
  }
  const clock = setInterval(applyTime, 20000)
  const devHour = (h: number | null) => {
    forcedHour = h
    night = -1
    applyTime()
  }
  if (process.env.NODE_ENV !== "production") (window as unknown as { __mmSetHour?: typeof devHour }).__mmSetHour = devHour
  applyTime()

  // ── Prédios: bloco de reserva até o modelo chegar ──────────────────────────
  const blocks = new Map<string, Mesh[]>()
  for (const p of c.places) {
    const g = geo("face")
    const gl = geo("flat")
    fallbackBlock(g, gl, p)
    const list = [g.build(`mm-center-block-${p.id}`, scene, mats.trim)]
    if (gl.vertexCount) list.push(gl.build(`mm-center-block-${p.id}-glow`, scene, mats.glow))
    blocks.set(p.id, list)
  }
  const models = new CenterModels(scene, { trim: mats.trim, wall: mats.wall, lamp: mats.glow })
  let disposed = false
  const assets = c.assets
  if (c.plaza.statues?.length) loadStatues(models, c.plaza.statues, c.statueAssets, () => !disposed)
  // Objetos parados (ambulância): só aparecem com o modelo — a caixa de colisão
  // é do servidor e vale mesmo sem ele.
  for (const o of c.props ?? []) {
    const file = assets?.props?.[o.id]
    if (!file) continue
    models.load(`prop-${o.id}`, assets!.basePath + file, frameOf(o.x, o.z, o.facing + Math.PI)).catch((err) => {
      if (!disposed && process.env.NODE_ENV !== "production") console.warn("[meu-mundo] modelo do centro falhou", o.id, err)
    })
  }
  // Prédios em código (Banco de Sangue, Açougue): nascem já, sem baixar nada; o bloco de reserva sai.
  const codeMeshes: Mesh[] = []
  for (const p of c.places) {
    const placement = frameOf(p.origin.x, p.origin.z, p.rotationY)
    const built = buildCodePlace(scene, p.id, placement)
    if (!built) continue
    codeMeshes.push(built.mesh)
    for (const m of blocks.get(p.id) ?? []) m.dispose()
    blocks.delete(p.id)
    buildingVents.push(...built.vents.map((v) => ventOf(v, placement)))
  }
  if (codeMeshes.length) refreshFx()
  const pending: Promise<unknown>[] = []
  if (assets) {
    for (const p of c.places) {
      const file = assets.places[p.id]
      if (!file || isCodePlace(p.id)) continue
      const placement = frameOf(p.origin.x, p.origin.z, p.rotationY)
      const job = models
        .load(p.id, assets.basePath + file, placement)
        .then(() => {
          if (disposed) return
          for (const m of blocks.get(p.id) ?? []) m.dispose()
          blocks.delete(p.id)
          // Engrenagens e vapor do prédio só junto com o modelo (sem ele ficariam soltos no ar).
          const pf = assets.fx?.[p.id]
          if (pf) {
            buildingGears.push(...pf.gears.map((g) => gearOf(g, placement)))
            buildingVents.push(...pf.vents.map((v) => ventOf(v, placement)))
            refreshFx()
          }
        })
        .catch((err) => {
          // O bloco fica (a colisão e a entrada não dependem do modelo).
          if (!disposed && process.env.NODE_ENV !== "production") console.warn("[meu-mundo] modelo do centro falhou", p.id, err)
        })
      pending.push(job)
    }
  }
  // Tudo chegou (ou falhou): junta as malhas dos prédios por material (mm3d-53b).
  if (pending.length) {
    void Promise.allSettled(pending).then(() => {
      if (!disposed) models.consolidate()
    })
  }

  // Colisão: a lista do SERVIDOR (a mesma que a sala usa). Câmera: + copas.
  const boxes: Box2[] = c.obstacles.map((b) => ({ ...b }))
  const viewBoxes = [...boxes, ...ctx.viewOnly]
  shade.redraw(boxes)

  const interactables: Interactable[] = c.places.map((p) => ({
    kind: "place" as const,
    id: `place-${p.id}`,
    x: p.interact.x,
    z: p.interact.z,
    radius: p.interact.radius,
    place: p,
  }))
  interactables.push({ kind: "portal", id: c.portal.id, x: c.portal.x + 1.5, z: c.portal.z, radius: c.portal.radius })
  // 03/12: os portões dos Domínios no muro (debaixo de cada arco)
  for (const g of c.domainGates ?? []) interactables.push({ kind: "domains", id: g.id, x: g.x, z: g.z, radius: g.radius, domain: g.domain, order: g.order })

  // Redemoinho dentro dos portais (acende quando alguém chega perto): Bairros (vão entre as torres,
  // debaixo da viga) e os portões dos Domínios (dentro do arco, na cor de cada um) — medidas de steampunk/center.ts
  const low = tier === "low"
  const portals: PortalVortex[] = [new PortalVortex(scene, { x: c.dims.portalX - 1, y: 2.95, z: 0, ang: Math.PI / 2, rx: 4.75, ry: 2.8, color: [1, 0.74, 0.34], low })]
  for (const g of c.domainGates ?? []) {
    const tint = GATE_TINT[g.domain] ?? [0.72, 0.62, 1]
    portals.push(new PortalVortex(scene, { x: g.x, y: 2.75, z: g.z, ang: g.facing, rx: g.span - 0.27, ry: g.span - 0.27, color: [tint[0], tint[1], tint[2]], low, reach: 6 }))
  }

  const noCatalog: HouseCatalog = { assetVersion: "centro", basePath: "", levels: [] }
  ;(window as unknown as { __mmCenter?: () => unknown }).__mmCenter = () => ({
    models: models.count,
    modelTriangles: models.triangles,
    blocks: [...blocks.keys()],
    meshes: scene.meshes.length,
    fx: fx.stats,
  })

  return {
    meshes,
    boxes,
    viewBoxes,
    interactables,
    catalog: noCatalog,
    portals,
    relabel: (next) => {
      drawLabels(atlas, next.slice(0, nMain))
      if (gateAtlas) drawLabels(gateAtlas, next.slice(nMain), GATE_ATLAS_H)
    },
    applyLevel: () => false,
    retryVisual: () => {},
    visual: () => null,
    loadedLevels: () => [],
    setQuality(q) {
      fx.setTier(q.tier)
      sky.setRadius(q.maxZ * 0.9)
      sky.setQuality(q.tier)
      // a neblina do perfil novo, já com o tratamento da hora
      fogFrom = q.fogStart
      ambient?.setTier(q.tier)
      night = -1
      applyTime()
    },
    dispose: () => {
      disposed = true
      for (const p of portals) p.dispose()
      clearInterval(clock)
      const w = window as unknown as { __mmCenter?: unknown; __mmSetHour?: typeof devHour }
      delete w.__mmCenter
      if (w.__mmSetHour === devHour) delete w.__mmSetHour
      fx.dispose()
      models.dispose()
      for (const m of codeMeshes) m.dispose(false, true)
      for (const list of blocks.values()) for (const m of list) m.dispose()
      blocks.clear()
      for (const m of meshes) m.dispose()
      sky.dispose()
      shade.dispose()
      ambient?.dispose()
      mats.dispose()
      signMat.dispose()
      gateMat?.dispose()
      gateAtlas?.dispose()
      atlas.dispose()
    },
  }
}
