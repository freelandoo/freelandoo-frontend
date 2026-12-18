// SceneRegistry + AssetManifest do Simulador 3D (versionados).
//
// Cenário único para todos os municípios: a geometria NUNCA muda com a cidade,
// só os números do HUD, os alertas e (fatia B7) a variante de nível do prédio.
// Escala: 1 unidade = 1 metro. Y para cima. A avenida principal corre no eixo X.
//
// Arte: PROCEDURAL (prédios, palmeiras, árvores, carros e torres de fundo feitos
// em código; céu pintado em canvas). Nenhum arquivo externo é carregado: `paths`
// fica vazio e `bytes` = 0 até existir arte licenciada; o pendente está em `pendingArt`.

import type { BuildingId } from "../types"

export const SCENE_VERSION = "sim3d-scene-3"
export const MANIFEST_VERSION = "sim3d-assets-3"

export type CameraPreset = {
  /** Ângulo horizontal (rad) do ArcRotateCamera. */
  alpha: number
  /** Ângulo vertical (rad); 0 = de cima. */
  beta: number
  radius: number
  /** Ponto olhado (m). */
  target: [number, number, number]
}

export type SceneEntry = {
  buildingId: BuildingId
  sectorId: string
  /** Centro do lote no chão (m). */
  anchor: [number, number, number]
  /** Rotação do prédio em Y (rad): a fachada olha para −Z local. */
  rotY: number
  /** Volume de seleção/oclusão: caixa (largura X, altura Y, profundidade Z) no espaço local. */
  bounds: { w: number; h: number; d: number }
  /** Onde o alerta fica ancorado (local, m). */
  alertAnchor: [number, number, number]
  cameraPreset: CameraPreset
  /** Variantes por nível 1–5 (fatia B7); hoje todas usam o mesmo construtor. */
  levelVariants: Record<1 | 2 | 3 | 4 | 5, string>
}

const lv = (base: string) => ({ 1: base, 2: base, 3: base, 4: base, 5: base }) as SceneEntry["levelVariants"]

// Fachada voltada para a avenida (alpha −π/2 = câmera no lado −Z olhando para +Z).
const FRONT = -Math.PI / 2

export const SCENE_REGISTRY: SceneEntry[] = [
  {
    buildingId: "prefeitura",
    sectorId: "administracao",
    anchor: [38, 0, 42],
    rotY: 0,
    bounds: { w: 30, h: 46, d: 22 },
    alertAnchor: [0, 50, 0],
    cameraPreset: { alpha: FRONT - 0.35, beta: 1.15, radius: 95, target: [38, 16, 42] },
    levelVariants: lv("prefeitura"),
  },
  {
    buildingId: "praca",
    sectorId: "lazer",
    anchor: [-34, 0, 40],
    rotY: 0,
    bounds: { w: 44, h: 10, d: 40 },
    alertAnchor: [0, 12, 0],
    cameraPreset: { alpha: FRONT + 0.3, beta: 0.95, radius: 80, target: [-34, 2, 40] },
    levelVariants: lv("praca"),
  },
  {
    buildingId: "hospital",
    sectorId: "saude",
    anchor: [44, 0, -52],
    rotY: Math.PI,
    bounds: { w: 64, h: 24, d: 24 },
    alertAnchor: [0, 28, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.12, radius: 105, target: [44, 9, -52] },
    levelVariants: lv("hospital"),
  },
  {
    buildingId: "escola",
    sectorId: "educacao",
    anchor: [-42, 0, -50],
    rotY: Math.PI,
    bounds: { w: 50, h: 14, d: 34 },
    alertAnchor: [0, 18, 0],
    cameraPreset: { alpha: Math.PI / 2 + 0.4, beta: 1.05, radius: 95, target: [-42, 5, -50] },
    levelVariants: lv("escola"),
  },
  {
    buildingId: "legislativo",
    sectorId: "legislativo",
    anchor: [0, 0, 114],
    rotY: 0,
    bounds: { w: 64, h: 16, d: 34 },
    alertAnchor: [0, 20, 0],
    cameraPreset: { alpha: FRONT, beta: 1.0, radius: 110, target: [0, 5, 114] },
    levelVariants: lv("legislativo"),
  },
  {
    buildingId: "bairros",
    sectorId: "habitacao",
    anchor: [-125, 0, -47],
    rotY: Math.PI,
    bounds: { w: 60, h: 48, d: 48 },
    alertAnchor: [0, 50, 0],
    cameraPreset: { alpha: Math.PI / 2 + 0.45, beta: 1.05, radius: 130, target: [-125, 16, -47] },
    levelVariants: lv("bairros"),
  },
  {
    buildingId: "polo_industrial",
    sectorId: "industria",
    anchor: [127, 0, -44],
    rotY: Math.PI,
    bounds: { w: 80, h: 32, d: 62 },
    alertAnchor: [0, 36, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.05, radius: 135, target: [127, 6, -44] },
    levelVariants: lv("polo_industrial"),
  },
  {
    buildingId: "centro_comercial",
    sectorId: "comercio",
    anchor: [127, 0, 44],
    rotY: 0,
    bounds: { w: 80, h: 20, d: 62 },
    alertAnchor: [0, 24, 0],
    cameraPreset: { alpha: FRONT - 0.35, beta: 1.05, radius: 130, target: [127, 6, 44] },
    levelVariants: lv("centro_comercial"),
  },
  {
    buildingId: "imprensa",
    sectorId: "imprensa",
    anchor: [-127, 0, 44],
    rotY: 0,
    bounds: { w: 60, h: 52, d: 54 },
    alertAnchor: [0, 40, 0],
    cameraPreset: { alpha: FRONT - 0.35, beta: 1.05, radius: 120, target: [-127, 10, 44] },
    levelVariants: lv("imprensa"),
  },
  {
    buildingId: "fiscalizacao",
    sectorId: "fiscalizacao",
    anchor: [41, 0, -130],
    rotY: Math.PI,
    bounds: { w: 60, h: 38, d: 54 },
    alertAnchor: [0, 42, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.05, radius: 115, target: [41, 10, -130] },
    levelVariants: lv("fiscalizacao"),
  },
  {
    buildingId: "transporte",
    sectorId: "transporte",
    anchor: [127, 0, -130],
    rotY: Math.PI,
    bounds: { w: 80, h: 8, d: 62 },
    alertAnchor: [0, 12, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.05, radius: 125, target: [127, 3, -130] },
    levelVariants: lv("transporte"),
  },
  {
    buildingId: "seguranca",
    sectorId: "seguranca",
    anchor: [-41, 0, -130],
    rotY: Math.PI,
    bounds: { w: 60, h: 30, d: 54 },
    alertAnchor: [0, 22, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.05, radius: 110, target: [-41, 6, -130] },
    levelVariants: lv("seguranca"),
  },
  {
    buildingId: "saneamento",
    sectorId: "saneamento",
    anchor: [127, 0, 130],
    rotY: 0,
    bounds: { w: 80, h: 24, d: 62 },
    alertAnchor: [0, 26, 0],
    cameraPreset: { alpha: FRONT - 0.35, beta: 1.05, radius: 125, target: [127, 4, 130] },
    levelVariants: lv("saneamento"),
  },
  {
    buildingId: "rural",
    sectorId: "rural",
    anchor: [-127, 0, -130],
    rotY: Math.PI,
    bounds: { w: 82, h: 14, d: 64 },
    alertAnchor: [0, 18, 0],
    cameraPreset: { alpha: Math.PI / 2 - 0.4, beta: 1.05, radius: 130, target: [-127, 3, -130] },
    levelVariants: lv("rural"),
  },
  {
    buildingId: "residencia",
    sectorId: "residencia",
    anchor: [-127, 0, 130],
    rotY: 0,
    bounds: { w: 60, h: 8, d: 54 },
    alertAnchor: [0, 12, 0],
    cameraPreset: { alpha: FRONT - 0.35, beta: 1.05, radius: 100, target: [-127, 3, 130] },
    levelVariants: lv("residencia"),
  },
]

/**
 * Lotes dos projetos de empresa ganhos (B8): fora do miolo, na saída leste da
 * cidade, à beira das vias. Indústria ao sul da avenida, comércio ao norte.
 * Lote de 36 × 56 m; a fachada olha para a via mais próxima.
 */
export const PROJECT_SITES: Record<"polo_industrial" | "centro_comercial", { x: number; z: number; rotY: number }[]> = {
  polo_industrial: [
    { x: 196, z: -44, rotY: Math.PI },
    { x: 238, z: -44, rotY: Math.PI },
    { x: 196, z: -126, rotY: Math.PI },
    { x: 238, z: -126, rotY: Math.PI },
  ],
  centro_comercial: [
    { x: 196, z: 44, rotY: 0 },
    { x: 238, z: 44, rotY: 0 },
    { x: 196, z: 126, rotY: 0 },
    { x: 238, z: 126, rotY: 0 },
  ],
}
export const SITE_HALF = { w: 18, d: 28 }

export const PANORAMA: CameraPreset = { alpha: FRONT - 0.55, beta: 0.95, radius: 330, target: [0, 0, 0] }

/** Limites do mundo para o pan da câmera (m). */
export const WORLD = { half: 170, panHalf: 240 }

export function entryOf(id: BuildingId): SceneEntry | undefined {
  return SCENE_REGISTRY.find((e) => e.buildingId === id)
}

export type AssetManifest = {
  version: string
  scene: string
  assets: { id: string; kind: "procedural" | "glb" | "texture"; paths: string[]; bytes: number; license: string }[]
  pendingArt: string[]
}

export const ASSET_MANIFEST: AssetManifest = {
  version: MANIFEST_VERSION,
  scene: SCENE_VERSION,
  assets: [
    ...SCENE_REGISTRY.map((e) => e.buildingId),
    "palmeira",
    "arvore",
    "carro",
    "torre-fundo-A",
    "torre-fundo-B",
    "ceu-canvas",
  ].map((id) => ({ id, kind: "procedural" as const, paths: [], bytes: 0, license: "código próprio" })),
  pendingArt: [
    "Pedestres (peça orgânica: biblioteca CC0 com manifesto de licença) — fatia B9",
  ],
}
