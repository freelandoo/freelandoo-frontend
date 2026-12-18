// RPG B6: a cena do personagem do modal do prefeito (ref. 03). Importado só por
// `dynamic import` quando o modal abre. Um Engine pequeno, criado ao abrir e
// descartado ao fechar; enquanto ele vive, a cidade fica pausada (city.setPaused),
// então nunca há dois contextos WebGL desenhando ao mesmo tempo.
//
// Sem peças do catálogo (a A8 ainda não publicou), o personagem é um MANEQUIM
// PROVISÓRIO feito em código (cápsulas e esferas, cores da roupa da ref. 03).
// Com `avatar` (A9: esqueleto + 1 GLB por slot do catálogo), carrega o
// esqueleto com o idle e faz cada peça seguir os ossos dele pelo nome.

import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder"
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer"
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"

export type CharacterStats = { fps: number; drawCalls: number; meshes: number; mode: "manequim" | "glb" }

/** Visual do manequim provisório por slot (B7). Cores em hex; null = peça tirada. */
export type CharacterLook = {
  skin: string
  hair: string
  hairStyle: "curto" | "raspado" | "ondulado" | "longo" | "topete" | string
  beard: "nenhuma" | "bigode" | "curta" | "cheia" | string
  face: "padrao" | "oval" | "quadrado" | string
  shirt: string
  shirtStyle: "social" | "polo" | "camiseta" | string
  blazer: string | null
  pants: string
  shoes: string
  watch: string | null
  accessory: { kind: "broche" | "oculos" | "oculos_sol" | string; color: string } | null
}

/** O que o manequim veste ao abrir (ref. 03). */
export const DEFAULT_LOOK: CharacterLook = {
  skin: "#c99a7a",
  hair: "#3a2a20",
  hairStyle: "curto",
  beard: "nenhuma",
  face: "padrao",
  shirt: "#e9e5dc",
  shirtStyle: "social",
  blazer: "#2b3754",
  pants: "#bfa982",
  shoes: "#efefea",
  watch: null,
  accessory: { kind: "broche", color: "#d9aa48" },
}

export type CharacterHandle = {
  /** Troca imediata do visual (manequim). No modo GLB não faz nada. */
  setLook: (look: CharacterLook) => void
  /** Modo GLB: troca só as peças que mudaram (a antiga fica até a nova chegar) e retinge pele/cabelo. */
  setAvatar: (a: AvatarSpec) => Promise<void>
  /** Giro do personagem (rad), somado ao giro automático. */
  rotate: (dRad: number) => void
  /** Vira o personagem de frente (prova de peça) e segura o giro automático uns segundos. */
  faceFront: () => void
  setAutoRotate: (on: boolean) => void
  /** Idle e giro automático parados (movimento reduzido). */
  setReduced: (on: boolean) => void
  stats: () => CharacterStats
  dispose: () => void
}

const hex = (h: string) => Color3.FromHexString(h)

function mat(scene: Scene, name: string, color: string, spec = 0.12, emissive?: string) {
  const m = new StandardMaterial(name, scene)
  m.diffuseColor = hex(color)
  m.specularColor = new Color3(spec, spec, spec)
  m.specularPower = 24
  if (emissive) m.emissiveColor = hex(emissive)
  return m
}

/** Disco de luz/sombra: gradiente radial num canvas (alpha). */
function radialDisc(scene: Scene, name: string, diameter: number, stops: [number, string][], y: number) {
  const tex = new DynamicTexture(`${name}-tex`, { width: 256, height: 256 }, scene, false)
  tex.hasAlpha = true
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [o, c] of stops) g.addColorStop(o, c)
  ctx.clearRect(0, 0, 256, 256)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  tex.update()
  const disc = MeshBuilder.CreateDisc(name, { radius: diameter / 2, tessellation: 48 }, scene)
  disc.rotation.x = Math.PI / 2
  disc.position.y = y
  const m = new StandardMaterial(`${name}-m`, scene)
  m.diffuseTexture = tex
  m.emissiveTexture = tex
  m.useAlphaFromDiffuseTexture = true
  m.disableLighting = true
  m.backFaceCulling = false
  disc.material = m
  disc.isPickable = false
  return disc
}

/** Tampo da plataforma: navy com anéis e louros dourados gravados. */
function platformTop(scene: Scene) {
  const S = 512
  const tex = new DynamicTexture("char-top-tex", { width: S, height: S }, scene, true)
  const c = tex.getContext() as unknown as CanvasRenderingContext2D
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  g.addColorStop(0, "#1f3a56")
  g.addColorStop(0.7, "#0e2033")
  g.addColorStop(1, "#08131f")
  c.fillStyle = g
  c.fillRect(0, 0, S, S)
  const ring = (r: number, w: number, a: number) => {
    c.beginPath()
    c.arc(S / 2, S / 2, r, 0, Math.PI * 2)
    c.strokeStyle = `rgba(232,190,100,${a})`
    c.lineWidth = w
    c.stroke()
  }
  ring(S * 0.47, 6, 0.95)
  ring(S * 0.43, 2, 0.6)
  ring(S * 0.3, 2, 0.45)
  // louros em volta (dois ramos)
  c.fillStyle = "rgba(232,190,100,0.55)"
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + side * (0.35 + i * 0.13)
      const r = S * 0.365
      c.save()
      c.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r)
      c.rotate(a + side * 0.9)
      c.beginPath()
      c.ellipse(0, 0, 13, 5, 0, 0, Math.PI * 2)
      c.fill()
      c.restore()
    }
  }
  tex.update()
  const m = new StandardMaterial("char-top-m", scene)
  m.diffuseTexture = tex
  m.emissiveTexture = tex
  m.emissiveColor = new Color3(0.35, 0.35, 0.35)
  m.specularColor = new Color3(0.25, 0.22, 0.15)
  return m
}

function buildPlatform(scene: Scene, glow: GlowLayer) {
  const root = new TransformNode("char-platform", scene)
  const base = MeshBuilder.CreateCylinder("char-base", { diameterTop: 1.62, diameterBottom: 1.78, height: 0.16, tessellation: 64 }, scene)
  base.position.y = -0.08
  base.material = mat(scene, "char-base-m", "#0b1826", 0.3)
  base.parent = root
  const top = MeshBuilder.CreateCylinder("char-top", { diameter: 1.6, height: 0.012, tessellation: 64 }, scene)
  top.position.y = 0.002
  top.material = platformTop(scene)
  top.parent = root
  const gold = mat(scene, "char-ring-m", "#8a6420", 0.6, "#f2c25a")
  for (const [d, t, y] of [
    [1.62, 0.022, 0.006],
    [1.78, 0.03, -0.155],
  ] as const) {
    const ring = MeshBuilder.CreateTorus("char-ring", { diameter: d, thickness: t, tessellation: 96 }, scene)
    ring.position.y = y
    ring.material = gold
    ring.parent = root
    glow.addIncludedOnlyMesh(ring)
  }
  // poça de luz dourada no chão e sombra suave sob os pés
  radialDisc(scene, "char-pool", 3.4, [[0, "rgba(255,200,110,0.30)"], [0.45, "rgba(255,190,90,0.10)"], [1, "rgba(255,190,90,0)"]], -0.15).parent = root
  radialDisc(scene, "char-blob", 0.9, [[0, "rgba(0,0,0,0.55)"], [0.6, "rgba(0,0,0,0.2)"], [1, "rgba(0,0,0,0)"]], 0.012).parent = root
  return root
}

// ── manequim provisório ──────────────────────────────────────────────────────

type Rig = { hips: TransformNode; spine: TransformNode; neck: TransformNode; armL: TransformNode; armR: TransformNode; foreL: TransformNode; foreR: TransformNode }

function buildMannequin(scene: Scene, parent: TransformNode): { rig: Rig; apply: (l: CharacterLook) => void } {
  const M = {
    skin: mat(scene, "mq-skin", "#c99a7a", 0.18),
    hair: mat(scene, "mq-hair", "#3a2a20", 0.25),
    blazer: mat(scene, "mq-blazer", "#2b3754", 0.16),
    lapel: mat(scene, "mq-lapel", "#1c2539", 0.2),
    shirt: mat(scene, "mq-shirt", "#e9e5dc", 0.08),
    pants: mat(scene, "mq-pants", "#bfa982", 0.06),
    shoes: mat(scene, "mq-shoes", "#efefea", 0.3),
    belt: mat(scene, "mq-belt", "#5a3a22", 0.3),
    pin: mat(scene, "mq-pin", "#8a6420", 0.6, "#d9aa48"),
  }
  const node = (name: string, p: TransformNode, x: number, y: number, z: number) => {
    const n = new TransformNode(name, scene)
    n.parent = p
    n.position.set(x, y, z)
    return n
  }
  const put = (m: Mesh, p: TransformNode, material: StandardMaterial, x = 0, y = 0, z = 0) => {
    m.parent = p
    m.position.set(x, y, z)
    m.material = material
    m.isPickable = false
    return m
  }
  const cap = (name: string, h: number, r: number, rTop?: number) => MeshBuilder.CreateCapsule(name, { height: h, radius: r, radiusTop: rTop, tessellation: 18, subdivisions: 2 }, scene)

  const hips = node("mq-hips", parent, 0, 0.98, 0)
  // pernas
  for (const side of [-1, 1]) {
    const hip = node(`mq-hip${side}`, hips, side * 0.095, -0.02, 0)
    hip.rotation.z = side * 0.025
    put(cap(`mq-thigh${side}`, 0.52, 0.078, 0.09), hip, M.pants, 0, -0.24, 0)
    const knee = node(`mq-knee${side}`, hip, 0, -0.47, 0)
    put(cap(`mq-shin${side}`, 0.48, 0.058, 0.07), knee, M.pants, 0, -0.22, 0)
    const shoe = MeshBuilder.CreateCapsule(`mq-shoe${side}`, { height: 0.28, radius: 0.052, tessellation: 14 }, scene)
    shoe.rotation.x = Math.PI / 2
    shoe.scaling.set(1.15, 1, 0.85)
    put(shoe, knee, M.shoes, side * 0.008, -0.47, -0.05)
  }
  // quadril e cinto
  const pelvis = MeshBuilder.CreateSphere("mq-pelvis", { diameter: 1, segments: 16 }, scene)
  pelvis.scaling.set(0.36, 0.2, 0.22)
  put(pelvis, hips, M.pants, 0, 0.02, 0)
  const belt = MeshBuilder.CreateCylinder("mq-belt", { diameter: 1, height: 0.04, tessellation: 32 }, scene)
  belt.scaling.set(0.34, 1, 0.215)
  put(belt, hips, M.belt, 0, 0.09, 0)

  // tronco (blazer aberto sobre a camisa)
  const spine = node("mq-spine", hips, 0, 0.1, 0)
  const torso = MeshBuilder.CreateCylinder("mq-torso", { diameterTop: 1, diameterBottom: 0.8, height: 0.4, tessellation: 32 }, scene)
  torso.scaling.set(0.4, 1, 0.235)
  put(torso, spine, M.blazer, 0, 0.19, 0)
  const chest = MeshBuilder.CreateSphere("mq-chest", { diameter: 1, segments: 18 }, scene)
  chest.scaling.set(0.41, 0.17, 0.25)
  put(chest, spine, M.blazer, 0, 0.36, 0)
  // camisa à mostra entre as lapelas (V aberto do blazer)
  const shirt = MeshBuilder.CreateCylinder("mq-shirt", { diameterTop: 0.13, diameterBottom: 0.012, height: 0.27, tessellation: 3 }, scene)
  shirt.rotation.y = Math.PI / 6
  shirt.scaling.set(1, 1, 0.3)
  put(shirt, spine, M.shirt, 0, 0.3, -0.118)
  for (const side of [-1, 1]) {
    const lapel = MeshBuilder.CreateBox(`mq-lapel${side}`, { width: 0.035, height: 0.26, depth: 0.012 }, scene)
    lapel.rotation.z = side * 0.24
    put(lapel, spine, M.lapel, side * 0.045, 0.3, -0.122)
  }
  const pin = MeshBuilder.CreateSphere("mq-pin", { diameter: 0.024, segments: 8 }, scene)
  put(pin, spine, M.pin, 0.11, 0.34, -0.124)
  const lapels = spine.getChildMeshes(true).filter((m) => m.name.startsWith("mq-lapel"))

  const neck = node("mq-neck", spine, 0, 0.43, 0)
  put(cap("mq-neckm", 0.14, 0.05), neck, M.skin, 0, 0.04, 0)
  const collar = MeshBuilder.CreateTorus("mq-collar", { diameter: 0.12, thickness: 0.03, tessellation: 20 }, scene)
  collar.scaling.set(1, 1, 0.9)
  put(collar, neck, M.shirt, 0, 0.0, -0.005)
  const head = node("mq-head", neck, 0, 0.16, 0)
  const skull = MeshBuilder.CreateSphere("mq-skull", { diameter: 1, segments: 20 }, scene)
  skull.scaling.set(0.19, 0.24, 0.215)
  put(skull, head, M.skin)
  const jaw = MeshBuilder.CreateSphere("mq-jaw", { diameter: 1, segments: 14 }, scene)
  jaw.scaling.set(0.15, 0.1, 0.16)
  put(jaw, head, M.skin, 0, -0.07, -0.02)
  const nose = MeshBuilder.CreateSphere("mq-nose", { diameter: 0.035, segments: 8 }, scene)
  nose.scaling.set(1, 1.2, 1)
  put(nose, head, M.skin, 0, -0.005, -0.108)
  const hair = MeshBuilder.CreateSphere("mq-hairm", { diameter: 1, segments: 20 }, scene)
  hair.scaling.set(0.198, 0.205, 0.222)
  put(hair, head, M.hair, 0, 0.04, 0.014)
  // cortes (B7): topete na frente, cabelo longo atrás até a nuca
  const quiff = MeshBuilder.CreateSphere("mq-quiff", { diameter: 1, segments: 14 }, scene)
  quiff.scaling.set(0.15, 0.08, 0.12)
  put(quiff, head, M.hair, 0, 0.125, -0.05)
  const long = MeshBuilder.CreateCapsule("mq-hairlong", { height: 0.26, radius: 0.1, tessellation: 16 }, scene)
  long.scaling.set(1, 1, 0.55)
  put(long, head, M.hair, 0, -0.04, 0.07)
  // barba e bigode (cor do cabelo; barba curta mistura com a pele)
  const beardM = mat(scene, "mq-beard", "#3a2a20", 0.1)
  const beard = MeshBuilder.CreateSphere("mq-beardm", { diameter: 1, segments: 14 }, scene)
  put(beard, head, beardM, 0, -0.075, -0.026)
  const stache = MeshBuilder.CreateCapsule("mq-stache", { height: 0.075, radius: 0.012, tessellation: 8 }, scene)
  stache.rotation.z = Math.PI / 2
  put(stache, head, M.hair, 0, -0.04, -0.1)
  // óculos: dois aros + ponte (lente escura nos de sol)
  const frameM = mat(scene, "mq-frame", "#2a2622", 0.5)
  const lensM = mat(scene, "mq-lens", "#101418", 0.9)
  lensM.alpha = 0.85
  const glasses = new TransformNode("mq-glasses", scene)
  glasses.parent = head
  glasses.position.set(0, 0.012, -0.104)
  const lenses: Mesh[] = []
  for (const side of [-1, 1]) {
    const rim = MeshBuilder.CreateTorus(`mq-rim${side}`, { diameter: 0.05, thickness: 0.006, tessellation: 20 }, scene)
    rim.rotation.x = Math.PI / 2
    put(rim, glasses, frameM, side * 0.036, 0, 0)
    const lens = MeshBuilder.CreateDisc(`mq-lensm${side}`, { radius: 0.024, tessellation: 18 }, scene)
    lens.rotation.y = Math.PI
    put(lens, glasses, lensM, side * 0.036, 0, 0.001)
    lenses.push(lens)
    const arm = MeshBuilder.CreateBox(`mq-temple${side}`, { width: 0.004, height: 0.004, depth: 0.1 }, scene)
    put(arm, glasses, frameM, side * 0.088, 0, 0.05)
  }
  put(MeshBuilder.CreateBox("mq-bridge", { width: 0.024, height: 0.004, depth: 0.004 }, scene), glasses, frameM)
  for (const side of [-1, 1]) {
    const ear = MeshBuilder.CreateSphere(`mq-ear${side}`, { diameter: 1, segments: 8 }, scene)
    ear.scaling.set(0.02, 0.055, 0.035)
    put(ear, head, M.skin, side * 0.097, -0.005, 0.005)
  }

  // braços (relógio no pulso esquerdo)
  const watchM = mat(scene, "mq-watch", "#c9ccd2", 0.8)
  let watch: Mesh | null = null
  const arms: TransformNode[] = []
  const fores: TransformNode[] = []
  for (const side of [-1, 1]) {
    const sh = node(`mq-shoulder${side}`, spine, side * 0.205, 0.37, 0)
    sh.rotation.z = side * 0.09
    const pad = MeshBuilder.CreateSphere(`mq-pad${side}`, { diameter: 1, segments: 12 }, scene)
    pad.scaling.set(0.13, 0.11, 0.13)
    put(pad, sh, M.blazer)
    put(cap(`mq-upper${side}`, 0.32, 0.052, 0.06), sh, M.blazer, 0, -0.14, 0)
    const el = node(`mq-elbow${side}`, sh, 0, -0.29, 0)
    el.rotation.x = -0.18
    put(cap(`mq-fore${side}`, 0.3, 0.045, 0.052), el, M.blazer, 0, -0.13, 0)
    const cuff = MeshBuilder.CreateCylinder(`mq-cuff${side}`, { diameter: 0.085, height: 0.02, tessellation: 14 }, scene)
    put(cuff, el, M.shirt, 0, -0.27, 0)
    const hand = MeshBuilder.CreateSphere(`mq-hand${side}`, { diameter: 1, segments: 10 }, scene)
    hand.scaling.set(0.06, 0.1, 0.08)
    put(hand, el, M.skin, 0, -0.33, 0)
    if (side === -1) {
      watch = MeshBuilder.CreateCylinder("mq-watch", { diameter: 0.09, height: 0.026, tessellation: 18 }, scene)
      put(watch, el, watchM, 0, -0.255, 0)
      const face = MeshBuilder.CreateCylinder("mq-watchface", { diameter: 0.034, height: 0.012, tessellation: 16 }, scene)
      face.rotation.z = Math.PI / 2
      put(face, watch, watchM, -0.045, 0, 0)
    }
    arms.push(sh)
    fores.push(el)
  }
  const rig = { hips, spine, neck, armL: arms[0], armR: arms[1], foreL: fores[0], foreR: fores[1] }

  const apply = (l: CharacterLook) => {
    M.skin.diffuseColor = hex(l.skin)
    M.hair.diffuseColor = hex(l.hair)
    // corte de cabelo
    const hs = l.hairStyle
    hair.scaling.set(hs === "raspado" ? 0.192 : hs === "ondulado" ? 0.21 : 0.198, hs === "raspado" ? 0.19 : hs === "ondulado" ? 0.222 : 0.205, hs === "raspado" ? 0.214 : hs === "ondulado" ? 0.236 : 0.222)
    hair.position.y = hs === "raspado" ? 0.03 : hs === "ondulado" ? 0.05 : 0.04
    quiff.setEnabled(hs === "topete")
    long.setEnabled(hs === "longo")
    // rosto e barba
    jaw.scaling.set(l.face === "oval" ? 0.135 : l.face === "quadrado" ? 0.168 : 0.15, l.face === "oval" ? 0.108 : 0.1, l.face === "quadrado" ? 0.17 : 0.16)
    beard.setEnabled(l.beard === "curta" || l.beard === "cheia")
    const full = l.beard === "cheia"
    beard.scaling.set(jaw.scaling.x * (full ? 1.12 : 1.05), full ? 0.115 : 0.095, jaw.scaling.z * (full ? 1.08 : 1.03))
    beardM.diffuseColor = full ? hex(l.hair) : Color3.Lerp(hex(l.hair), hex(l.skin), 0.45)
    stache.setEnabled(l.beard !== "nenhuma")
    // camisa (gola some na camiseta) e blazer (sem blazer, o tronco e as mangas viram camisa)
    M.shirt.diffuseColor = hex(l.shirt)
    collar.setEnabled(l.shirtStyle !== "camiseta")
    const hasBlazer = !!l.blazer
    M.blazer.diffuseColor = hex(l.blazer ?? l.shirt)
    M.blazer.specularColor = hasBlazer ? new Color3(0.16, 0.16, 0.16) : new Color3(0.08, 0.08, 0.08)
    M.lapel.diffuseColor = hex(l.blazer ?? l.shirt).scale(0.72)
    lapels.forEach((m) => m.setEnabled(hasBlazer))
    shirt.setEnabled(hasBlazer)
    M.pants.diffuseColor = hex(l.pants)
    M.shoes.diffuseColor = hex(l.shoes)
    M.shoes.specularColor = l.shoes === "#efefea" ? new Color3(0.3, 0.3, 0.3) : new Color3(0.5, 0.5, 0.5)
    // relógio
    watch?.setEnabled(!!l.watch)
    if (l.watch) watchM.diffuseColor = hex(l.watch)
    watchM.emissiveColor = l.watch === "#d9aa48" ? new Color3(0.25, 0.17, 0.04) : Color3.Black()
    // acessório: broche no peito (ou na camisa) ou óculos
    const acc = l.accessory
    pin.setEnabled(acc?.kind === "broche")
    if (acc?.kind === "broche") {
      M.pin.diffuseColor = hex(acc.color)
      M.pin.emissiveColor = hex(acc.color).scale(0.55)
    }
    glasses.setEnabled(acc?.kind === "oculos" || acc?.kind === "oculos_sol")
    if (acc && acc.kind.startsWith("oculos")) frameM.diffuseColor = hex(acc.color)
    lenses.forEach((m) => m.setEnabled(acc?.kind === "oculos_sol"))
  }
  apply(DEFAULT_LOOK)
  return { rig, apply }
}

/** Respiração, peso trocando de perna, cabeça olhando em volta. */
function idle(r: Rig, t: number) {
  const b = Math.sin(t * 1.7)
  r.spine.scaling.y = 1 + b * 0.006
  r.spine.rotation.x = -0.015 + b * 0.008
  r.hips.position.x = Math.sin(t * 0.45) * 0.012
  r.hips.rotation.z = Math.sin(t * 0.45) * 0.012
  r.spine.rotation.z = -Math.sin(t * 0.45) * 0.016
  r.neck.rotation.y = Math.sin(t * 0.31) * 0.22 + Math.sin(t * 0.83) * 0.04
  r.neck.rotation.x = Math.sin(t * 0.27) * 0.04
  r.armL.rotation.x = Math.sin(t * 1.7 + 0.4) * 0.02
  r.armR.rotation.x = Math.sin(t * 1.7 + 0.9) * 0.02
}

// ── personagem modular (A9: esqueleto + 1 GLB por slot) ─────────────────────

/** Personagem GLB: esqueleto com o idle + uma peça por slot; pele e cabelo tingidos; acessório em código. */
export type AvatarSpec = {
  skeleton: string
  /** URL do GLB por slot (cabeca, tronco, calca, tenis). */
  parts: Record<string, string>
  skin: string
  hair: string
  /** Acessório desenhado em código, preso ao osso (relogio, oculos, oculos_sol). */
  accessory: { kind: string; color: string } | null
}

type Cont = Awaited<ReturnType<typeof import("@babylonjs/core/Loading/sceneLoader").LoadAssetContainerAsync>>
type Piece = { url: string; cont: Cont; pairs: [TransformNode, TransformNode][] }

const lin = (h: string) => Color3.FromHexString(h).toLinearSpace()

async function loaderOf() {
  const [{ LoadAssetContainerAsync }, { registerBuiltInLoaders }, { configureCodecs }] = await Promise.all([
    import("@babylonjs/core/Loading/sceneLoader"),
    import("@babylonjs/loaders/dynamic"),
    import("@/features/meu-mundo/engine/codecs"),
  ])
  configureCodecs()
  registerBuiltInLoaders()
  return LoadAssetContainerAsync
}

/** Carrega o esqueleto; devolve null se falhar (a cena cai no manequim). */
async function createModular(scene: Scene, parent: TransformNode, spec: AvatarSpec) {
  const load = await loaderOf()
  const skel = await load(spec.skeleton, scene).catch(() => null)
  if (!skel) return null
  const holder = new TransformNode("char-glb", scene)
  holder.parent = parent
  holder.rotation.y = Math.PI
  skel.addAllToScene()
  for (const n of skel.rootNodes) n.parent = holder
  const bones = new Map<string, TransformNode>()
  for (const n of skel.transformNodes) bones.set(n.name, n)
  const idleGroup = skel.animationGroups.find((g) => /idle/i.test(g.name)) ?? skel.animationGroups[0]
  skel.animationGroups.forEach((g) => g !== idleGroup && g.stop())
  idleGroup?.start(true)

  const pieces = new Map<string, Piece>()
  let want: AvatarSpec = spec
  let centered = false
  let accNodes: TransformNode[] = []
  let accKey = ""

  // cada peça segue os ossos do esqueleto pelo nome
  scene.onBeforeRenderObservable.add(() => {
    for (const p of pieces.values())
      for (const [src, dst] of p.pairs) {
        dst.position.copyFrom(src.position)
        if (src.rotationQuaternion) {
          if (!dst.rotationQuaternion) dst.rotationQuaternion = src.rotationQuaternion.clone()
          else dst.rotationQuaternion.copyFrom(src.rotationQuaternion)
        } else dst.rotation.copyFrom(src.rotation)
        dst.scaling.copyFrom(src.scaling)
      }
  })

  const tint = (c: Cont) => {
    for (const m of c.materials) {
      const pm = m as unknown as { albedoColor?: Color3 }
      if (!pm.albedoColor) continue
      if (m.name.startsWith("sim3d_pele")) pm.albedoColor = lin(want.skin)
      else if (m.name.startsWith("sim3d_cabelo")) pm.albedoColor = lin(want.hair)
    }
  }

  // pés no tampo e no centro da plataforma (uma vez, na pose de ligação das peças)
  const center = () => {
    if (centered || !pieces.size) return
    centered = true
    holder.computeWorldMatrix(true)
    let min = new Vector3(Infinity, Infinity, Infinity)
    let max = new Vector3(-Infinity, -Infinity, -Infinity)
    for (const p of pieces.values())
      for (const m of p.cont.meshes) {
        if (!m.getTotalVertices()) continue
        m.computeWorldMatrix(true)
        const bb = m.getBoundingInfo().boundingBox
        min = Vector3.Minimize(min, bb.minimumWorld)
        max = Vector3.Maximize(max, bb.maximumWorld)
      }
    if (!Number.isFinite(min.y)) return
    const inv = parent.getWorldMatrix().clone().invert()
    const lo = Vector3.TransformCoordinates(min, inv)
    const hi = Vector3.TransformCoordinates(max, inv)
    holder.position.y -= Math.min(lo.y, hi.y)
    holder.position.x -= (lo.x + hi.x) / 2
    holder.position.z -= (lo.z + hi.z) / 2
  }

  const loadPiece = async (slot: string, url: string) => {
    const c = await load(url, scene).catch(() => null)
    if (!c) return
    if (want.parts[slot] !== url) return c.dispose() // a pessoa já trocou de novo
    c.addAllToScene()
    for (const n of c.rootNodes) n.parent = holder
    c.animationGroups.forEach((g) => g.stop())
    c.meshes.forEach((m: AbstractMesh) => {
      m.isPickable = false
      // malha com pele: a caixa da pose de ligação não acompanha o idle
      m.alwaysSelectAsActiveMesh = true
    })
    const pairs: [TransformNode, TransformNode][] = []
    for (const n of c.transformNodes) {
      const src = bones.get(n.name)
      if (src) pairs.push([src, n])
    }
    tint(c)
    pieces.get(slot)?.cont.dispose()
    pieces.set(slot, { url, cont: c, pairs })
  }

  const boneLocal = (name: string) => {
    const n = bones.get(name)
    if (!n) return null
    const chain: TransformNode[] = []
    for (let x: TransformNode | null = n; x; x = x.parent as TransformNode | null) chain.unshift(x)
    chain.forEach((x) => x.computeWorldMatrix(true))
    const inv = holder.getWorldMatrix().clone().invert()
    return { node: n, pos: Vector3.TransformCoordinates(n.getAbsolutePosition(), inv) }
  }

  // acessório em código, montado no espaço do holder (frente = +Z) e preso ao osso
  const buildAccessory = () => {
    const a = want.accessory
    const key = a ? `${a.kind}|${a.color}` : ""
    if (key === accKey) return
    accKey = key
    accNodes.forEach((m) => m.dispose(false, true))
    accNodes = []
    if (!a) return
    const mat = new StandardMaterial("char-acc", scene)
    mat.diffuseColor = hex(a.color)
    mat.specularColor = new Color3(0.6, 0.6, 0.6)
    mat.specularPower = 48
    const hold = (m: Mesh, at: Vector3, node: TransformNode) => {
      m.parent = holder
      m.position.addInPlace(at)
      m.isPickable = false
      m.computeWorldMatrix(true)
      m.setParent(node)
      accNodes.push(m)
    }
    if (a.kind === "relogio") {
      const hand = boneLocal("mixamorig:LeftHand")
      const fore = boneLocal("mixamorig:LeftForeArm")
      if (!hand || !fore) return
      const dir = hand.pos.subtract(fore.pos).normalize()
      const ring = MeshBuilder.CreateTorus("char-acc-relogio", { diameter: 0.072, thickness: 0.016, tessellation: 20 }, scene)
      ring.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir, new Quaternion())
      ring.material = mat
      hold(ring, hand.pos.subtract(dir.scale(0.03)), hand.node)
      return
    }
    const head = boneLocal("mixamorig:Head")
    const ls = boneLocal("mixamorig:LeftShoulder")
    const rs = boneLocal("mixamorig:RightShoulder")
    if (!head || !ls || !rs) return
    // frente tirada dos ombros (não depende de como o arquivo foi exportado)
    const fwd = Vector3.Cross(rs.pos.subtract(ls.pos), Vector3.Up()).normalize()
    const dark = a.kind === "oculos_sol"
    const lensMat = new StandardMaterial("char-acc-lente", scene)
    lensMat.diffuseColor = dark ? new Color3(0.03, 0.03, 0.04) : new Color3(0.75, 0.85, 0.95)
    lensMat.specularColor = new Color3(1, 1, 1)
    lensMat.alpha = dark ? 0.92 : 0.25
    // armação montada num nó próprio: x = lado, z = frente
    const frame = new TransformNode("char-acc-oculos", scene)
    frame.parent = holder
    frame.position.copyFrom(head.pos.add(fwd.scale(ACC.eyeFwd)).add(new Vector3(0, ACC.eyeUp, 0)))
    frame.rotation.y = Math.atan2(fwd.x, fwd.z)
    const part = (m: Mesh, x: number, y: number, z: number) => {
      m.parent = frame
      m.position.set(x, y, z)
      m.isPickable = false
    }
    for (const sx of [-1, 1]) {
      const rim = MeshBuilder.CreateTorus("char-acc-aro", { diameter: 0.042, thickness: 0.005, tessellation: 18 }, scene)
      rim.rotation.x = Math.PI / 2
      rim.material = mat
      part(rim, sx * 0.032, 0, 0)
      const lens = MeshBuilder.CreateDisc("char-acc-lente", { radius: 0.019, tessellation: 18, sideOrientation: 2 }, scene)
      lens.material = lensMat
      part(lens, sx * 0.032, 0, 0.001)
      const arm = MeshBuilder.CreateBox("char-acc-haste", { width: 0.004, height: 0.004, depth: 0.1 }, scene)
      arm.material = mat
      part(arm, sx * 0.071, 0.004, -0.05)
    }
    const bridge = MeshBuilder.CreateBox("char-acc-ponte", { width: 0.022, height: 0.004, depth: 0.004 }, scene)
    bridge.material = mat
    part(bridge, 0, 0.006, 0)
    frame.computeWorldMatrix(true)
    frame.setParent(head.node)
    accNodes.push(frame)
  }

  const update = async (s: AvatarSpec) => {
    want = s
    for (const p of pieces.values()) tint(p.cont)
    for (const [slot, p] of [...pieces]) if (!s.parts[slot]) (p.cont.dispose(), pieces.delete(slot))
    await Promise.all(Object.entries(s.parts).filter(([slot, url]) => pieces.get(slot)?.url !== url).map(([slot, url]) => loadPiece(slot, url)))
    if (want !== s) return
    center()
    buildAccessory()
  }

  // de frente para a câmera (−Z): a frente vem dos ombros, não do eixo do arquivo
  const lsh = boneLocal("mixamorig:LeftShoulder")
  const rsh = boneLocal("mixamorig:RightShoulder")
  if (lsh && rsh) {
    const f = Vector3.Cross(rsh.pos.subtract(lsh.pos), Vector3.Up())
    if (f.lengthSquared() > 1e-8) holder.rotation.y = Math.PI - Math.atan2(f.x, f.z)
  }

  await update(spec)
  if (!pieces.size) {
    skel.dispose()
    holder.dispose()
    return null
  }
  return { update, count: () => pieces.size }
}

/** Onde ficam os olhos em relação ao osso Head (m, espaço do personagem). */
const ACC = { eyeUp: 0.075, eyeFwd: 0.095 }

// ── cena ─────────────────────────────────────────────────────────────────────

export async function createCharacter(canvas: HTMLCanvasElement, opts: { avatar?: AvatarSpec | null; reduced?: boolean; look?: CharacterLook } = {}): Promise<CharacterHandle> {
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, premultipliedAlpha: false, alpha: true, powerPreference: "high-performance" }, false)
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  scene.skipPointerMovePicking = true

  const cam = new ArcRotateCamera("char-cam", -Math.PI / 2, 1.43, 5.3, new Vector3(0, 0.78, 0), scene)
  cam.fov = 0.52
  cam.minZ = 0.1
  cam.maxZ = 30

  const hemi = new HemisphericLight("char-hemi", new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.55
  hemi.diffuse = new Color3(0.86, 0.88, 1)
  hemi.groundColor = new Color3(0.12, 0.14, 0.22)
  const key = new DirectionalLight("char-key", new Vector3(0.55, -0.55, 0.7), scene)
  key.intensity = 1.25
  key.diffuse = new Color3(1, 0.9, 0.76)
  key.specular = new Color3(0.9, 0.8, 0.6)
  const rim = new DirectionalLight("char-rim", new Vector3(-0.6, -0.25, -0.75), scene)
  rim.intensity = 0.9
  rim.diffuse = new Color3(0.6, 0.75, 1)
  rim.specular = new Color3(0.7, 0.8, 1)
  const rim2 = new DirectionalLight("char-rim2", new Vector3(0.7, -0.1, -0.7), scene)
  rim2.intensity = 0.55
  rim2.diffuse = new Color3(1, 0.82, 0.5)

  const glow = new GlowLayer("char-glow", scene, { mainTextureRatio: 0.5, blurKernelSize: 32 })
  glow.intensity = 0.75
  buildPlatform(scene, glow)

  const pivot = new TransformNode("char-pivot", scene)
  pivot.rotation.y = -0.38
  let mode: CharacterStats["mode"] = "manequim"
  let rig: Rig | null = null
  let apply: ((l: CharacterLook) => void) | null = null
  const modular = opts.avatar ? await createModular(scene, pivot, opts.avatar).catch(() => null) : null
  if (modular) {
    mode = "glb"
    // 1,78 m: um pouco mais perto que o manequim, pés ainda no tampo
    cam.radius = 4.7
    cam.target.y = 0.9
  }
  else ({ rig, apply } = buildMannequin(scene, pivot))
  if (opts.look) apply?.(opts.look)

  let auto = true
  let reduced = !!opts.reduced
  let t = 0
  const FRONT = -0.38
  let turnTo: number | null = null
  let holdUntil = 0
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime(), 50) / 1000
    t += dt
    if (turnTo !== null) {
      const d = turnTo - pivot.rotation.y
      pivot.rotation.y += Math.abs(d) < 0.004 || reduced ? d : d * Math.min(1, dt * 7)
      if (pivot.rotation.y === turnTo) turnTo = null
    }
    if (reduced) return
    if (rig) idle(rig, t)
    if (auto && turnTo === null && t > holdUntil) pivot.rotation.y += dt * 0.22
  })

  const instr = new SceneInstrumentation(scene)
  engine.runRenderLoop(() => scene.render())
  const ro = new ResizeObserver(() => engine.resize())
  ro.observe(canvas)
  if (process.env.NODE_ENV !== "production") (window as unknown as { __sim3dChar?: Scene }).__sim3dChar = scene

  return {
    setLook(l) {
      apply?.(l)
    },
    setAvatar(a) {
      return modular ? modular.update(a).catch(() => {}) : Promise.resolve()
    },
    rotate(d) {
      turnTo = null
      pivot.rotation.y += d
    },
    faceFront() {
      // caminho mais curto até a frente
      const cur = pivot.rotation.y
      turnTo = FRONT + Math.round((cur - FRONT) / (Math.PI * 2)) * Math.PI * 2
      holdUntil = t + 5
    },
    setAutoRotate(on) {
      auto = on
    },
    setReduced(on) {
      reduced = on
    },
    stats: () => ({ fps: Math.round(engine.getFps()), drawCalls: instr.drawCallsCounter.current, meshes: scene.getActiveMeshes().length, mode }),
    dispose() {
      ro.disconnect()
      instr.dispose()
      scene.dispose()
      engine.dispose()
      const w = window as unknown as { __sim3dChar?: Scene }
      if (process.env.NODE_ENV !== "production" && w.__sim3dChar === scene) delete w.__sim3dChar
    },
  }
}
