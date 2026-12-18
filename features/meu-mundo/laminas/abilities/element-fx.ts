// features/meu-mundo/laminas/abilities/element-fx.ts — as peças de efeito por elemento (fatia C, 05/12).
//
// Pedido do Alex: poderes muito diversos, nenhum igual ao outro; fogo vermelho, gelo de gelo de
// verdade, coloridos (Orbital) arco-íris; "o Elefante bate o martelo no chão, racha o chão e treme a
// tela". Cada peça é uma FORMA grande e legível (fenda, estacas, raízes, raio, gêiser, coluna,
// feixe, anel) com partícula só de acabamento, e segue a linguagem da fatia B: antecipação curta →
// clímax com o máximo de elementos → dissipação curta e apagada (o brilho some antes da forma).
//
//  quake    rachadura que corre pelo chão até o alvo, lajes saltando, lascas, poeira (martelo)
//  icicles  estacas de gelo saindo do chão em linha, geada, estilhaço ao quebrar (Gelo)
//  roots    raízes/vinhas que brotam e agarram, folhas e esporos de luz (Floresta)
//  thunder  raios retos caindo do céu no alvo, chão chamuscado (Cânion)
//  geyser   gêiser de vapor, engrenagens voando e chuva de faíscas de solda (Fábrica)
//  eruption coluna de magma, brasas subindo, pedras em brasa caindo (Vulcão)
//  prism    feixe reto arco-íris e cacos de vitral (Orbital)
//  warwave  anel vermelho de choque, estandartes rasgados de luz, poeira (Vermelha)
//
// Tudo nasce no warm() (FxStage) e é reaproveitado; acabou = tudo escondido no mesmo quadro.
// `low` = a mesma coreografia com menos partícula (o orçamento do palco). Só desenho: a regra
// (dano, alcance, tempo) é de sim/fight.ts.

import type { Scene } from "@babylonjs/core/scene"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder"
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder"
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder"
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder"
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Constants } from "@babylonjs/core/Engines/constants"
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem"
import "@babylonjs/core/Particles/particleSystemComponent"
import type { FxBuilder, FxEffect, FxStage } from "../../engine/fx/fx-core"

import type { PieceForm } from "./signatures"
import type { PieceSound } from "../../engine/audio/cues"
import { growApply, growMark, growOwn } from "../combat-av/growth"

export type ElementPiece = PieceForm
export const ELEMENT_PIECES: readonly ElementPiece[] = ["quake", "icicles", "roots", "thunder", "geyser", "eruption", "prism", "warwave"]

type Pal = readonly [string, string, string, string, string]

export interface PieceArgs {
  /** Pés de quem joga. */
  from: Vector3
  /** Pés do alvo (ou o ponto à frente, sem alvo). */
  to: Vector3
  pal: Pal
  /** 1 = Poder; 0,5 = golpe do monstro / corte; muda tamanho e quantidade, não a coreografia. */
  power: number
  /** Altura de quem joga (o feixe sai do peito). */
  height?: number
  /** 18/12: idade do show de quem lança (0–1, combat-av/growth.ts); sem = tudo. */
  grow?: number
}

/** O que a luta faz no quadro do impacto da peça (tremor, parada). */
export interface PieceHooks {
  shake?: (n: number) => void
  hitStop?: (s: number) => void
  /** O som da peça (cues.ts `piece`), no instante em que ela acontece. */
  sound?: (name: PieceSound, gain?: number) => void
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u)
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))
const c3 = (hex: string) => Color3.FromHexString(hex)
const c4 = (c: Color3, a: number) => new Color4(c.r, c.g, c.b, a)
const WHITE = Color3.White()

// ── caixa de ferramentas ───────────────────────────────────────────────────
interface Kit {
  scene: Scene
  k: number
  meshes: Mesh[]
  mats: StandardMaterial[]
  texs: Texture[]
  sys: ParticleSystem[]
  tex: (name: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => DynamicTexture
  mat: (name: string, tex: Texture | null, mode: "add" | "alpha" | "solid") => StandardMaterial
  mesh: <M extends Mesh>(m: M, mat: StandardMaterial, group?: number) => M
  ps: (name: string, cap: number, tex: Texture, additive: boolean) => ParticleSystem
  n: (base: number) => number
}

let seedN = 1
const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647)

function kitOf(scene: Scene, k: number): Kit {
  const kit: Kit = {
    scene,
    k,
    meshes: [],
    mats: [],
    texs: [],
    sys: [],
    tex(name, w, h, draw) {
      const t = new DynamicTexture(name, { width: w, height: h }, scene, true)
      const g = t.getContext() as CanvasRenderingContext2D
      g.clearRect(0, 0, w, h)
      seedN = 7 + name.length * 131
      draw(g, w, h)
      t.hasAlpha = true
      t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
      t.update()
      kit.texs.push(t)
      return t
    },
    mat(name, tex, mode) {
      const m = new StandardMaterial(name, scene)
      if (tex) {
        m.diffuseTexture = tex
        if (mode !== "solid") m.opacityTexture = tex
      }
      m.diffuseColor = Color3.Black()
      m.emissiveColor = WHITE.clone()
      m.specularColor = Color3.Black()
      m.disableLighting = true
      m.backFaceCulling = false
      if (mode !== "solid") {
        m.disableDepthWrite = true
        m.alphaMode = mode === "add" ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE
      }
      kit.mats.push(m)
      return m
    },
    mesh(m, mat, group = 1) {
      m.material = mat
      m.isPickable = false
      m.alwaysSelectAsActiveMesh = true
      m.renderingGroupId = group
      m.setEnabled(false)
      kit.meshes.push(m)
      return m
    },
    ps(name, cap, tex, additive) {
      const p = new ParticleSystem(name, cap, scene)
      p.particleTexture = tex
      p.blendMode = additive ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD
      p.renderingGroupId = 1
      p.emitRate = 0
      p.manualEmitCount = 0
      p.updateSpeed = 1 / 60
      p.emitter = Vector3.Zero()
      kit.sys.push(p)
      return p
    },
    n: (base) => Math.max(1, Math.round(base * k)),
  }
  return kit
}

// desenhos (canvas → textura, sem arquivo)
const glowDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
  gr.addColorStop(0, "rgba(255,255,255,1)")
  gr.addColorStop(0.3, "rgba(255,255,255,0.7)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, w, h)
}
const chipDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#fff"
  g.fillRect(0, 0, w, h)
}
const puffDraw = (g: CanvasRenderingContext2D, s: number) => {
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2
    const d = rnd() * s * 0.2
    const r = s * (0.14 + rnd() * 0.16)
    const x = s / 2 + Math.cos(a) * d
    const y = s / 2 + Math.sin(a) * d
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, "rgba(255,255,255,0.45)")
    gr.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = gr
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
}
const ringDraw = (g: CanvasRenderingContext2D, s: number) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gr.addColorStop(0, "rgba(255,255,255,0)")
  gr.addColorStop(0.6, "rgba(255,255,255,0.08)")
  gr.addColorStop(0.84, "rgba(255,255,255,0.7)")
  gr.addColorStop(0.92, "rgba(255,255,255,1)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
}
/** Fenda ao comprido (u = ao longo do caminho): linha torta com galhos curtos. */
const crackLineDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.strokeStyle = "#fff"
  g.lineCap = "round"
  let y = h / 2
  let x = 0
  while (x < w) {
    const nx = x + 10 + rnd() * 18
    const ny = Math.max(h * 0.2, Math.min(h * 0.8, y + (rnd() - 0.5) * h * 0.35))
    g.lineWidth = 7 + rnd() * 7
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(nx, ny)
    g.stroke()
    if (rnd() < 0.45) {
      g.lineWidth = 3 + rnd() * 3
      g.beginPath()
      g.moveTo(nx, ny)
      g.lineTo(nx + (rnd() - 0.3) * 30, ny + (rnd() < 0.5 ? -1 : 1) * (8 + rnd() * h * 0.3))
      g.stroke()
    }
    x = nx
    y = ny
  }
}
/** Fenda redonda (no ponto do impacto). */
const crackStarDraw = (g: CanvasRenderingContext2D, s: number) => {
  g.strokeStyle = "#fff"
  g.lineCap = "round"
  const c = s / 2
  for (let i = 0; i < 11; i++) {
    let a = (i / 11) * Math.PI * 2 + rnd() * 0.4
    let px = c
    let py = c
    const len = s * (0.3 + rnd() * 0.18)
    for (let j = 0; j < 6; j++) {
      a += (rnd() - 0.5) * 0.7
      const nx = px + Math.cos(a) * (len / 6)
      const ny = py + Math.sin(a) * (len / 6)
      g.lineWidth = Math.max(1, s * 0.04 * (1 - j / 6))
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(nx, ny)
      g.stroke()
      px = nx
      py = ny
    }
  }
  const gr = g.createRadialGradient(c, c, 0, c, c, s * 0.14)
  gr.addColorStop(0, "rgba(255,255,255,1)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
}
/** Geada: estrela de cristais com galhinhos. */
const frostDraw = (g: CanvasRenderingContext2D, s: number) => {
  const c = s / 2
  g.strokeStyle = "#fff"
  g.lineCap = "round"
  const gr = g.createRadialGradient(c, c, 0, c, c, s / 2)
  gr.addColorStop(0, "rgba(255,255,255,0.55)")
  gr.addColorStop(0.7, "rgba(255,255,255,0.18)")
  gr.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = gr
  g.fillRect(0, 0, s, s)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.2
    const len = s * (0.25 + rnd() * 0.22)
    g.lineWidth = 2.5
    g.beginPath()
    g.moveTo(c, c)
    g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len)
    g.stroke()
    for (let j = 1; j < 4; j++) {
      const bx = c + Math.cos(a) * len * (j / 4)
      const by = c + Math.sin(a) * len * (j / 4)
      g.lineWidth = 1.5
      for (const sd of [-1, 1]) {
        g.beginPath()
        g.moveTo(bx, by)
        g.lineTo(bx + Math.cos(a + sd * 0.7) * len * 0.18, by + Math.sin(a + sd * 0.7) * len * 0.18)
        g.stroke()
      }
    }
  }
}
/** Raio: zigue-zague de cima a baixo com brilho (u = largura, v = altura). */
const boltDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const draw = (lw: number, blur: number, alpha: number) => {
    g.strokeStyle = `rgba(255,255,255,${alpha})`
    g.lineWidth = lw
    g.shadowColor = "#fff"
    g.shadowBlur = blur
    g.lineJoin = "miter"
    g.beginPath()
    let x = w / 2
    g.moveTo(x, 0)
    seedN = 4242
    for (let y = 0; y < h; y += 18 + rnd() * 26) {
      x = Math.max(w * 0.2, Math.min(w * 0.8, x + (rnd() - 0.5) * w * 0.5))
      g.lineTo(x, y)
      if (rnd() < 0.25) {
        g.moveTo(x, y)
        g.lineTo(x + (rnd() - 0.5) * w * 0.6, y + 20 + rnd() * 30)
        g.moveTo(x, y)
      }
    }
    g.lineTo(w / 2, h)
    g.stroke()
  }
  draw(10, 18, 0.55)
  draw(4, 6, 1)
}
/** Estandarte rasgado (u = largura, v = altura; o rasgo embaixo). */
const bannerDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const gr = g.createLinearGradient(0, 0, 0, h)
  gr.addColorStop(0, "rgba(255,255,255,1)")
  gr.addColorStop(0.7, "rgba(255,255,255,0.75)")
  gr.addColorStop(1, "rgba(255,255,255,0.2)")
  g.fillStyle = gr
  g.beginPath()
  g.moveTo(w * 0.08, 0)
  g.lineTo(w * 0.92, 0)
  let x = w * 0.92
  while (x > w * 0.08) {
    const nx = Math.max(w * 0.08, x - w * (0.08 + rnd() * 0.12))
    g.lineTo((x + nx) / 2, h * (0.62 + rnd() * 0.36))
    g.lineTo(nx, h * (0.5 + rnd() * 0.2))
    x = nx
  }
  g.closePath()
  g.fill()
  // a borda de cima, mais forte (a haste)
  g.fillStyle = "#fff"
  g.fillRect(0, 0, w, h * 0.05)
  // furos do rasgo
  g.globalCompositeOperation = "destination-out"
  for (let i = 0; i < 5; i++) {
    g.beginPath()
    g.arc(w * (0.2 + rnd() * 0.6), h * (0.25 + rnd() * 0.4), w * (0.03 + rnd() * 0.05), 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = "source-over"
}
/** Engrenagem chapada com furo. */
const gearDraw = (g: CanvasRenderingContext2D, s: number) => {
  const c = s / 2
  const teeth = 10
  g.fillStyle = "#fff"
  g.beginPath()
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2
    const r = i % 4 < 2 ? s * 0.48 : s * 0.38
    g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r)
  }
  g.closePath()
  g.fill()
  g.globalCompositeOperation = "destination-out"
  g.beginPath()
  g.arc(c, c, s * 0.14, 0, Math.PI * 2)
  g.fill()
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    g.beginPath()
    g.arc(c + Math.cos(a) * s * 0.26, c + Math.sin(a) * s * 0.26, s * 0.055, 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = "source-over"
}
/** Feixe arco-íris: núcleo branco, faixas de cor para fora, listras correndo ao comprido. */
const rainbowDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const v = Math.abs(y / (h - 1) - 0.5) * 2
      const hue = ((x / w) * 360 + v * 140) % 360
      const core = v < 0.18
      const a = core ? 1 : Math.max(0, 1 - (v - 0.18) / 0.82) * (0.75 + 0.25 * Math.sin((x / w) * Math.PI * 8))
      g.fillStyle = core ? `rgba(255,255,255,${a})` : `hsla(${hue},100%,62%,${a})`
      g.fillRect(x, y, 1, 1)
    }
  }
}
/** Coluna de magma (v = altura): quente embaixo, borda mais clara, some no topo. */
const magmaDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  for (let y = 0; y < h; y++) {
    const v = 1 - y / (h - 1)
    const a = v < 0.75 ? 1 : 1 - (v - 0.75) / 0.25
    for (let x = 0; x < w; x += 2) {
      const n = 0.6 + 0.4 * Math.sin(x * 0.4 + y * 0.21) * Math.sin(y * 0.07 + x * 0.13)
      g.fillStyle = `rgba(255,255,255,${Math.max(0, a * n).toFixed(3)})`
      g.fillRect(x, y, 2, 1)
    }
  }
}
/** Folha (partícula). */
const leafDraw = (g: CanvasRenderingContext2D, s: number) => {
  g.fillStyle = "#fff"
  g.beginPath()
  g.ellipse(s / 2, s / 2, s * 0.22, s * 0.45, 0.5, 0, Math.PI * 2)
  g.fill()
}

// ── peças ──────────────────────────────────────────────────────────────────
interface Live {
  t: number
  a: PieceArgs
  dir: Vector3
  side: Vector3
  dist: number
  pal: Color3[]
  s: number
}

interface Piece {
  life: number
  play: (l: Live) => void
  /** Devolve false quando a forma acabou (as partículas morrem sozinhas). */
  step: (l: Live, dt: number) => void
  hide: () => void
}

const along = (l: Live, d: number, y = 0, side = 0) => new Vector3(l.a.from.x + l.dir.x * d + l.side.x * side, y, l.a.from.z + l.dir.z * d + l.side.z * side)
const yawOf = (l: Live) => Math.atan2(l.dir.x, l.dir.z)

/** Lascas de pedra (mistura normal, caem). */
function rocks(kit: Kit, name: string, chip: Texture, cap: number) {
  const p = kit.ps(name, cap, chip, false)
  p.minSize = 0.07
  p.maxSize = 0.2
  p.minLifeTime = 0.5
  p.maxLifeTime = 0.9
  p.minEmitPower = 3
  p.maxEmitPower = 7
  p.gravity = new Vector3(0, -16, 0)
  p.direction1 = new Vector3(-0.6, 1, -0.6)
  p.direction2 = new Vector3(0.6, 2.2, 0.6)
  p.minAngularSpeed = -6
  p.maxAngularSpeed = 6
  p.color1 = new Color4(0.36, 0.3, 0.26, 1)
  p.color2 = new Color4(0.22, 0.19, 0.17, 1)
  p.colorDead = new Color4(0.2, 0.18, 0.16, 1)
  p.createBoxEmitter(new Vector3(-0.6, 1, -0.6), new Vector3(0.6, 2.2, 0.6), new Vector3(-0.3, 0, -0.3), new Vector3(0.3, 0.1, 0.3))
  return p
}

/** Poeira de chão (mistura normal, cresce e some). */
function dustOf(kit: Kit, name: string, puff: Texture, cap: number, tone: Color3 = new Color3(0.72, 0.66, 0.58)) {
  const p = kit.ps(name, cap, puff, false)
  p.minLifeTime = 0.7
  p.maxLifeTime = 1.2
  p.minEmitPower = 1.5
  p.maxEmitPower = 3.5
  p.gravity = new Vector3(0, 0.4, 0)
  p.minSize = p.maxSize = 1
  p.minScaleX = p.minScaleY = 0.9
  p.maxScaleX = p.maxScaleY = 1.6
  p.addSizeGradient(0, 0.4)
  p.addSizeGradient(1, 1.4)
  p.addDragGradient(0, 0.5)
  p.addDragGradient(1, 0.95)
  p.addColorGradient(0, c4(tone, 0))
  p.addColorGradient(0.12, c4(tone, 0.7))
  p.addColorGradient(1, c4(tone.scale(0.8), 0))
  p.minAngularSpeed = -0.8
  p.maxAngularSpeed = 0.8
  p.maxInitialRotation = Math.PI * 2
  p.createCylinderEmitter(0.6, 0.1, 0.3, 0)
  p.direction1 = new Vector3(-1, 0.1, -1)
  p.direction2 = new Vector3(1, 0.5, 1)
  return p
}

/** Faíscas compridas (aditivas). */
function sparksOf(kit: Kit, name: string, chip: Texture, cap: number) {
  const p = kit.ps(name, cap, chip, true)
  p.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED
  p.minSize = 0.04
  p.maxSize = 0.08
  p.minScaleY = 5
  p.maxScaleY = 11
  p.minLifeTime = 0.2
  p.maxLifeTime = 0.45
  p.minEmitPower = 6
  p.maxEmitPower = 13
  p.gravity = new Vector3(0, -10, 0)
  p.createSphereEmitter(0.3, 1)
  return p
}

/** Fenda no chão: escura (fica) + brilho (some primeiro). */
function decal(kit: Kit, name: string, tex: Texture, w: number, h: number) {
  const dark = kit.mesh(CreateGround(`${name}-d`, { width: w, height: h }, kit.scene), kit.mat(`${name}-dm`, tex, "alpha"), 0)
  ;(dark.material as StandardMaterial).emissiveColor = new Color3(0.05, 0.04, 0.035)
  ;(dark.material as StandardMaterial).zOffset = -2
  // o brilho é cor CHAPADA quente (mistura normal): aditivo some em chão claro de dia
  const glow = kit.mesh(CreateGround(`${name}-g`, { width: w, height: h }, kit.scene), kit.mat(`${name}-gm`, tex, "alpha"), 0)
  ;(glow.material as StandardMaterial).zOffset = -3
  return {
    dark,
    glow,
    place(at: Vector3, yaw: number, sx: number, sz = sx) {
      for (const m of [dark, glow]) {
        m.position.set(at.x, 0.03, at.z)
        m.rotation.y = yaw
        m.scaling.set(sx, 1, sz)
        m.setEnabled(true)
      }
      glow.position.y = 0.035
    },
    /** g = 1 aceso → 0 apagado; d = 1 fenda → 0 sumiu. */
    set(g: number, d: number, hot: Color3, cool: Color3) {
      const gm = glow.material as StandardMaterial
      Color3.LerpToRef(cool, hot, g, gm.emissiveColor)
      gm.alpha = g
      glow.setEnabled(g > 0.01 && dark.isEnabled())
      ;(dark.material as StandardMaterial).alpha = 0.85 * d
    },
    hide() {
      dark.setEnabled(false)
      glow.setEnabled(false)
    },
  }
}

// 1 ── rachadura ──────────────────────────────────────────────────────────
function quake(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const SEGS = 7
  const lineTex = kit.tex("ef-crackline", 256, 64, crackLineDraw)
  const segs = Array.from({ length: SEGS }, (_, i) => decal(kit, `ef-q${i}`, lineTex, 1, 1))
  const hub = decal(kit, "ef-qhub", tx.crackStar, 1, 1)
  // lajes que saltam no ponto do impacto
  const slabMat = kit.mat("ef-slab-m", null, "solid")
  slabMat.disableLighting = false
  slabMat.diffuseColor = new Color3(0.32, 0.28, 0.25)
  slabMat.emissiveColor = new Color3(0.05, 0.04, 0.03)
  slabMat.specularColor = new Color3(0.05, 0.05, 0.05)
  const slabs = Array.from({ length: 5 }, (_, i) => kit.mesh(CreateBox(`ef-slab-${i}`, { width: 0.9, height: 0.35, depth: 0.7 }, kit.scene), slabMat, 0))
  const chips = rocks(kit, "ef-q-rocks", tx.chip, 90)
  const dust = dustOf(kit, "ef-q-dust", tx.puff, 50)
  const sparks = sparksOf(kit, "ef-q-sparks", tx.chip, 40)
  const SPEED = 22
  let fired = 0
  const slabDir: Vector3[] = []
  return {
    life: 1.9,
    play(l) {
      fired = 0
      hooks.sound?.("rachadura")
      const step = l.dist / SEGS
      segs.forEach((d, i) => d.place(along(l, step * (i + 0.5)), yawOf(l) + Math.PI / 2 + (rnd() - 0.5) * 0.25, step * 1.25, 1.6 * l.s))
      for (const d of segs) d.hide()
      hub.hide()
      for (const m of slabs) m.setEnabled(false)
      slabDir.length = 0
    },
    step(l, _dt) {
      const t = l.t
      const step = l.dist / SEGS
      // a fenda corre do pé de quem bate até o alvo
      segs.forEach((d, i) => {
        const at = (step * (i + 0.5)) / SPEED
        if (t >= at && !d.dark.isEnabled()) {
          d.place(along(l, step * (i + 0.5)), yawOf(l) + Math.PI / 2 + (rnd() - 0.5) * 0.25, step * 1.3, 1.6 * l.s)
          chips.emitter = along(l, step * (i + 0.5), 0.1)
          chips.manualEmitCount = kit.n(6 * l.s)
        }
        if (d.dark.isEnabled()) d.set(1 - seg(t, at + 0.15, at + 0.6), 1 - seg(t, 1.2, 1.85), l.pal[3], l.pal[1])
      })
      const hitT = l.dist / SPEED
      if (t >= hitT && fired === 0) {
        fired = 1
        hub.place(l.a.to, rnd() * 6, 3.2 * l.s)
        chips.emitter = l.a.to.add(new Vector3(0, 0.2, 0))
        chips.manualEmitCount = kit.n(28 * l.s)
        dust.emitter = l.a.to.clone()
        dust.manualEmitCount = kit.n(20 * l.s)
        sparks.color1 = c4(l.pal[4], 1)
        sparks.color2 = c4(l.pal[3], 1)
        sparks.colorDead = c4(l.pal[2], 0)
        sparks.emitter = l.a.to.add(new Vector3(0, 0.3, 0))
        sparks.manualEmitCount = kit.n(20 * l.s)
        slabs.forEach((m, i) => {
          const a = (i / slabs.length) * Math.PI * 2 + rnd()
          slabDir[i] = new Vector3(Math.sin(a), 0, Math.cos(a))
          m.position.set(l.a.to.x + slabDir[i].x * 0.9 * l.s, -0.2, l.a.to.z + slabDir[i].z * 0.9 * l.s)
          m.rotation.set(0, a, 0)
          m.scaling.setAll(l.s * (0.8 + rnd() * 0.5))
          m.setEnabled(true)
        })
        hooks.shake?.(0.6 * l.s)
        hooks.hitStop?.(0.09)
      }
      if (fired) {
        hub.set(1 - seg(t, hitT + 0.2, hitT + 0.7), 1 - seg(t, 1.3, 1.9), l.pal[4], l.pal[1])
        const u = t - hitT
        // as lajes saltam inclinando para fora e afundam devagar
        slabs.forEach((m, i) => {
          const up = u < 0.18 ? easeOut(u / 0.18) : 1 - seg(u, 0.7, 1.3)
          m.position.y = -0.2 + 0.55 * up
          m.rotation.x = slabDir[i].z * 0.7 * up
          m.rotation.z = -slabDir[i].x * 0.7 * up
          m.setEnabled(up > 0.02)
        })
      }
    },
    hide() {
      for (const d of segs) d.hide()
      hub.hide()
      for (const m of slabs) m.setEnabled(false)
    },
  }
}

// 2 ── estacas de gelo ────────────────────────────────────────────────────
function icicles(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const N = 9
  const iceMat = kit.mat("ef-ice-m", null, "alpha")
  iceMat.disableLighting = false
  iceMat.disableDepthWrite = false
  iceMat.diffuseColor = new Color3(0.55, 0.8, 1)
  iceMat.emissiveColor = new Color3(0.35, 0.6, 0.85)
  iceMat.specularColor = new Color3(1, 1, 1)
  iceMat.specularPower = 64
  iceMat.alpha = 0.86
  const spikes = Array.from({ length: N }, (_, i) => kit.mesh(CreateCylinder(`ef-ice-${i}`, { height: 1, diameterTop: 0, diameterBottom: 0.5, tessellation: 5 }, kit.scene), iceMat, 1))
  for (const m of spikes) m.setPivotPoint(new Vector3(0, -0.5, 0))
  const frost = Array.from({ length: 4 }, (_, i) => decal(kit, `ef-frost${i}`, tx.frost, 1, 1))
  const shards = sparksOf(kit, "ef-ice-shards", tx.chip, 80)
  shards.blendMode = ParticleSystem.BLENDMODE_STANDARD
  shards.gravity = new Vector3(0, -14, 0)
  shards.minScaleY = 2
  shards.maxScaleY = 4
  shards.minSize = 0.06
  shards.maxSize = 0.12
  const mist = dustOf(kit, "ef-ice-mist", tx.puff, 40, new Color3(0.85, 0.94, 1))
  const spec = Array.from({ length: N }, () => ({ d: 0, side: 0, h: 1, at: 0, lean: 0, yaw: 0 }))
  let broke = false
  return {
    life: 1.8,
    play(l) {
      broke = false
      hooks.sound?.("gelo-cresce")
      spec.forEach((s, i) => {
        s.d = 0.9 + (i / (N - 1)) * Math.max(1, l.dist - 0.4)
        s.side = (rnd() - 0.5) * 1.4 * l.s
        s.h = (1.2 + rnd() * 1.3) * l.s * (i === N - 1 ? 1.6 : 1)
        s.at = 0.04 + (s.d / 26)
        s.lean = (rnd() - 0.5) * 0.6
        s.yaw = rnd() * 6
      })
      frost.forEach((f, i) => f.place(along(l, (l.dist * (i + 0.5)) / frost.length), rnd() * 6, (1.6 + l.dist / 8) * l.s))
      for (const f of frost) f.hide()
      for (const m of spikes) m.setEnabled(false)
    },
    step(l) {
      const t = l.t
      spikes.forEach((m, i) => {
        const s = spec[i]
        const u = seg(t, s.at, s.at + 0.12)
        if (u <= 0) return
        if (!m.isEnabled() && !broke) {
          m.setEnabled(true)
          m.position.copyFrom(along(l, s.d, 0.45, s.side))
          m.rotation.set(s.lean, s.yaw, s.lean * 0.6)
          mist.emitter = along(l, s.d, 0.05, s.side)
          mist.manualEmitCount = kit.n(3)
        }
        // brota de dentro do chão (escala em y a partir da base)
        const out = easeOut(u)
        m.scaling.set(s.h * 0.55, s.h * out, s.h * 0.55)
        // o pivô está na base (y = -0,5 da malha): a base fica no chão com y = 0,5
        m.position.y = 0.45
      })
      frost.forEach((f, i) => {
        const at = ((l.dist * (i + 0.5)) / frost.length) / 26
        if (t >= at && !f.dark.isEnabled()) f.place(along(l, (l.dist * (i + 0.5)) / frost.length), rnd() * 6, (1.6 + l.dist / 8) * l.s)
        if (f.dark.isEnabled()) {
          // a geada é clara: o "escuro" vira o branco-gelo, o brilho é o azul do golpe
          ;(f.dark.material as StandardMaterial).emissiveColor.set(0.85, 0.95, 1)
          f.set(1 - seg(t, at + 0.3, at + 0.9), 1 - seg(t, 1.1, 1.75), l.pal[3], l.pal[2])
        }
      })
      // estilhaça tudo de uma vez quando a última chega
      const last = spec[N - 1].at + 0.5
      if (t >= last && !broke) {
        broke = true
        for (let i = 0; i < N; i++) {
          const m = spikes[i]
          shards.emitter = m.position.clone()
          m.setEnabled(false)
        }
        shards.color1 = new Color4(0.95, 1, 1, 1)
        shards.color2 = c4(l.pal[3], 1)
        shards.colorDead = c4(l.pal[2], 0)
        shards.emitter = l.a.to.add(new Vector3(0, 1, 0))
        shards.manualEmitCount = kit.n(40 * l.s)
        mist.emitter = l.a.to.clone()
        mist.manualEmitCount = kit.n(14 * l.s)
        hooks.shake?.(0.35 * l.s)
        hooks.sound?.("gelo-estilhaca")
      }
    },
    hide() {
      for (const m of spikes) m.setEnabled(false)
      for (const f of frost) f.hide()
    },
  }
}

// 3 ── raízes ─────────────────────────────────────────────────────────────
function roots(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const N = 8
  const rootMat = kit.mat("ef-root-m", null, "solid")
  rootMat.disableLighting = false
  rootMat.diffuseColor = new Color3(0.28, 0.2, 0.12)
  rootMat.emissiveColor = new Color3(0.05, 0.08, 0.02)
  rootMat.specularColor = Color3.Black()
  const veinMat = kit.mat("ef-vein-m", tx.glow, "add")
  // cada raiz: um tubo torto que sai do chão em arco em volta do alvo (escala = crescer)
  const vines = Array.from({ length: N }, (_, i) => {
    const path: Vector3[] = []
    const turn = (i % 2 ? 1 : -1) * (0.6 + rnd() * 0.5)
    for (let j = 0; j <= 14; j++) {
      const u = j / 14
      const r = 0.25 + 0.75 * Math.sin(u * Math.PI * 0.85)
      path.push(new Vector3(Math.sin(u * turn * 3) * r * 0.9, u * 2.6, Math.cos(u * turn * 3) * r * 0.5 - 0.6 + u * 0.6))
    }
    const tube = CreateTube(`ef-vine-${i}`, { path, radiusFunction: (j) => 0.27 * (1 - j / 15) + 0.02, tessellation: 6, cap: Mesh.CAP_START }, kit.scene)
    return kit.mesh(tube, rootMat, 0)
  })
  const glows = Array.from({ length: N }, (_, i) => {
    const p = kit.mesh(CreatePlane(`ef-vine-glow-${i}`, { size: 1 }, kit.scene), veinMat)
    p.billboardMode = Mesh.BILLBOARDMODE_ALL
    return p
  })
  const leafTex = kit.tex("ef-leaf", 32, 32, (g, s) => leafDraw(g, s))
  const leaves = kit.ps("ef-leaves", 60, leafTex, false)
  leaves.minSize = 0.12
  leaves.maxSize = 0.22
  leaves.minLifeTime = 0.9
  leaves.maxLifeTime = 1.5
  leaves.minEmitPower = 1.5
  leaves.maxEmitPower = 3.5
  leaves.gravity = new Vector3(0, -2.2, 0)
  leaves.minAngularSpeed = -5
  leaves.maxAngularSpeed = 5
  leaves.createSphereEmitter(1.2, 1)
  const spores = kit.ps("ef-spores", 60, tx.glow, true)
  spores.minSize = 0.08
  spores.maxSize = 0.18
  spores.minLifeTime = 1
  spores.maxLifeTime = 1.6
  spores.minEmitPower = 0.3
  spores.maxEmitPower = 1
  spores.gravity = new Vector3(0, 0.9, 0)
  spores.createCylinderEmitter(1.4, 0.5, 0.2, 0)
  const dirt = rocks(kit, "ef-root-dirt", tx.chip, 40)
  const spec = Array.from({ length: N }, () => ({ yaw: 0, r: 0, at: 0 }))
  let gripped = false
  return {
    life: 1.85,
    play(l) {
      hooks.sound?.("raizes")
      gripped = false
      spec.forEach((s, i) => {
        s.yaw = (i / N) * Math.PI * 2 + rnd() * 0.5
        s.r = (0.9 + rnd() * 0.4) * l.s
        s.at = 0.05 + i * 0.045
      })
      for (const m of [...vines, ...glows]) m.setEnabled(false)
    },
    step(l) {
      const t = l.t
      vines.forEach((m, i) => {
        const s = spec[i]
        const grow = seg(t, s.at, s.at + 0.3)
        const fall = seg(t, 1.25, 1.75)
        if (grow <= 0) return
        m.setEnabled(fall < 1)
        m.position.set(l.a.to.x + Math.sin(s.yaw) * s.r, -0.05, l.a.to.z + Math.cos(s.yaw) * s.r)
        m.rotation.y = s.yaw + Math.PI
        const k = easeOut(grow) * (1 - fall)
        m.scaling.set(l.s * (0.6 + 0.4 * k), l.s * k, l.s * (0.6 + 0.4 * k))
        const gl = glows[i]
        gl.setEnabled(k > 0.05 && fall < 1)
        gl.position.set(m.position.x, 1.6 * l.s * k, m.position.z)
        gl.scaling.setAll(0.7 * l.s)
        ;(gl.material as StandardMaterial).emissiveColor.copyFrom(l.pal[3])
        ;(gl.material as StandardMaterial).alpha = 0.6 * (1 - seg(t, 0.5, 1.2))
        if (grow > 0 && grow < 0.2 && !m.metadata) {
          m.metadata = 1
          dirt.emitter = m.position.clone()
          dirt.manualEmitCount = kit.n(5)
        }
      })
      if (t > 0.38 && !gripped) {
        gripped = true
        for (const m of vines) m.metadata = null
        leaves.color1 = c4(l.pal[2], 1)
        leaves.color2 = c4(l.pal[1], 1)
        leaves.colorDead = c4(l.pal[1], 0)
        leaves.emitter = l.a.to.add(new Vector3(0, 1.3, 0))
        leaves.manualEmitCount = kit.n(26 * l.s)
        spores.color1 = c4(l.pal[4], 1)
        spores.color2 = c4(l.pal[3], 1)
        spores.colorDead = c4(l.pal[2], 0)
        spores.emitter = l.a.to.clone()
        spores.manualEmitCount = kit.n(30 * l.s)
        hooks.shake?.(0.25 * l.s)
        hooks.hitStop?.(0.06)
      }
    },
    hide() {
      for (const m of [...vines, ...glows]) {
        m.setEnabled(false)
        m.metadata = null
      }
    },
  }
}

// 4 ── trovão do céu ──────────────────────────────────────────────────────
function thunder(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const N = 3
  const boltTex = kit.tex("ef-bolt", 64, 512, boltDraw)
  const bolts = Array.from({ length: N }, (_, i) => {
    const m = kit.mesh(CreatePlane(`ef-bolt-${i}`, { width: 1.6, height: 14 }, kit.scene), kit.mat(`ef-bolt-m${i}`, boltTex, "add"))
    m.billboardMode = Mesh.BILLBOARDMODE_Y
    return m
  })
  const flashMat = kit.mat("ef-bolt-flash", tx.glow, "add")
  const flash = kit.mesh(CreatePlane("ef-bolt-flash", { size: 1 }, kit.scene), flashMat)
  flash.billboardMode = Mesh.BILLBOARDMODE_ALL
  const scorch = decal(kit, "ef-scorch", tx.crackStar, 1, 1)
  const sparks = sparksOf(kit, "ef-bolt-sparks", tx.chip, 70)
  const smoke = dustOf(kit, "ef-bolt-smoke", tx.puff, 30, new Color3(0.3, 0.3, 0.34))
  smoke.gravity = new Vector3(0, 1.6, 0)
  const spec = Array.from({ length: N }, () => ({ at: 0, off: new Vector3(), flick: 0 }))
  let struck = 0
  return {
    life: 1.7,
    play(l) {
      struck = 0
      spec.forEach((s, i) => {
        s.at = 0.12 + i * 0.13
        s.off.set((rnd() - 0.5) * 1.6 * l.s, 0, (rnd() - 0.5) * 1.6 * l.s)
        if (i === N - 1) s.off.set(0, 0, 0)
        s.flick = rnd() * 10
      })
      for (const m of bolts) m.setEnabled(false)
      flash.setEnabled(false)
      scorch.hide()
    },
    step(l) {
      const t = l.t
      bolts.forEach((m, i) => {
        const s = spec[i]
        const u = t - s.at
        const on = u >= 0 && u < 0.26 && Math.sin((u + s.flick) * 70) > -0.4
        m.setEnabled(on)
        if (u >= 0 && u < 0.26) {
          m.position.set(l.a.to.x + s.off.x, 7 * l.s, l.a.to.z + s.off.z)
          m.scaling.set(l.s * (i === N - 1 ? 1.6 : 1), l.s, 1)
          const mm = m.material as StandardMaterial
          Color3.LerpToRef(WHITE, l.pal[3], seg(u, 0.05, 0.26), mm.emissiveColor)
          mm.alpha = 1 - seg(u, 0.12, 0.26)
        }
        if (u >= 0 && struck <= i) {
          struck = i + 1
          if (i === 0) hooks.sound?.("trovao")
          sparks.color1 = c4(l.pal[4], 1)
          sparks.color2 = c4(l.pal[3], 1)
          sparks.colorDead = c4(l.pal[2], 0)
          sparks.emitter = new Vector3(l.a.to.x + s.off.x, 0.3, l.a.to.z + s.off.z)
          sparks.manualEmitCount = kit.n((i === N - 1 ? 28 : 12) * l.s)
          hooks.shake?.((i === N - 1 ? 0.45 : 0.22) * l.s)
          if (i === N - 1) {
            scorch.place(l.a.to, rnd() * 6, 3.4 * l.s)
            smoke.emitter = l.a.to.clone()
            smoke.manualEmitCount = kit.n(14 * l.s)
            hooks.hitStop?.(0.08)
          }
        }
      })
      const last = spec[N - 1].at
      const fu = t - last
      flash.setEnabled(fu >= 0 && fu < 0.2)
      if (fu >= 0 && fu < 0.2) {
        flash.position.set(l.a.to.x, 1.2, l.a.to.z)
        flash.scaling.setAll(6 * l.s * (1 - fu * 2))
        Color3.LerpToRef(WHITE, l.pal[3], fu * 5, flashMat.emissiveColor)
        flashMat.alpha = 1 - fu * 5
      }
      if (scorch.dark.isEnabled()) scorch.set(1 - seg(t, last + 0.15, last + 0.6), 1 - seg(t, 1.1, 1.7), l.pal[4], l.pal[1])
    },
    hide() {
      for (const m of bolts) m.setEnabled(false)
      flash.setEnabled(false)
      scorch.hide()
    },
  }
}

// 5 ── gêiser de vapor + engrenagens ──────────────────────────────────────
function geyser(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const gearTex = kit.tex("ef-gear", 128, 128, (g, s) => gearDraw(g, s))
  const gearMat = kit.mat("ef-gear-m", gearTex, "alpha")
  gearMat.disableDepthWrite = false
  const gears = Array.from({ length: 4 }, (_, i) => kit.mesh(CreatePlane(`ef-gear-${i}`, { size: 1 }, kit.scene), gearMat))
  const ring = kit.mesh(CreateGround("ef-gey-ring", { width: 1, height: 1 }, kit.scene), kit.mat("ef-gey-ring-m", tx.ring, "add"), 0)
  const steam = kit.ps("ef-steam", 90, tx.puff, false)
  steam.minLifeTime = 0.7
  steam.maxLifeTime = 1.2
  steam.minEmitPower = 9
  steam.maxEmitPower = 15
  steam.gravity = new Vector3(0, -3, 0)
  steam.minSize = steam.maxSize = 1
  steam.addSizeGradient(0, 0.5)
  steam.addSizeGradient(1, 2.4)
  steam.addDragGradient(0, 0.1)
  steam.addDragGradient(1, 0.9)
  steam.addColorGradient(0, new Color4(1, 1, 1, 0))
  steam.addColorGradient(0.08, new Color4(1, 1, 1, 0.85))
  steam.addColorGradient(1, new Color4(0.85, 0.87, 0.9, 0))
  steam.minAngularSpeed = -1
  steam.maxAngularSpeed = 1
  steam.maxInitialRotation = Math.PI * 2
  steam.createBoxEmitter(new Vector3(-0.22, 1, -0.22), new Vector3(0.22, 1, 0.22), new Vector3(-0.35, 0, -0.35), new Vector3(0.35, 0.2, 0.35))
  const weld = sparksOf(kit, "ef-weld", tx.chip, 90)
  weld.gravity = new Vector3(0, -12, 0)
  weld.minLifeTime = 0.5
  weld.maxLifeTime = 1
  weld.color1 = new Color4(1, 0.95, 0.7, 1)
  weld.color2 = new Color4(1, 0.6, 0.15, 1)
  weld.colorDead = new Color4(1, 0.3, 0, 0)
  weld.direction1 = new Vector3(-1, 2, -1)
  weld.direction2 = new Vector3(1, 3, 1)
  weld.createBoxEmitter(new Vector3(-1, 2, -1), new Vector3(1, 3, 1), new Vector3(-0.2, 0, -0.2), new Vector3(0.2, 0.2, 0.2))
  const spec = Array.from({ length: 4 }, () => ({ v: new Vector3(), spin: 0, size: 1 }))
  let blown = false
  let puffs = 0
  return {
    life: 1.9,
    play(l) {
      blown = false
      puffs = 0
      for (const m of [...gears, ring]) m.setEnabled(false)
    },
    step(l, dt) {
      const t = l.t
      // pré: o chão chia (anel) e solta 2 sopros; depois a coluna sobe
      const ru = seg(t, 0, 0.5)
      ring.setEnabled(ru < 1)
      if (ru < 1) {
        ring.position.set(l.a.to.x, 0.04, l.a.to.z)
        ring.scaling.setAll(l.s * (1 + 2.4 * easeOut(ru)))
        const rm = ring.material as StandardMaterial
        rm.emissiveColor.copyFrom(l.pal[3])
        rm.alpha = 1 - ru
      }
      if (t > 0.04 && puffs === 0) {
        puffs = 1
        hooks.sound?.("vapor")
        steam.emitter = l.a.to.clone()
        steam.manualEmitCount = kit.n(6)
      }
      if (t > 0.22 && !blown) {
        blown = true
        steam.emitter = l.a.to.clone()
        steam.manualEmitCount = kit.n(55 * l.s)
        weld.emitter = l.a.to.add(new Vector3(0, 1.5, 0))
        weld.manualEmitCount = kit.n(60 * l.s)
        gears.forEach((m, i) => {
          const a = (i / gears.length) * Math.PI * 2 + rnd()
          spec[i].v.set(Math.sin(a) * (1.5 + rnd() * 1.5), 7 + rnd() * 4, Math.cos(a) * (1.5 + rnd() * 1.5))
          spec[i].spin = (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 6)
          spec[i].size = (0.5 + rnd() * 0.5) * l.s
          m.position.set(l.a.to.x, 0.6, l.a.to.z)
          m.rotation.set(rnd() * 3, rnd() * 3, 0)
          m.setEnabled(true)
        })
        gearMat.emissiveColor.copyFrom(Color3.Lerp(l.pal[3], WHITE, 0.3))
        hooks.sound?.("engrenagem", 0.8)
        hooks.shake?.(0.4 * l.s)
        hooks.hitStop?.(0.06)
      }
      if (blown) {
        gears.forEach((m, i) => {
          const s = spec[i]
          s.v.y -= 16 * dt
          m.position.addInPlace(s.v.scale(dt))
          m.rotation.z += s.spin * dt
          m.rotation.x += s.spin * 0.3 * dt
          m.scaling.setAll(s.size)
          if (m.position.y < -0.5) m.setEnabled(false)
        })
        gearMat.alpha = 1 - seg(t, 1.4, 1.85)
      }
    },
    hide() {
      for (const m of [...gears, ring]) m.setEnabled(false)
    },
  }
}

// 6 ── erupção ────────────────────────────────────────────────────────────
function eruption(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const magmaTex = kit.tex("ef-magma", 64, 128, magmaDraw)
  magmaTex.wrapU = Texture.WRAP_ADDRESSMODE
  const colMat = kit.mat("ef-col-m", magmaTex, "add")
  const col = kit.mesh(CreateCylinder("ef-col", { height: 1, diameterTop: 1.1, diameterBottom: 0.75, tessellation: 12, cap: Mesh.NO_CAP }, kit.scene), colMat)
  col.setPivotPoint(new Vector3(0, -0.5, 0))
  const coreMat = kit.mat("ef-col-core", magmaTex, "add")
  const core = kit.mesh(CreateCylinder("ef-col-c", { height: 1, diameterTop: 0.55, diameterBottom: 0.4, tessellation: 10, cap: Mesh.NO_CAP }, kit.scene), coreMat)
  core.setPivotPoint(new Vector3(0, -0.5, 0))
  const pool = decal(kit, "ef-pool", tx.crackStar, 1, 1)
  const embers = kit.ps("ef-embers", 90, tx.glow, true)
  embers.minSize = 0.06
  embers.maxSize = 0.16
  embers.minLifeTime = 0.8
  embers.maxLifeTime = 1.5
  embers.minEmitPower = 3
  embers.maxEmitPower = 8
  embers.gravity = new Vector3(0, 1.2, 0)
  embers.createCylinderEmitter(0.6, 0.2, 0.4, 0.2)
  const bombs = kit.ps("ef-bombs", 40, tx.glow, false)
  bombs.minSize = 0.2
  bombs.maxSize = 0.4
  bombs.minLifeTime = 0.9
  bombs.maxLifeTime = 1.3
  bombs.minEmitPower = 7
  bombs.maxEmitPower = 12
  bombs.gravity = new Vector3(0, -15, 0)
  bombs.direction1 = new Vector3(-0.6, 2, -0.6)
  bombs.direction2 = new Vector3(0.6, 2.6, 0.6)
  bombs.color1 = new Color4(1, 0.55, 0.15, 1)
  bombs.color2 = new Color4(0.85, 0.2, 0.05, 1)
  bombs.colorDead = new Color4(0.15, 0.05, 0.03, 1)
  const smoke = dustOf(kit, "ef-erupt-smoke", tx.puff, 40, new Color3(0.2, 0.16, 0.15))
  smoke.gravity = new Vector3(0, 3, 0)
  smoke.minScaleX = smoke.minScaleY = 1.4
  smoke.maxScaleX = smoke.maxScaleY = 2.2
  let blown = false
  let clock = 0
  return {
    life: 1.9,
    play(l) {
      blown = false
      for (const m of [col, core]) m.setEnabled(false)
      pool.hide()
    },
    step(l, dt) {
      const t = l.t
      clock += dt
      // pré: o chão incandesce e racha embaixo do alvo
      if (t > 0 && !pool.dark.isEnabled()) pool.place(l.a.to, rnd() * 6, 3 * l.s)
      pool.set(t < 0.25 ? seg(t, 0, 0.25) : 1 - seg(t, 0.9, 1.4), 1 - seg(t, 1.3, 1.9), l.pal[3], l.pal[1])
      const up = seg(t, 0.25, 0.42)
      const down = seg(t, 0.95, 1.45)
      const on = up > 0 && down < 1
      for (const m of [col, core]) {
        m.setEnabled(on)
        // pivô na base: a base no chão com y = 0,5
        m.position.set(l.a.to.x, 0.5, l.a.to.z)
      }
      if (on) {
        const h = 9 * l.s * easeOut(up) * (1 - down * 0.4)
        col.scaling.set(l.s * (1.4 - down * 0.9), h, l.s * (1.4 - down * 0.9))
        core.scaling.set(l.s * (1.2 - down), h * 1.05, l.s * (1.2 - down))
        magmaTex.vOffset = -clock * 1.8
        colMat.emissiveColor.copyFrom(l.pal[2])
        colMat.alpha = 1 - down
        Color3.LerpToRef(l.pal[4], l.pal[3], down, coreMat.emissiveColor)
        coreMat.alpha = 1 - down
      }
      if (up > 0 && !blown) {
        blown = true
        embers.color1 = c4(l.pal[4], 1)
        embers.color2 = c4(l.pal[3], 1)
        embers.colorDead = c4(l.pal[1], 0)
        embers.emitter = l.a.to.clone()
        embers.manualEmitCount = kit.n(70 * l.s)
        bombs.emitter = l.a.to.add(new Vector3(0, 1, 0))
        bombs.manualEmitCount = kit.n(18 * l.s)
        smoke.emitter = l.a.to.add(new Vector3(0, 0.5, 0))
        smoke.manualEmitCount = kit.n(18 * l.s)
        hooks.sound?.("erupcao")
        hooks.shake?.(0.55 * l.s)
        hooks.hitStop?.(0.08)
      }
    },
    hide() {
      for (const m of [col, core]) m.setEnabled(false)
      pool.hide()
    },
  }
}

// 7 ── laser prisma ───────────────────────────────────────────────────────
function prism(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const beamTex = kit.tex("ef-rainbow", 128, 32, rainbowDraw)
  beamTex.wrapU = Texture.WRAP_ADDRESSMODE
  // duas faixas cruzadas ao longo do feixe (lê de qualquer lado)
  const beams = [0, 1].map((i) => {
    const m = kit.mesh(CreatePlane(`ef-beam-${i}`, { width: 1, height: 1 }, kit.scene), kit.mat(`ef-beam-m${i}`, beamTex, "add"))
    return m
  })
  const muzzleMat = kit.mat("ef-muzzle", tx.glow, "add")
  const muzzle = kit.mesh(CreatePlane("ef-muzzle", { size: 1 }, kit.scene), muzzleMat)
  muzzle.billboardMode = Mesh.BILLBOARDMODE_ALL
  const ringMat = kit.mat("ef-prism-ring", tx.ring, "add")
  const ring = kit.mesh(CreatePlane("ef-prism-ring", { size: 1 }, kit.scene), ringMat)
  ring.billboardMode = Mesh.BILLBOARDMODE_ALL
  const glass = kit.ps("ef-glass", 90, tx.chip, true)
  glass.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED
  glass.minSize = 0.07
  glass.maxSize = 0.14
  glass.minScaleY = 1.5
  glass.maxScaleY = 3
  glass.minLifeTime = 0.5
  glass.maxLifeTime = 0.9
  glass.minEmitPower = 5
  glass.maxEmitPower = 11
  glass.gravity = new Vector3(0, -9, 0)
  glass.createSphereEmitter(0.4, 1)
  // cada caco nasce de uma cor do arco-íris
  glass.addColorGradient(0, new Color4(1, 0.3, 0.4, 1), new Color4(0.3, 0.6, 1, 1))
  glass.addColorGradient(0.5, new Color4(1, 0.95, 0.3, 1), new Color4(0.4, 1, 0.5, 1))
  glass.addColorGradient(1, new Color4(0.8, 0.4, 1, 0), new Color4(0.3, 1, 1, 0))
  let clock = 0
  let hit = false
  const a0 = new Vector3()
  const b0 = new Vector3()
  return {
    life: 1.3,
    play(l) {
      hooks.sound?.("laser")
      hit = false
      for (const m of [...beams, muzzle, ring]) m.setEnabled(false)
    },
    step(l, dt) {
      const t = l.t
      clock += dt
      const hgt = (l.a.height ?? 1.8) * 0.62
      a0.set(l.a.from.x + l.dir.x * 0.6, hgt, l.a.from.z + l.dir.z * 0.6)
      b0.set(l.a.to.x, 1.1, l.a.to.z)
      // antecipação: o ponto de luz junta na frente do peito
      const pre = seg(t, 0, 0.22)
      muzzle.setEnabled(t < 1.05)
      muzzle.position.copyFrom(a0)
      const fire = seg(t, 0.22, 0.3)
      const end = seg(t, 0.8, 1.05)
      muzzle.scaling.setAll(l.s * (0.4 + 1.4 * pre) * (1 + 0.15 * Math.sin(clock * 50)) * (1 - end))
      muzzleMat.emissiveColor.copyFrom(WHITE)
      const len = Vector3.Distance(a0, b0)
      const mid = a0.add(b0).scale(0.5)
      const yaw = Math.atan2(b0.x - a0.x, b0.z - a0.z)
      const pitch = Math.atan2(a0.y - b0.y, Math.hypot(b0.x - a0.x, b0.z - a0.z))
      beams.forEach((m, i) => {
        m.setEnabled(fire > 0 && end < 1)
        if (!m.isEnabled()) return
        // o plano em pé (largura × comprimento): o comprido vai no eixo y do plano, deitado ao longo do feixe
        m.position.copyFrom(mid)
        m.rotation.set(Math.PI / 2 + pitch, yaw, i ? Math.PI / 2 : 0)
        m.scaling.set(l.s * 1.35 * (1 + 0.1 * Math.sin(clock * 40 + i)) * (1 - end * 0.8), len * fire, 1)
        const mm = m.material as StandardMaterial
        ;(mm.diffuseTexture as Texture).uOffset = -clock * 3
        mm.alpha = 1 - end
      })
      if (fire >= 1 && !hit) {
        hit = true
        glass.emitter = b0.clone()
        glass.manualEmitCount = kit.n(55 * l.s)
        hooks.shake?.(0.3 * l.s)
        hooks.hitStop?.(0.05)
      }
      const ru = seg(t, 0.3, 0.75)
      ring.setEnabled(hit && ru < 1)
      if (hit && ru < 1) {
        ring.position.copyFrom(b0)
        ring.scaling.setAll(l.s * (0.6 + 3.2 * easeOut(ru)))
        const hue = (clock * 2) % 1
        Color3.HSVtoRGBToRef(hue * 360, 0.7, 1, ringMat.emissiveColor)
        ringMat.alpha = 1 - ru
        // cacos saindo enquanto o feixe bate
        if (end < 0.1 && Math.floor(clock * 30) % 3 === 0) {
          glass.emitter = b0.clone()
          glass.manualEmitCount = kit.n(4)
        }
      }
    },
    hide() {
      for (const m of [...beams, muzzle, ring]) m.setEnabled(false)
    },
  }
}

// 8 ── onda de guerra ─────────────────────────────────────────────────────
function warwave(kit: Kit, tx: Tex, hooks: PieceHooks): Piece {
  const N = 6
  const bannerTex = kit.tex("ef-banner", 64, 128, bannerDraw)
  const banners = Array.from({ length: N }, (_, i) => {
    const m = kit.mesh(CreatePlane(`ef-banner-${i}`, { width: 1, height: 2 }, kit.scene), kit.mat(`ef-banner-m${i}`, bannerTex, "add"))
    m.setPivotPoint(new Vector3(0, -1, 0))
    return m
  })
  const rings = [0, 1].map((i) => kit.mesh(CreateGround(`ef-war-ring-${i}`, { width: 1, height: 1 }, kit.scene), kit.mat(`ef-war-ring-m${i}`, tx.ring, "add"), 0))
  const slam = decal(kit, "ef-war-slam", tx.crackStar, 1, 1)
  const dust = dustOf(kit, "ef-war-dust", tx.puff, 60)
  dust.minEmitPower = 4
  dust.maxEmitPower = 7
  const embers = sparksOf(kit, "ef-war-sparks", tx.chip, 60)
  embers.gravity = new Vector3(0, 2, 0)
  const spec = Array.from({ length: N }, () => ({ yaw: 0, at: 0 }))
  let slammed = false
  return {
    life: 1.7,
    play(l) {
      slammed = false
      spec.forEach((s, i) => {
        s.yaw = yawOf(l) + ((i / (N - 1)) - 0.5) * 2.2
        s.at = 0.05 + Math.abs(i - (N - 1) / 2) * 0.03
      })
      for (const m of [...banners, ...rings]) m.setEnabled(false)
      slam.hide()
    },
    step(l) {
      const t = l.t
      // estandartes de luz se erguem em leque atrás do alvo, tremulando, e rasgam para cima
      banners.forEach((m, i) => {
        const s = spec[i]
        const up = seg(t, s.at, s.at + 0.2)
        const off = seg(t, 0.85, 1.3)
        m.setEnabled(up > 0 && off < 1)
        if (!m.isEnabled()) return
        const r = 2.2 * l.s
        m.position.set(l.a.from.x + Math.sin(s.yaw) * r, 0, l.a.from.z + Math.cos(s.yaw) * r)
        m.rotation.set(0, s.yaw, Math.sin(t * 9 + i) * 0.06)
        m.scaling.set(l.s * 1.1, l.s * (1.4 * easeOut(up) + off * 0.8), 1)
        const mm = m.material as StandardMaterial
        Color3.LerpToRef(l.pal[4], l.pal[2], seg(t, 0.2, 0.8), mm.emissiveColor)
        mm.alpha = (1 - off) * 0.95
      })
      // o golpe no chão: anel duplo de choque que corre para fora até passar o alvo
      if (t > 0.18 && !slammed) {
        slammed = true
        hooks.sound?.("guerra")
        slam.place(l.a.from.add(l.dir.scale(1)), rnd() * 6, 3.2 * l.s)
        dust.emitter = l.a.from.clone()
        dust.manualEmitCount = kit.n(34 * l.s)
        embers.color1 = c4(l.pal[4], 1)
        embers.color2 = c4(l.pal[3], 1)
        embers.colorDead = c4(l.pal[2], 0)
        embers.emitter = l.a.to.add(new Vector3(0, 0.8, 0))
        embers.manualEmitCount = kit.n(30 * l.s)
        hooks.shake?.(0.5 * l.s)
        hooks.hitStop?.(0.08)
      }
      if (slammed) slam.set(1 - seg(t, 0.4, 0.8), 1 - seg(t, 1.1, 1.65), l.pal[3], l.pal[1])
      rings.forEach((m, i) => {
        const u = seg(t, 0.18 + i * 0.1, 0.75 + i * 0.1)
        m.setEnabled(u > 0 && u < 1)
        if (!m.isEnabled()) return
        m.position.set(l.a.from.x, 0.05 + i * 0.01, l.a.from.z)
        m.scaling.setAll((1 + (l.dist + 3) * 2 * easeOut(u)) * (i ? 0.85 : 1))
        const mm = m.material as StandardMaterial
        Color3.LerpToRef(l.pal[4], l.pal[1], u, mm.emissiveColor)
        mm.alpha = 1 - u
      })
    },
    hide() {
      for (const m of [...banners, ...rings]) m.setEnabled(false)
      slam.hide()
    },
  }
}

interface Tex {
  glow: Texture
  chip: Texture
  puff: Texture
  ring: Texture
  crackStar: Texture
  frost: Texture
}

const PIECES: Record<ElementPiece, (kit: Kit, tx: Tex, hooks: PieceHooks) => Piece> = { quake, icicles, roots, thunder, geyser, eruption, prism, warwave }

function buildPiece(scene: Scene, k: number, kind: ElementPiece, hooks: PieceHooks): FxEffect<PieceArgs> {
  const born = growMark(scene)
  const kit = kitOf(scene, k)
  const tx: Tex = {
    glow: kit.tex("ef-glow", 64, 64, glowDraw),
    chip: kit.tex("ef-chip", 8, 8, chipDraw),
    puff: kit.tex("ef-puff", 64, 64, (g, s) => puffDraw(g, s)),
    ring: kit.tex("ef-ring", 128, 128, (g, s) => ringDraw(g, s)),
    crackStar: kit.tex("ef-crackstar", 256, 256, (g, s) => crackStarDraw(g, s)),
    frost: kit.tex("ef-frost", 256, 256, (g, s) => frostDraw(g, s)),
  }
  const piece = PIECES[kind](kit, tx, hooks)
  for (const p of kit.sys) p.start()
  let live: Live | null = null
  const own = growOwn(scene, born)
  return {
    play(a) {
      growApply(own, a.grow ?? 1)
      const d = a.to.subtract(a.from)
      d.y = 0
      const dist = Math.max(0.5, d.length())
      const dir = d.scale(1 / dist)
      live = { t: 0, a, dir, side: new Vector3(dir.z, 0, -dir.x), dist, pal: a.pal.map(c3), s: 0.7 + 0.3 * clamp01(a.power) }
      piece.play(live)
    },
    step(dt) {
      if (!live) return kit.sys.some((p) => p.getActiveCount() > 0)
      live.t += dt
      if (live.t >= piece.life) {
        piece.hide()
        live = null
        return kit.sys.some((p) => p.getActiveCount() > 0)
      }
      piece.step(live, dt)
      return true
    },
    stop() {
      piece.hide()
      live = null
      for (const p of kit.sys) p.reset()
    },
    warm() {
      for (const m of kit.meshes) {
        m.setEnabled(true)
        m.material?.forceCompilation(m)
        m.setEnabled(false)
      }
    },
    dispose() {
      for (const p of kit.sys) p.dispose()
      for (const m of kit.meshes) m.dispose()
      for (const m of kit.mats) m.dispose()
      for (const t of kit.texs) t.dispose()
    },
  }
}

export interface ElementFx {
  warm: (kind: ElementPiece) => void
  play: (kind: ElementPiece, a: PieceArgs) => void
}

/** As peças por elemento num palco. Só monta (warm) o que os lutadores da tela usam. */
export function elementFx(stage: FxStage, hooks: PieceHooks = {}): ElementFx {
  const builders = new Map<ElementPiece, FxBuilder<PieceArgs>>()
  const of = (kind: ElementPiece) => {
    let b = builders.get(kind)
    if (!b) {
      b = ({ scene, budget }) => buildPiece(scene, budget.particles, kind, hooks)
      builders.set(kind, b)
    }
    return b
  }
  return {
    warm: (kind) => stage.warm(`element-${kind}`, of(kind)),
    play: (kind, a) => stage.play(`element-${kind}`, of(kind), a),
  }
}
