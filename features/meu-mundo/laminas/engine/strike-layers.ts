// features/meu-mundo/laminas/engine/strike-layers.ts — as camadas de todo golpe que acerta (fatia B, 05/12).
//
// Pedido do Alex: "fumaça, impacto, tudo isso tem que ter nos golpes" (ref. 80.lv, "VFX staples:
// shape, color and motion"). Cada golpe tem três tempos, cada um disparado por um evento da regra:
//  1. antecipação: brilho juntando na arma/punho e fagulhas sendo puxadas (evento `swing`);
//  2. clímax (evento `hit`): o máximo de elementos ao mesmo tempo — núcleo branco quente →
//     anel de choque da cor de quem bate → faíscas saindo no SENTIDO do golpe → baforada de
//     fumaça (manchas que crescem e escurecem) → poeira no chão; o corpo atingido pisca branco
//     por 2 quadros e depois na cor do golpe;
//  3. dissipação curta e apagada: a fumaça sobe e some; a marca no chão perde o BRILHO antes de
//     perder a FORMA (a fenda incandescente apaga primeiro, a escura fica mais um pouco).
// Forma grande e legível primeiro, partícula é acabamento. Tudo nasce no warm() e é reaproveitado
// (4 golpes no ar ao mesmo tempo); `low` = mesma coreografia com menos partícula.
// Só desenho: dano, alcance e tempo são de sim/fight.ts.

import type { Scene } from "@babylonjs/core/scene"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder"
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Constants } from "@babylonjs/core/Engines/constants"
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem"
import "@babylonjs/core/Particles/particleSystemComponent"
import "@babylonjs/core/Rendering/outlineRenderer"
import type { FxBuilder, FxEffect, FxStage } from "../../engine/fx/fx-core"

/** Rampa de cor de quem bate: escuro, corpo, quente, borda, topo (a mesma das assinaturas). */
export type Pal = readonly [string, string, string, string, string]

export interface StrikeHit {
  /** Ponto do contato (no corpo de quem apanha). */
  at: Vector3
  /** Para onde o golpe empurra (rad, 0 = +z). */
  dir: number
  /** 0 = leve … 3 = o mais forte (S, nocaute, Poder). */
  power: number
  pal: Pal
  /** Altura do chão embaixo do contato (sem = 0). */
  floor?: number
  /** Sem fumaça/poeira (golpe que bateu no escudo). */
  clean?: boolean
}

export interface StrikeCharge {
  /** Onde junta o brilho agora (ponta da arma, punho); null = some. */
  at: () => Vector3 | null
  /** Até o contato (s). */
  dur: number
  pal: Pal
  power: number
}

type Args = { k: "hit"; h: StrikeHit } | { k: "charge"; c: StrikeCharge } | { k: "flash"; meshes: AbstractMesh[]; pal: Pal }

const SLOTS = 4
const CHARGES = 2
const CORE = [1.2, 1.6, 2.1, 2.9]
const SPARKS = [7, 10, 15, 24]
const PUFFS = [3, 4, 5, 6]
const DUST = [0, 6, 10, 16]
/** A marca: o brilho some em GLOW_S, a fenda escura fica até MARK_S. */
const GLOW_S = 0.32
const MARK_S = 1.5
/** Clarão do corpo: 2 quadros brancos, depois a cor do golpe apagando. */
const WHITE_S = 0.034
const TINT_S = 0.13

const c3 = (hex: string) => Color3.FromHexString(hex)
const c4 = (c: Color3, a: number) => new Color4(c.r, c.g, c.b, a)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u)

function canvasTex(scene: Scene, name: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true)
  const g = tex.getContext() as CanvasRenderingContext2D
  g.clearRect(0, 0, size, size)
  draw(g, size)
  tex.hasAlpha = true
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE
  tex.update()
  return tex
}

/** Ponto quente: miolo cheio, borda macia. */
const drawGlow = (g: CanvasRenderingContext2D, s: number) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gr.addColorStop(0, "rgba(255,255,255,1)")
  gr.addColorStop(0.22, "rgba(255,255,255,0.95)")
  gr.addColorStop(0.5, "rgba(255,255,255,0.35)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
}

/** Estrela de recorte duro: o "clique" do contato (desenho chapado, não névoa). */
const drawStar = (g: CanvasRenderingContext2D, s: number) => {
  const c = s / 2
  const spikes = 10
  g.fillStyle = "#fff"
  g.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2
    const long = i % 4 === 0 ? 0.49 : 0.36
    const r = i % 2 === 0 ? s * long : s * 0.1
    g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
  }
  g.closePath()
  g.fill()
}

/** Anel de choque: faixa fina com rastro para dentro. */
const drawRing = (g: CanvasRenderingContext2D, s: number) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gr.addColorStop(0, "rgba(255,255,255,0)")
  gr.addColorStop(0.55, "rgba(255,255,255,0.05)")
  gr.addColorStop(0.8, "rgba(255,255,255,0.55)")
  gr.addColorStop(0.9, "rgba(255,255,255,1)")
  gr.addColorStop(0.96, "rgba(255,255,255,0.3)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
}

/** Mancha de fumaça: bolhas macias empilhadas (sem arquivo para baixar). */
const drawPuff = (g: CanvasRenderingContext2D, s: number) => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2
    const d = rnd() * s * 0.2
    const r = s * (0.14 + rnd() * 0.16)
    const x = s / 2 + Math.cos(a) * d
    const y = s / 2 + Math.sin(a) * d
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, "rgba(255,255,255,0.42)")
    gr.addColorStop(0.6, "rgba(255,255,255,0.18)")
    gr.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = gr
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
}

/** Fenda no chão: raios tortos do centro, grossos no meio e finos na ponta. */
const drawCrack = (g: CanvasRenderingContext2D, s: number) => {
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.strokeStyle = "#fff"
  g.lineCap = "round"
  const c = s / 2
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    let px = x
    let py = y
    const n = 6
    for (let i = 0; i < n; i++) {
      a += (rnd() - 0.5) * 0.7
      const nx = px + Math.cos(a) * (len / n)
      const ny = py + Math.sin(a) * (len / n)
      g.lineWidth = Math.max(1, w * (1 - i / n))
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(nx, ny)
      g.stroke()
      if (depth > 0 && rnd() < 0.3) branch(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * 0.45, w * 0.55, depth - 1)
      px = nx
      py = ny
    }
  }
  const arms = 9
  for (let i = 0; i < arms; i++) branch(c, c, (i / arms) * Math.PI * 2 + rnd() * 0.5, s * (0.3 + rnd() * 0.17), s * 0.035, 2)
  // miolo esmagado
  const gr = g.createRadialGradient(c, c, 0, c, c, s * 0.12)
  gr.addColorStop(0, "rgba(255,255,255,0.95)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
}

function fxMat(scene: Scene, name: string, tex: Texture, additive: boolean) {
  const m = new StandardMaterial(name, scene)
  m.diffuseTexture = tex
  m.opacityTexture = tex
  m.useAlphaFromDiffuseTexture = false
  m.diffuseColor = Color3.Black()
  m.emissiveColor = Color3.White()
  m.specularColor = Color3.Black()
  m.disableLighting = true
  m.backFaceCulling = false
  m.disableDepthWrite = true
  m.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE
  return m
}

interface Slot {
  on: boolean
  t: number
  power: number
  life: number
  mark: boolean
  pal: Color3[]
  core: Mesh
  coreMat: StandardMaterial
  star: Mesh
  starMat: StandardMaterial
  ring: Mesh
  ringMat: StandardMaterial
  flat: Mesh
  flatMat: StandardMaterial
  dark: Mesh
  darkMat: StandardMaterial
  glow: Mesh
  glowMat: StandardMaterial
}

interface Charge {
  on: boolean
  t: number
  c: StrikeCharge | null
  pal: Color3[]
  mesh: Mesh
  mat: StandardMaterial
}

interface Flash {
  meshes: AbstractMesh[]
  t: number
  tint: Color3
}

function build(scene: Scene, k: number): FxEffect<Args> {
  const glowTex = canvasTex(scene, "sl-glow", 64, drawGlow)
  const ringTex = canvasTex(scene, "sl-ring", 128, drawRing)
  const starTex = canvasTex(scene, "sl-star", 128, drawStar)
  const puffTex = canvasTex(scene, "sl-puff", 64, drawPuff)
  const crackTex = canvasTex(scene, "sl-crack", 256, drawCrack)
  const chipTex = canvasTex(scene, "sl-chip", 8, (g, s) => {
    g.fillStyle = "#fff"
    g.fillRect(0, 0, s, s)
  })
  const meshes: Mesh[] = []
  const mats: StandardMaterial[] = []
  const add = (m: Mesh, mat: StandardMaterial, group = 1) => {
    m.material = mat
    m.isPickable = false
    m.alwaysSelectAsActiveMesh = true
    m.renderingGroupId = group
    m.setEnabled(false)
    meshes.push(m)
    mats.push(mat)
    return m
  }

  const slots: Slot[] = []
  for (let i = 0; i < SLOTS; i++) {
    // núcleo = halo aditivo largo + estrela chapada por cima (lê em fundo claro e escuro)
    const coreMat = fxMat(scene, `sl-core-mat-${i}`, glowTex, true)
    const core = add(CreatePlane(`sl-core-${i}`, { size: 1 }, scene), coreMat)
    core.billboardMode = Mesh.BILLBOARDMODE_ALL
    const starMat = fxMat(scene, `sl-star-mat-${i}`, starTex, false)
    const star = add(CreatePlane(`sl-star-${i}`, { size: 1 }, scene), starMat)
    star.billboardMode = Mesh.BILLBOARDMODE_ALL
    const ringMat = fxMat(scene, `sl-ring-mat-${i}`, ringTex, false)
    const ring = add(CreatePlane(`sl-ring-${i}`, { size: 1 }, scene), ringMat)
    ring.billboardMode = Mesh.BILLBOARDMODE_ALL
    const flatMat = fxMat(scene, `sl-flat-mat-${i}`, ringTex, true)
    const flat = add(CreateGround(`sl-flat-${i}`, { width: 1, height: 1 }, scene), flatMat, 0)
    // a fenda escura (mistura normal) e o brilho dela (aditivo), o mesmo desenho
    const darkMat = fxMat(scene, `sl-dark-mat-${i}`, crackTex, false)
    darkMat.emissiveColor = new Color3(0.04, 0.03, 0.03)
    darkMat.zOffset = -2
    const dark = add(CreateGround(`sl-dark-${i}`, { width: 1, height: 1 }, scene), darkMat, 0)
    const glowMat = fxMat(scene, `sl-glow-mat-${i}`, crackTex, true)
    glowMat.zOffset = -3
    const glow = add(CreateGround(`sl-glowm-${i}`, { width: 1, height: 1 }, scene), glowMat, 0)
    slots.push({ on: false, t: 0, power: 0, life: 1, mark: false, pal: [], core, coreMat, star, starMat, ring, ringMat, flat, flatMat, dark, darkMat, glow, glowMat })
  }
  const charges: Charge[] = []
  for (let i = 0; i < CHARGES; i++) {
    const mat = fxMat(scene, `sl-charge-mat-${i}`, glowTex, true)
    const mesh = add(CreatePlane(`sl-charge-${i}`, { size: 1 }, scene), mat)
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
    charges.push({ on: false, t: 0, c: null, pal: [], mesh, mat })
  }

  // ── partículas (uma de cada, compartilhadas) ─────────────────────────────
  const n = (base: number) => Math.max(1, Math.round(base * k))
  const sys: ParticleSystem[] = []
  const ps = (name: string, cap: number, tex: Texture, additive: boolean) => {
    const p = new ParticleSystem(name, cap, scene)
    p.particleTexture = tex
    p.blendMode = additive ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD
    p.renderingGroupId = 1
    p.emitRate = 0
    p.manualEmitCount = 0
    p.updateSpeed = 1 / 60
    p.emitter = Vector3.Zero()
    sys.push(p)
    return p
  }
  // faíscas compridas, num cone para onde o golpe empurra
  const sparks = ps("sl-sparks", 64, chipTex, true)
  sparks.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED
  sparks.minSize = 0.035
  sparks.maxSize = 0.07
  sparks.minScaleY = 6
  sparks.maxScaleY = 13
  sparks.minLifeTime = 0.14
  sparks.maxLifeTime = 0.34
  sparks.minEmitPower = 7
  sparks.maxEmitPower = 15
  sparks.gravity = new Vector3(0, -9, 0)
  let coneDir = 0
  let coneUp = 0.35
  sparks.startDirectionFunction = (_w: Matrix, out: Vector3) => {
    const a = coneDir + (Math.random() - 0.5) * 1.5
    const up = coneUp + (Math.random() - 0.3) * 0.9
    out.set(Math.sin(a), up, Math.cos(a))
  }
  sparks.startPositionFunction = (_w: Matrix, out: Vector3) => {
    const e = sparks.emitter as Vector3
    out.set(e.x + (Math.random() - 0.5) * 0.2, e.y + (Math.random() - 0.5) * 0.2, e.z + (Math.random() - 0.5) * 0.2)
  }
  // fumaça: manchas que nascem acesas pelo clarão, escurecem, crescem e sobem
  const smoke = ps("sl-smoke", 40, puffTex, false)
  smoke.minLifeTime = 0.55
  smoke.maxLifeTime = 0.95
  smoke.minEmitPower = 0.5
  smoke.maxEmitPower = 1.5
  smoke.gravity = new Vector3(0, 1.1, 0)
  smoke.minAngularSpeed = -1.2
  smoke.maxAngularSpeed = 1.2
  smoke.minInitialRotation = 0
  smoke.maxInitialRotation = Math.PI * 2
  smoke.minSize = smoke.maxSize = 1
  smoke.addSizeGradient(0, 0.42)
  smoke.addSizeGradient(0.25, 0.95)
  smoke.addSizeGradient(1, 1.55)
  smoke.addDragGradient(0, 0.2)
  smoke.addDragGradient(1, 0.7)
  smoke.createSphereEmitter(0.35, 1)
  // poeira do chão: em roda, rasteira
  const dust = ps("sl-dust", 48, puffTex, false)
  dust.minLifeTime = 0.6
  dust.maxLifeTime = 1.05
  dust.minEmitPower = 2.4
  dust.maxEmitPower = 4.2
  dust.gravity = new Vector3(0, 0.25, 0)
  dust.minSize = dust.maxSize = 1
  dust.addSizeGradient(0, 0.35)
  dust.addSizeGradient(1, 1.25)
  dust.addDragGradient(0, 0.6)
  dust.addDragGradient(1, 0.95)
  dust.addColorGradient(0, new Color4(0.62, 0.56, 0.5, 0), new Color4(0.5, 0.45, 0.4, 0))
  dust.addColorGradient(0.12, new Color4(0.78, 0.72, 0.64, 0.8), new Color4(0.68, 0.62, 0.55, 0.75))
  dust.addColorGradient(1, new Color4(0.4, 0.37, 0.34, 0), new Color4(0.35, 0.32, 0.3, 0))
  dust.minAngularSpeed = -0.8
  dust.maxAngularSpeed = 0.8
  dust.maxInitialRotation = Math.PI * 2
  dust.startDirectionFunction = (_w: Matrix, out: Vector3) => {
    const a = Math.random() * Math.PI * 2
    out.set(Math.sin(a), 0.12 + Math.random() * 0.25, Math.cos(a))
  }
  // fagulhas puxadas para a arma na antecipação
  const motes = ps("sl-motes", 32, glowTex, true)
  motes.minSize = 0.05
  motes.maxSize = 0.11
  motes.minLifeTime = 0.16
  motes.maxLifeTime = 0.26
  motes.minEmitPower = 0
  motes.maxEmitPower = 0
  let moteAt = new Vector3()
  motes.startPositionFunction = (_w: Matrix, out: Vector3) => {
    const a = Math.random() * Math.PI * 2
    const b = (Math.random() - 0.5) * Math.PI
    const r = 0.55 + Math.random() * 0.35
    out.set(moteAt.x + Math.cos(a) * Math.cos(b) * r, moteAt.y + Math.sin(b) * r, moteAt.z + Math.sin(a) * Math.cos(b) * r)
  }
  motes.startDirectionFunction = (_w: Matrix, out: Vector3, p) => {
    // de onde nasceu até o centro em ~0,2 s
    out.set((moteAt.x - p.position.x) * 4.5, (moteAt.y - p.position.y) * 4.5, (moteAt.z - p.position.z) * 4.5)
  }
  motes.minEmitPower = motes.maxEmitPower = 1
  for (const p of sys) p.start()

  const flashes: Flash[] = []
  const setOverlay = (f: Flash, on: boolean, c?: Color3, a = 0) => {
    for (const m of f.meshes) {
      if (m.isDisposed()) continue
      m.renderOverlay = on
      if (on && c) {
        m.overlayColor = c
        m.overlayAlpha = a
      }
    }
  }
  const WHITE = Color3.White()

  const hideSlot = (s: Slot) => {
    s.on = false
    for (const m of [s.core, s.star, s.ring, s.flat, s.dark, s.glow]) m.setEnabled(false)
  }
  const hideCharge = (c: Charge) => {
    c.on = false
    c.c = null
    c.mesh.setEnabled(false)
  }

  const playHit = (h: StrikeHit) => {
    const s = slots.find((x) => !x.on) ?? slots.reduce((a, b) => (a.t > b.t ? a : b))
    const p = Math.max(0, Math.min(3, Math.round(h.power)))
    const floor = h.floor ?? 0
    s.on = true
    s.t = 0
    s.power = p
    s.pal = h.pal.map(c3)
    s.mark = p >= 2 && !h.clean
    s.life = s.mark ? MARK_S : 0.42
    const size = CORE[p]
    s.core.position.copyFrom(h.at)
    s.core.scaling.setAll(size * 0.5)
    s.core.setEnabled(true)
    s.star.position.copyFrom(h.at)
    s.star.rotation.z = Math.random() * 6.28
    s.star.setEnabled(true)
    s.ring.position.copyFrom(h.at)
    s.ring.rotation.z = Math.random() * 6.28
    s.ring.setEnabled(true)
    s.flat.setEnabled(p >= 1 && !h.clean)
    s.flat.position.set(h.at.x, floor + 0.04, h.at.z)
    for (const m of [s.dark, s.glow]) {
      m.setEnabled(s.mark)
      m.position.set(h.at.x, floor + 0.03, h.at.z)
      m.rotation.y = Math.random() * 6.28
      m.scaling.setAll(size * 1.35)
    }
    s.glow.position.y += 0.005
    // faíscas: brancas na ponta, cor da borda, apagando na cor quente
    coneDir = h.dir
    coneUp = p >= 2 ? 0.55 : 0.3
    sparks.emitter = h.at.clone()
    sparks.color1 = c4(s.pal[4], 1)
    sparks.color2 = c4(s.pal[3], 1)
    sparks.colorDead = c4(s.pal[2], 0)
    sparks.manualEmitCount = n(SPARKS[p])
    if (!h.clean) {
      // fumaça: acesa na cor quente do golpe e depois cinza-escura
      // cinza médio: lê como fumaça em chão claro (ladrilho) e escuro (Domínio à noite)
      const hot = Color3.Lerp(s.pal[2], WHITE, 0.35)
      const ash = Color3.Lerp(new Color3(0.42, 0.4, 0.42), s.pal[0], 0.25)
      smoke.removeColorGradient(0)
      smoke.removeColorGradient(0.1)
      smoke.removeColorGradient(0.4)
      smoke.removeColorGradient(1)
      smoke.addColorGradient(0, c4(hot, 0))
      smoke.addColorGradient(0.1, c4(hot, 0.85))
      smoke.addColorGradient(0.4, c4(ash, 0.75))
      smoke.addColorGradient(1, c4(ash, 0))
      const sc = 1.1 + p * 0.35
      smoke.minScaleX = smoke.minScaleY = sc * 0.8
      smoke.maxScaleX = smoke.maxScaleY = sc * 1.2
      smoke.emitter = h.at.clone()
      smoke.manualEmitCount = Math.max(2, Math.round(PUFFS[p] * Math.sqrt(k)))
      if (DUST[p] > 0) {
        dust.emitter = new Vector3(h.at.x, floor + 0.15, h.at.z)
        dust.minScaleX = dust.minScaleY = 0.7 + p * 0.2
        dust.maxScaleX = dust.maxScaleY = 1 + p * 0.3
        dust.manualEmitCount = n(DUST[p])
      }
    }
  }

  const playCharge = (c: StrikeCharge) => {
    const ch = charges.find((x) => !x.on) ?? charges.reduce((a, b) => (a.t > b.t ? a : b))
    ch.on = true
    ch.t = 0
    ch.c = c
    ch.pal = c.pal.map(c3)
    const at = c.at()
    if (at) {
      ch.mesh.position.copyFrom(at)
      moteAt = at.clone()
      motes.color1 = c4(ch.pal[4], 1)
      motes.color2 = c4(ch.pal[3], 1)
      motes.colorDead = c4(ch.pal[2], 0)
      motes.manualEmitCount = n(6 + c.power * 3)
    }
    ch.mesh.scaling.setAll(0.01)
    ch.mesh.setEnabled(!!at)
  }

  return {
    play(a) {
      if (a.k === "hit") playHit(a.h)
      else if (a.k === "charge") playCharge(a.c)
      else {
        const f: Flash = { meshes: a.meshes, t: 0, tint: c3(a.pal[2]) }
        // o mesmo corpo apanhando de novo: recomeça o clarão
        const old = flashes.findIndex((x) => x.meshes[0] === a.meshes[0])
        if (old >= 0) flashes.splice(old, 1)
        flashes.push(f)
        setOverlay(f, true, WHITE, 0.92)
      }
    },
    step(dt) {
      let any = false
      for (const s of slots) {
        if (!s.on) continue
        s.t += dt
        if (s.t >= s.life) {
          hideSlot(s)
          continue
        }
        any = true
        const t = s.t
        const size = CORE[s.power]
        // núcleo: branco cheio por ~3 quadros, cresce e vira a cor quente apagando
        const cu = clamp01(t / 0.12)
        if (cu < 1) {
          s.core.scaling.setAll(size * (0.45 + 0.55 * easeOut(clamp01(t / 0.05))))
          Color3.LerpToRef(WHITE, s.pal[3], clamp01((t - 0.04) / 0.08), s.coreMat.emissiveColor)
          s.coreMat.alpha = (1 - cu) * (1 - cu)
        } else s.core.setEnabled(false)
        // estrela: 3 quadros brancos, 2 na cor quente, e some (troca de forma = gira 1/20 de volta)
        if (t < 0.085) {
          s.star.scaling.setAll(size * (t < 0.034 ? 0.75 : 0.95))
          s.star.rotation.z += t < 0.034 ? 0 : 0.02
          s.starMat.emissiveColor.copyFrom(t < 0.05 ? WHITE : s.pal[3])
          s.starMat.alpha = 1
        } else s.star.setEnabled(false)
        // anel de choque: abre rápido e afina
        const ru = clamp01(t / 0.22)
        if (ru < 1) {
          s.ring.scaling.setAll(size * (0.35 + 1.5 * easeOut(ru)))
          Color3.LerpToRef(s.pal[4], s.pal[3], ru, s.ringMat.emissiveColor)
          s.ringMat.alpha = 1 - ru
        } else s.ring.setEnabled(false)
        // anel rasteiro no chão (golpe médio para cima)
        const fu = clamp01(t / 0.34)
        if (s.flat.isEnabled()) {
          if (fu < 1) {
            s.flat.scaling.setAll(size * (0.6 + 2.2 * easeOut(fu)))
            s.flatMat.emissiveColor.copyFrom(s.pal[2])
            s.flatMat.alpha = 0.85 * (1 - fu)
          } else s.flat.setEnabled(false)
        }
        // a marca: brilho apaga em GLOW_S, a fenda escura fica e some no fim
        if (s.mark) {
          const gu = clamp01(t / GLOW_S)
          Color3.LerpToRef(s.pal[4], s.pal[1], gu, s.glowMat.emissiveColor)
          s.glowMat.alpha = (1 - gu) * (1 - gu)
          s.glow.setEnabled(gu < 1)
          const du = clamp01((t - 0.55) / (MARK_S - 0.55))
          s.darkMat.alpha = 0.8 * (1 - du * du)
        }
      }
      for (const ch of charges) {
        if (!ch.on || !ch.c) continue
        ch.t += dt
        const u = ch.t / Math.max(0.05, ch.c.dur)
        const at = ch.c.at()
        if (u >= 1.25 || !at) {
          hideCharge(ch)
          continue
        }
        any = true
        ch.mesh.position.copyFrom(at)
        moteAt.copyFrom(at)
        const r = 0.28 + ch.c.power * 0.1
        // junta até o contato, estala e some em 1/4 do tempo
        const grow = u < 1 ? 0.25 + 0.75 * u * u : 1 + (u - 1) * 3
        ch.mesh.scaling.setAll(r * 2 * grow)
        Color3.LerpToRef(ch.pal[2], ch.pal[4], clamp01(u), ch.mat.emissiveColor)
        ch.mat.alpha = u < 1 ? 0.35 + 0.65 * u : Math.max(0, 1 - (u - 1) * 4)
      }
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        f.t += dt
        if (f.t < WHITE_S) setOverlay(f, true, WHITE, 0.92)
        else if (f.t < WHITE_S + TINT_S) setOverlay(f, true, f.tint, 0.6 * (1 - (f.t - WHITE_S) / TINT_S))
        else {
          setOverlay(f, false)
          flashes.splice(i, 1)
          continue
        }
        any = true
      }
      // partícula viva ainda conta: o palco segue chamando até tudo apagar
      return any || sys.some((p) => p.getActiveCount() > 0)
    },
    stop() {
      for (const s of slots) hideSlot(s)
      for (const c of charges) hideCharge(c)
      for (const f of flashes) setOverlay(f, false)
      flashes.length = 0
      for (const p of sys) p.reset()
    },
    warm() {
      for (const m of meshes) {
        m.setEnabled(true)
        m.material?.forceCompilation(m)
        m.setEnabled(false)
      }
    },
    dispose() {
      for (const f of flashes) setOverlay(f, false)
      for (const p of sys) p.dispose()
      for (const m of meshes) m.dispose()
      for (const m of mats) m.dispose()
      for (const t of [glowTex, ringTex, starTex, puffTex, crackTex, chipTex]) t.dispose()
    },
  }
}

export interface StrikeLayers {
  warm: () => void
  hit: (h: StrikeHit) => void
  charge: (c: StrikeCharge) => void
  /** Pisca o corpo atingido (todas as malhas ligadas embaixo de `root`). */
  flash: (meshes: AbstractMesh[], pal: Pal) => void
}

export function strikeLayers(stage: FxStage): StrikeLayers {
  const make: FxBuilder<Args> = ({ scene, budget }) => build(scene, budget.particles)
  const play = (a: Args) => stage.play("strike-layers", make, a)
  return {
    warm: () => stage.warm("strike-layers", make),
    hit: (h) => play({ k: "hit", h }),
    charge: (c) => play({ k: "charge", c }),
    flash: (meshes, pal) => {
      if (meshes.length) play({ k: "flash", meshes, pal })
    },
  }
}

/** As malhas que piscam: o que estiver ligado e não for sombra. */
export function flashMeshes(root: { getChildMeshes: (direct?: boolean) => AbstractMesh[] }): AbstractMesh[] {
  return root.getChildMeshes(false).filter((m) => m.isEnabled() && m.isVisible && !/shadow|sombra/i.test(m.name) && m.getTotalVertices() > 0)
}

/** Cor → rampa de 5 (para quem não tem assinatura: monstro antigo, golpe sem personagem). */
export function palOf(main: Color3, edge: Color3): Pal {
  const hex = (c: Color3) => c.toHexString()
  return [hex(main.scale(0.15)), hex(main.scale(0.7)), hex(main), hex(edge), hex(Color3.Lerp(edge, Color3.White(), 0.7))]
}
