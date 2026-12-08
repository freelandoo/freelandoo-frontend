// features/meu-mundo/laminas/combat-av/special/opener.ts — o GOLPE DE ABERTURA do Poder Máximo (08/12/2026).
//
// Pedido do Alex (08/12): "tem que sempre ter um golpe antes da aparição" — a Raposa usa a ESTEIRA que joga as
// raposas de choque e só depois invoca; os deuses, os Vampiros e as Raposas ganham o seu golpe antes, "poderes
// como estes" (folha de referência: Fogo, Gelo, Trevas, Eletricidade, Vento, Luz divina, Cura, Escudo, Corte de
// energia). Esta é a BIBLIOTECA reaproveitável: cada elemento = um golpe que sai de quem lança e explode no alvo;
// a cor é a do elemento (a folha) ou a do personagem (`ramp` na receita).
//
// Relógio (o do Máximo, max.ts): parte em L0, chega no alvo em L1, some até END — a aparição sobe DEPOIS de L1
// e bate no contato da regra (0,85 s). Só apresentação: a regra (sim/fight.ts) não muda.

import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Constants } from "@babylonjs/core/Engines/constants"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import type { AvContext } from "../combat-av"
import { arcMesh, boltPoints, BoltRibbon, quadMesh, shardMesh, stripMesh, tubeMesh } from "../geo"
import { Burst } from "../parts"
import { Kit, type Ramp } from "../family/fx"
import { drawSigil } from "./sigils"

export type OpenerId = "foxes" | "fire" | "ice" | "dark" | "elec" | "wind" | "holy" | "heal" | "shield" | "slash" | "shards" | "beam"

/** Cores da folha de referência (escuro, corpo, núcleo). */
export const ELEMENT_RAMP: Record<OpenerId, Ramp> = {
  foxes: ["#03102a", "#3fb4ff", "#f2fbff"],
  fire: ["#2a0602", "#ff5a10", "#fff1b0"],
  ice: ["#04142e", "#59c8ff", "#effbff"],
  dark: ["#12021e", "#9a3dff", "#f3dcff"],
  elec: ["#1a1400", "#ffd23a", "#fffbe6"],
  wind: ["#021a0c", "#2bff8a", "#e8fff0"],
  holy: ["#2a1800", "#ffc23a", "#fffbe0"],
  heal: ["#03200a", "#6dff4a", "#f4ffe8"],
  shield: ["#020c2e", "#3a8cff", "#eaf4ff"],
  slash: ["#24021e", "#ff3ad2", "#ffe6fb"],
  shards: ["#1a0f08", "#ff7a2a", "#ffe0b0"],
  beam: ["#140a2e", "#8a5cff", "#f2ecff"],
}

export interface OpenerSpec {
  id: OpenerId
  /** Cor própria (sem = a do elemento). */
  ramp?: Ramp
}

/** Marcos do relógio do Máximo. */
export const OPEN_T = { L0: 0.04, L1: 0.42, END: 0.86 }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (u: number) => u * u * (3 - 2 * u)
const easeOut = (u: number) => 1 - (1 - u) * (1 - u)
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))

/** Raposa saltando, de perfil, olhando para +x (branco no preto: o shader usa o canal r). */
function foxTex(k: Kit, px: number) {
  const W = px * 2
  const H = px
  const dt = new DynamicTexture(`${k.root.name}-fox-tex`, { width: W, height: H }, k.ctx.scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, W, H)
  const s = H / 256
  g.save()
  g.scale(s, s)
  const E = (x: number, y: number, rx: number, ry: number, r: number) => {
    g.beginPath()
    g.ellipse(x, y, rx, ry, r, 0, Math.PI * 2)
    g.fill()
  }
  const L = (p: number[], w: number) => {
    g.lineWidth = w
    g.beginPath()
    g.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    g.stroke()
  }
  const tri = (p: number[]) => {
    g.beginPath()
    g.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    g.closePath()
    g.fill()
  }
  const fox = () => {
    g.lineCap = "round"
    g.lineJoin = "round"
    // rabo cheio, para trás e para cima
    E(165, 116, 46, 20, -0.35)
    E(118, 96, 52, 27, -0.42)
    E(70, 74, 46, 25, -0.36)
    E(34, 62, 24, 15, -0.2)
    // corpo, peito, cabeça, focinho e orelhas
    E(255, 128, 90, 32, -0.1)
    E(330, 110, 40, 32, -0.55)
    E(380, 84, 29, 23, -0.15)
    tri([392, 70, 452, 92, 446, 100, 394, 104])
    tri([358, 72, 362, 22, 384, 62])
    tri([380, 64, 398, 22, 404, 72])
    // patas da frente esticadas à frente, as de trás para trás (salto)
    L([335, 128, 378, 154, 424, 164], 14)
    L([320, 136, 352, 168, 396, 186], 12)
    L([205, 142, 165, 174, 116, 194], 16)
    L([190, 132, 142, 150, 98, 160], 13)
  }
  // halo branco por fora (vira o núcleo claro da rampa), corpo médio (a cor do choque), olho e costas claros
  g.fillStyle = "#fff"
  g.strokeStyle = "#fff"
  g.shadowColor = "#fff"
  g.shadowBlur = 16
  fox()
  fox()
  g.shadowBlur = 0
  g.save()
  g.translate(256, 128)
  g.scale(0.965, 0.93)
  g.translate(-256, -128)
  g.fillStyle = "#8c8c8c"
  g.strokeStyle = "#8c8c8c"
  fox()
  g.restore()
  g.fillStyle = "#fff"
  E(388, 80, 4, 3, 0)
  g.strokeStyle = "rgba(255,255,255,0.7)"
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(180, 112)
  g.bezierCurveTo(250, 96, 310, 96, 350, 80)
  g.stroke()
  g.restore()
  dt.update(false)
  k.texs.push(dt)
  return dt
}

function sigilTex(k: Kit, px: number) {
  const dt = new DynamicTexture(`${k.root.name}-op-sigil`, { width: px, height: px }, k.ctx.scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.strokeStyle = "#fff"
  g.fillStyle = "#fff"
  g.lineCap = "round"
  g.lineJoin = "round"
  drawSigil(g, px, "pentagram")
  dt.update(false)
  k.texs.push(dt)
  return dt
}

/** Brilho macio (quase gaussiano): núcleo branco que vira a cor e some na borda — clarão, poça de luz no chão. */
function glowTex(k: Kit, px: number) {
  const dt = new DynamicTexture(`${k.root.name}-op-glow`, { width: px, height: px }, k.ctx.scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  const c = px / 2
  const gr = g.createRadialGradient(c, c, 0, c, c, c)
  const stops: [number, string][] = [[0, "#fff"], [0.08, "#f4f4f4"], [0.2, "#b0b0b0"], [0.38, "#5e5e5e"], [0.6, "#262626"], [0.82, "#0b0b0b"], [1, "#000"]]
  for (const [o, col] of stops) gr.addColorStop(o, col)
  g.fillStyle = gr
  g.fillRect(0, 0, px, px)
  dt.update(false)
  k.texs.push(dt)
  return dt
}

/** Estrela de brilho: 4 raios longos e finos + 4 curtos nas diagonais, núcleo redondo (a "piscada" da luz). */
function starTex(k: Kit, px: number) {
  const dt = new DynamicTexture(`${k.root.name}-op-star`, { width: px, height: px }, k.ctx.scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.globalCompositeOperation = "lighter"
  const c = px / 2
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0
    const len = c * (long ? 0.98 : 0.5)
    const w = px * (long ? 0.02 : 0.013)
    g.save()
    g.translate(c, c)
    g.rotate((i * Math.PI) / 4)
    const lg = g.createLinearGradient(0, 0, len, 0)
    lg.addColorStop(0, "#fff")
    lg.addColorStop(0.3, "#909090")
    lg.addColorStop(1, "#000")
    g.fillStyle = lg
    g.beginPath()
    g.moveTo(0, -w)
    g.lineTo(len, 0)
    g.lineTo(0, w)
    g.closePath()
    g.fill()
    g.restore()
  }
  const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.32)
  gr.addColorStop(0, "#fff")
  gr.addColorStop(0.35, "#7a7a7a")
  gr.addColorStop(1, "#000")
  g.fillStyle = gr
  g.fillRect(0, 0, px, px)
  dt.update(false)
  k.texs.push(dt)
  return dt
}

/** Sobe passando um pouco do ponto e assenta (espinho brotando com força). */
const backOut = (u: number) => {
  const c = 1.9
  const v = u - 1
  return 1 + (c + 1) * v * v * v + c * v * v
}
/** Acaso fixo por índice (cada espinho tem o seu tamanho e inclinação, igual em toda luta). */
const hr = (i: number, j: number) => {
  const x = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453
  return x - Math.floor(x)
}

export interface Opener {
  /** Quem lança (pés) e onde cai (pés do alvo); H = altura do corpo. */
  start(from: Vector3, to: Vector3, H: number): void
  /** Um quadro no relógio do Máximo; true enquanto aparece. */
  update(t: number, dt: number): boolean
  hide(): void
}

/**
 * Monta o golpe de abertura no Kit do Máximo (as malhas morrem com ele). As peças nascem uma vez; o
 * `start` só posiciona e o `update` anima.
 */
export function makeOpener(k: Kit, spec: OpenerSpec): Opener {
  const ctx: AvContext = k.ctx
  const { scene, tier } = ctx
  const id = spec.id
  const R = spec.ramp ?? ELEMENT_RAMP[id]
  const edge: Ramp = [R[0], R[1], R[1]]
  const N = `${k.root.name}-op`
  const low = tier === "low"
  const show: Mesh[] = []
  const P = <M extends Mesh>(m: M) => {
    show.push(m)
    m.setEnabled(false)
    m.isPickable = false
    return m
  }

  // ── peças comuns a todos ──
  const holder = new TransformNode(`${N}-at`, scene)
  holder.parent = k.root
  // IMPACTO em camadas (pedido 08/12: "brilhos mais bonitos"): núcleo macio que estoura e apaga devagar,
  // estrela de raios finos, anel de choque no ar, poça de luz no chão e brasas que flutuam depois
  const gtex = glowTex(k, low ? 128 : 256)
  const stex = starTex(k, low ? 256 : 512)
  const glow = k.part(P(quadMesh(scene, `${N}-glow`, 1, true)), "plane", R, { tex: gtex, noise: 0, gain: 1.6 }, null)
  const star = k.part(P(quadMesh(scene, `${N}-star`, 1, true)), "plane", R, { tex: stex, noise: 0, gain: 2.4 }, null)
  const shock = k.part(P(quadMesh(scene, `${N}-shock`, 1, true)), "radial", edge, { noise: 0.2, gain: 1.7, ring: 0.045 }, null)
  for (const p of [glow, star, shock]) p.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
  // prova 08/12: no centro do alvo o corpo (opaco) tampava o núcleo e a estrela → desenham por cima, como clarão de lente
  for (const p of [glow, star]) p.m.mat.depthFunction = Constants.ALWAYS
  const pool = k.part(P(quadMesh(scene, `${N}-pool`, 1)), "plane", R, { tex: gtex, noise: 0.25, gain: 1.1 }, null)
  const embers = k.burst(
    new Burst(scene, `${N}-embers`, tier, { tex: gtex, cap: 40, from: R[2], to: R[1], size: [0.07, 0.18], life: [0.6, 1.3], speed: [0.8, 3], gravity: id === "fire" || id === "shards" ? 1.4 : 0.5, up: true }),
  )
  const ring = k.part(P(quadMesh(scene, `${N}-ring`, 1)), "radial", R, { tex: k.tex(id === "fire" || id === "shards" ? "fx_flame" : id === "ice" ? "fx_ice" : id === "dark" ? "zp_vortex" : id === "wind" ? "zp_vortex" : id === "heal" ? "fx_leaf" : id === "shield" ? "fx_hex" : id === "holy" ? "fx_rays" : "zp_bolt"), noise: 0.35, gain: 1.4, ring: 0.06 }, holder)
  ring.mesh.position.y = 0.05
  const sparks = k.burst(
    new Burst(scene, `${N}-sparks`, tier, {
      tex: k.tex(id === "heal" ? "fx_leaf" : "zp_spark"),
      cap: 90,
      from: R[2],
      to: R[1],
      size: [0.06, 0.24],
      life: [0.25, 0.65],
      speed: [4, 12],
      gravity: id === "heal" || id === "holy" ? 2 : -6,
      up: true,
      stretch: id !== "heal",
    }),
  )

  // ── viajantes e explosões, por elemento ──
  // orbe (fogo, trevas, escudo, cura): bola com rabo
  const orb = ["fire", "dark", "shield", "heal"].includes(id) ? k.part(P(CreateSphere(`${N}-orb`, { diameter: 1, segments: 16 }, scene)), "shell", R, { tex: k.tex(id === "fire" ? "fx_flame" : id === "dark" ? "fx_smoke" : id === "heal" ? "fx_leaf" : "fx_hex"), scroll: [0.6, -1.2], fresnel: 1.6, gain: 1.5 }, null) : null
  const tail = orb ? k.part(P(stripMesh(scene, `${N}-tail`, 1, 1, 10)), "ribbon", R, { tex: k.tex("zp_wind_streak", true), scroll: [-3, 0], noise: 0.4, taper: 0.6, gain: 1.4 }, null) : null

  // pilar (fogo, luz, vento = tornado)
  const pillar = id === "fire" || id === "holy" || id === "wind" || id === "heal"
    ? k.part(P(tubeMesh(scene, `${N}-pillar`, id === "wind" ? 0.35 : 0.5, id === "wind" ? 1.2 : id === "holy" ? 0.5 : 0.25, 1, 28, 6, id === "wind" ? 4 : id === "heal" ? 3 : 0.6)), "shell", R, { tex: k.tex(id === "fire" ? "fx_flame" : id === "holy" ? "fx_rays" : id === "heal" ? "fx_leaf" : "zp_wind_streak", true), scroll: id === "wind" ? [2.5, -0.6] : [0.2, -2.4], fresnel: 1.2, gain: id === "holy" ? 1.7 : 1.4 }, holder)
    : null
  // luz divina: pentagrama + cinco feixes descendo do céu
  const sigil = id === "holy" ? k.part(P(quadMesh(scene, `${N}-sigil`, 1)), "radial", R, { tex: sigilTex(k, low ? 512 : 1024), noise: 0.1, gain: 2, ring: 0.04 }, holder) : null
  if (sigil) sigil.mesh.position.y = 0.07
  const beams = id === "holy" ? [0, 1, 2, 3, 4].map((i) => k.part(P(tubeMesh(scene, `${N}-beam${i}`, 0.12, 0.12, 1, 12, 1)), "shell", R, { tex: k.tex("fx_rays", true), scroll: [0, -3], fresnel: 0.8, gain: 1.8 }, holder)) : []

  // gelo / lascas: fileira de cristais brotando até o alvo + coroa no alvo
  // 08/12 (2ª): cristal de verdade = casca com Fresnel forte (borda acesa, meio translúcido na cor) + núcleo fino
  // bem claro dentro; brota passando do ponto, pisca na ponta, nasce de uma rachadura acesa no chão e afunda ao sumir
  const nShard = id === "ice" || id === "shards" ? (low ? 8 : 14) : 0
  // prova 08/12: a textura de gelo é clara e somava branco; as rachaduras (escuras com veio) deixam o corpo na cor
  const ctex = nShard ? k.tex("gl_cracks") : null
  const crystal = (name: string, r: number, parent: TransformNode | null) => k.part(P(shardMesh(scene, name, r, 1, 6, 0.05)), "shell", R, { tex: ctex, fresnel: 2, gain: 0.85 }, parent)
  const coreOf = (name: string, r: number, parent: TransformNode | null) => (low ? null : k.part(P(shardMesh(scene, name, r, 1, 4, 0.04)), "shell", R, { tex: ctex, fresnel: 0.9, gain: 1.6 }, parent))
  const shards = Array.from({ length: nShard }, (_, i) => crystal(`${N}-sh${i}`, 0.35, null))
  const shardCores = Array.from({ length: nShard }, (_, i) => coreOf(`${N}-shc${i}`, 0.13, null))
  const nCrown = nShard ? (low ? 7 : 9) : 0
  const crown = Array.from({ length: nCrown }, (_, i) => crystal(`${N}-cr${i}`, 0.45, holder))
  const crownCores = Array.from({ length: nCrown }, (_, i) => coreOf(`${N}-crc${i}`, 0.17, holder))
  const fissure = nShard ? k.part(P(stripMesh(scene, `${N}-fis`, 1, 1, 24)), "ribbon", R, { tex: k.tex("gl_cracks", true), tile: [7, 1], noise: 0.55, taper: 0.12, gain: 1.7 }, null) : null
  const fissureGlow = nShard ? k.part(P(stripMesh(scene, `${N}-fisg`, 1, 1, 16)), "ribbon", edge, { tex: k.tex("zp_wind_streak", true), tile: [2, 1], scroll: [-1.5, 0], noise: 0.4, taper: 0.1, gain: 0.9 }, null) : null
  const twinkle = nShard
    ? k.burst(new Burst(scene, `${N}-tw`, tier, { tex: stex, cap: 30, from: R[2], to: R[1], size: [0.6, 1.3], life: [0.14, 0.3], speed: [0, 0.2], gravity: 0, spin: 2 }))
    : null
  const born = new Array<number>(nShard + nCrown).fill(0)

  // trevas: vórtice de frente para a câmera + casca
  const vortex = id === "dark" ? k.part(P(quadMesh(scene, `${N}-vortex`, 1, true)), "plane", R, { tex: k.tex("zp_vortex"), noise: 0.25, gain: 1.6 }, null) : null
  if (vortex) vortex.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
  const dome = id === "dark" || id === "shield" ? k.part(P(CreateSphere(`${N}-dome`, { diameter: 1, segments: 20 }, scene)), "shell", R, { tex: k.tex(id === "dark" ? "fx_smoke" : "fx_hex"), tile: id === "shield" ? [6, 3] : [1, 1], scroll: [0.3, 0.2], fresnel: id === "shield" ? 2.2 : 1.5, gain: 1.3 }, holder) : null

  // eletricidade, trevas e raposas: raios
  const nBolt = id === "elec" ? 3 : id === "dark" ? 3 : id === "foxes" ? 3 : 0
  const boltPts = Array.from({ length: nBolt }, () => Array.from({ length: 10 }, () => new Vector3()))
  const boltRamp: Ramp = [R[0], R[1], R[2]]
  const bolts = boltPts.map((_, i) => {
    const b = new BoltRibbon(scene, `${N}-bolt${i}`, 10, id === "elec" ? 0.28 : id === "foxes" ? 0.07 : 0.12)
    k.part(P(b.mesh), "ribbon", boltRamp, { tex: k.tex("zp_bolt", true), noise: 0.2, taper: 0.3, gain: 2 }, null)
    return b
  })

  // corte de energia: crescente voando + X no alvo
  const cres = id === "slash" ? k.part(P(arcMesh(scene, `${N}-cres`, 1, 2.4, 0.32, 28, 0)), "ribbon", R, { tex: k.tex("zp_wind_streak", true), scroll: [-2, 0], noise: 0.3, taper: 1.2, gain: 1.8 }, null) : null
  const xs = id === "slash" ? [0, 1].map((i) => k.part(P(arcMesh(scene, `${N}-x${i}`, 1, 2.2, 0.22, 24, 0)), "ribbon", R, { tex: k.tex("zp_wind_streak", true), noise: 0.3, taper: 1.2, gain: 2 }, holder)) : []

  // cura: fitas em espiral subindo
  const spirals = id === "heal" ? [0, 1, 2].map((i) => k.part(P(arcMesh(scene, `${N}-sp${i}`, 1, Math.PI * 1.6, 0.14, 28, 0)), "ribbon", R, { tex: k.tex("zp_wind_streak", true), scroll: [-2, 0], noise: 0.2, taper: 1, gain: 1.7 }, holder)) : []

  // ESTEIRA DAS RAPOSAS: faixa no chão correndo até o alvo + raposas de choque saltando por ela
  const lane = id === "foxes" ? k.part(P(stripMesh(scene, `${N}-lane`, 1, 1, 16)), "ribbon", R, { tex: k.tex("zp_bolt", true), tile: [6, 1], scroll: [-4, 0], noise: 0.35, taper: 0.25, gain: 1.6 }, null) : null
  const laneEdge = id === "foxes" ? k.part(P(stripMesh(scene, `${N}-lane2`, 1, 1, 16)), "ribbon", edge, { tex: k.tex("zp_wind_streak", true), tile: [3, 1], scroll: [-6, 0], noise: 0.5, taper: 0.2, gain: 1.2 }, null) : null
  const nFox = id === "foxes" ? (low ? 4 : 5) : 0
  const ftex = nFox ? foxTex(k, low ? 128 : 256) : null
  const foxes = Array.from({ length: nFox }, (_, i) => k.part(P(quadMesh(scene, `${N}-fox${i}`, 1, true)), "plane", [R[0], R[1], R[2]], { tex: ftex, noise: 0.05, gain: 1.35 }, null))
  const foxHit = Array.from({ length: nFox }, () => false)

  // CANHÃO DE ENERGIA (08/12, Alex: "um canhão de energia saindo da mão dele, bem grosso junto com a aparição"; Brasa
  // e Manopla): feixe GROSSO da mão até o alvo — casca, núcleo claro e espiral por fora — e o clarão na boca da mão
  const beamOn = id === "beam"
  const bRoot = beamOn ? new TransformNode(`${N}-bm`, scene) : null
  if (bRoot) {
    bRoot.parent = k.root
    bRoot.rotationQuaternion = new Quaternion()
  }
  const bShell = bRoot ? k.part(P(tubeMesh(scene, `${N}-bms`, 1, 1, 1, 24, 2)), "shell", R, { tex: k.tex("zp_wind_streak", true), scroll: [0.4, -6], fresnel: 0.5, noise: 0.3, gain: 1.8 }, bRoot) : null
  const bCore = bRoot ? k.part(P(tubeMesh(scene, `${N}-bmc`, 1, 1, 1, 16, 2)), "shell", [R[1], R[2], R[2]], { tex: k.tex("zp_wind_streak", true), scroll: [-0.8, -9], fresnel: 0.05, gain: 3 }, bRoot) : null
  const bSpiral = bRoot && !low ? k.part(P(tubeMesh(scene, `${N}-bmw`, 1, 1, 1, 20, 8, Math.PI * 6)), "shell", edge, { tex: k.tex("zp_wind_streak", true), scroll: [3, -4], fresnel: 2.2, noise: 0.5, gain: 1.2 }, bRoot) : null
  const muzzle = beamOn ? k.part(P(quadMesh(scene, `${N}-bmm`, 1, true)), "plane", R, { tex: gtex, noise: 0, gain: 2 }, null) : null
  if (muzzle) {
    muzzle.mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL
    muzzle.m.mat.depthFunction = Constants.ALWAYS
  }
  const bFrom = new Vector3()
  const bTo = new Vector3()
  const bDir = new Vector3()
  let bPulse = 0

  // ── estado ──
  const from = new Vector3()
  const to = new Vector3()
  const dir = new Vector3(0, 0, 1)
  let dist = 6
  let H = 1.9
  let s = 1
  let yaw = 0
  let live = false
  let hit = false
  const tmp = new Vector3()
  const tmp2 = new Vector3()

  const hideAll = () => {
    for (const m of show) m.setEnabled(false)
  }
  const on = (m: Mesh, v: boolean) => {
    if (m.isEnabled() !== v) m.setEnabled(v)
  }
  // impacto: `p` = força (1 = o golpe chegando; raposa sozinha ≈ 0,45)
  const impAt = new Vector3()
  let imp = -1
  let impP = 1
  let starSpin = 0
  const impact = (at: Vector3, p: number) => {
    // um pouco para o lado de quem bate (o acerto é na frente do corpo, não dentro)
    impAt.set(at.x - dir.x * 0.45 * s, at.y, at.z - dir.z * 0.45 * s)
    imp = 0
    impP = p
    starSpin += 0.7
    sparks.fire(impAt, Math.round(70 * p))
    embers.fire(impAt, Math.round(36 * p))
  }
  const stepImpact = (time: number, dt: number) => {
    if (imp < 0) return
    imp += dt
    const p = impP * s
    // núcleo: incha em 0,07 s e apaga devagar (exponencial, não linear: o olho lê "luz", não "recorte")
    on(glow.mesh, imp < 0.55)
    glow.mesh.position.copyFrom(impAt)
    glow.mesh.scaling.setAll(2.6 * p * (0.5 + 0.5 * easeOut(clamp01(imp / 0.07))))
    glow.m.set(time, 1, Math.exp(-imp * 6.5), 0)
    // estrela: abre girando e some rápido
    const su = clamp01(imp / 0.24)
    on(star.mesh, su < 1)
    star.mesh.position.copyFrom(impAt)
    star.mesh.rotation.z = starSpin + su * 0.5
    star.mesh.scaling.setAll(5.2 * p * (0.55 + 0.65 * easeOut(su)))
    star.m.set(time, 1, (1 - su) * (1 - su), 0)
    // anel de choque no ar: abre e afina
    const ku = clamp01(imp / 0.3)
    on(shock.mesh, ku < 1)
    shock.mesh.position.copyFrom(impAt)
    shock.mesh.scaling.setAll(6.5 * p)
    shock.m.set(time, 0.06 + 0.9 * easeOut(ku), 1 - ku, 0)
    // poça de luz no chão, debaixo do acerto
    on(pool.mesh, imp < 0.8)
    pool.mesh.position.set(impAt.x, 0.04, impAt.z)
    pool.mesh.scaling.setAll(5.5 * p * (0.7 + 0.3 * easeOut(clamp01(imp / 0.1))))
    pool.m.set(time, 1, 0.85 * Math.exp(-imp * 3.6), 0)
    if (imp >= 0.8) imp = -1
  }
  let popped = false
  /** Ponto a u (0..1) do caminho, na altura y. */
  const path = (u: number, y: number, out: Vector3) => out.set(from.x + (to.x - from.x) * u, y, from.z + (to.z - from.z) * u)

  const doHit = () => {
    if (hit) return
    hit = true
    impact(tmp.set(to.x, H * 0.5, to.z), 1)
    ctx.shake(0.6)
  }

  return {
    start(a, b, h) {
      from.set(a.x, 0, a.z)
      to.set(b.x, 0, b.z)
      tmp.copyFrom(to).subtractInPlace(from)
      dist = Math.max(2, tmp.length())
      dir.copyFrom(tmp).scaleInPlace(1 / dist)
      yaw = Math.atan2(dir.x, dir.z)
      H = h
      // prova 08/12: na câmera do jogo a explosão no alvo sumia atrás do escudo 3× → 1,5× (as raposas já estão no tamanho)
      s = Math.max(0.7, h / 1.9) * (id === "foxes" ? 1 : 1.5)
      holder.position.copyFrom(to)
      holder.rotation.y = yaw
      live = true
      hit = false
      imp = -1
      popped = false
      bPulse = 0
      born.fill(0)
      foxHit.fill(false)
      hideAll()
    },
    hide() {
      live = false
      hideAll()
    },
    update(t, dt) {
      if (!live) return false
      const { L0, L1, END } = OPEN_T
      const go = seg(t, L0, L1) // viagem
      const after = seg(t, L1, END) // explosão
      const fade = seg(t, L1 + 0.18, END)
      const time = t

      // clarão do acerto
      stepImpact(time, dt)
      // anel no chão do alvo
      if (t >= L1) {
        on(ring.mesh, after < 1)
        ring.mesh.scaling.setAll((1.2 + 3.4 * easeOut(seg(t, L1, L1 + 0.3))) * s)
        ring.m.set(time, 0.15 + 0.85 * easeOut(seg(t, L1, L1 + 0.3)), 1 - fade, fade * 0.9)
      }

      // ── viagem ──
      if (orb && tail) {
        const flying = t >= L0 && t < L1
        on(orb.mesh, flying)
        on(tail.mesh, flying)
        if (flying) {
          const u = ease(go)
          path(u, H * (0.55 + 0.25 * Math.sin(Math.PI * u)), tmp)
          orb.mesh.position.copyFrom(tmp)
          orb.mesh.scaling.setAll((0.5 + 0.4 * u) * s)
          orb.m.set(time, u, 1, 0)
          const len = Math.max(0.3, dist * Math.min(u, 0.4))
          path(Math.max(0, u - len / dist), tmp.y, tmp2)
          tail.mesh.position.copyFrom(tmp2)
          tail.mesh.rotation.set(0, yaw, 0)
          tail.mesh.scaling.set(0.45 * s, 1, len)
          tail.m.set(time, u, 0.9, 0, 1, 0.9)
        }
        if (t >= L1) doHit()
      }

      if (id === "slash" && cres) {
        const flying = t >= L0 && t < L1
        on(cres.mesh, flying)
        if (flying) {
          const u = easeOut(go)
          path(u * 0.92, H * 0.55, tmp)
          cres.mesh.position.copyFrom(tmp)
          cres.mesh.rotation.set(0, yaw, -0.5)
          cres.mesh.scaling.setAll((0.9 + 0.8 * u) * s)
          cres.m.set(time, u, 1, 0, 1, 0)
        }
        if (t >= L1) doHit()
        xs.forEach((x, i) => {
          on(x.mesh, t >= L1 && t < END)
          const u = easeOut(seg(t, L1 + i * 0.05, L1 + 0.16 + i * 0.05))
          x.mesh.position.set(0, H * 0.55, -0.6 * s)
          x.mesh.rotation.set(Math.PI / 2, 0, i ? 0.8 : -0.8)
          x.mesh.scaling.setAll(1.3 * s)
          x.m.set(time, u, 1 - fade, fade, u, 0.6)
        })
      }

      if (id === "elec" || id === "dark") {
        // raios caindo do alto no alvo (trevas: raios saindo do vórtice)
        bolts.forEach((b, i) => {
          const t0 = (id === "elec" ? L1 - 0.12 : L1 + 0.04) + i * 0.07
          const vis = t >= t0 && t < t0 + 0.22 + (id === "elec" ? 0.1 : 0)
          on(b.mesh, vis)
          if (!vis) return
          const ang = yaw + i * 2.1
          if (id === "elec") {
            tmp.set(to.x + Math.sin(ang) * 0.4 * s, H * 4.5, to.z + Math.cos(ang) * 0.4 * s)
            tmp2.set(to.x + Math.sin(ang + 1) * 0.3 * s, 0, to.z + Math.cos(ang + 1) * 0.3 * s)
          } else {
            tmp.set(to.x, H * 0.7, to.z)
            tmp2.set(to.x + Math.sin(ang) * 1.6 * s, H * (0.2 + 0.4 * ((i * 7) % 3) / 3), to.z + Math.cos(ang) * 1.6 * s)
          }
          boltPoints(tmp, tmp2, 10, 0.35 * s, boltPts[i])
          b.update(boltPts[i], ctx.eye(), 1)
          const mm = b.mesh.material
          if (mm) (mm as unknown as { setFloat(n: string, v: number): void }).setFloat("uAlpha", 1 - seg(t, t0 + 0.1, t0 + 0.3))
        })
        if (id === "elec" && t >= L1 - 0.12) doHit()
      }

      if (vortex && dome) {
        // trevas: o vórtice nasce no alvo, cresce, engole e implode
        const vis = t >= L0 + 0.08 && t < END
        on(vortex.mesh, vis)
        on(dome.mesh, vis)
        if (vis) {
          const grow = easeOut(seg(t, L0 + 0.08, L1))
          const implode = ease(seg(t, L1 + 0.12, END))
          vortex.mesh.position.set(to.x, H * 0.7, to.z)
          vortex.mesh.rotation.z += dt * 5
          vortex.mesh.scaling.setAll((0.3 + 2.4 * grow) * s * (1 - 0.8 * implode))
          vortex.m.set(time, grow, 1 - implode, implode * 0.8)
          dome.mesh.position.set(0, H * 0.7, 0)
          dome.mesh.scaling.setAll((0.2 + 1.8 * grow) * s * (1 - 0.85 * implode))
          dome.m.set(time, grow, 0.9 * (1 - implode), implode)
        }
      }

      if (id === "shield" && dome) {
        // escudo: bolha que prende o alvo, racha e estoura
        const vis = t >= L1 && t < END
        on(dome.mesh, vis)
        if (vis) {
          const g = easeOut(seg(t, L1, L1 + 0.14))
          const pop = seg(t, L1 + 0.3, END)
          dome.mesh.position.set(0, H * 0.55, 0)
          dome.mesh.scaling.setAll((0.6 + 1.9 * g + 1.2 * pop) * s)
          dome.m.set(time, g, 1 - pop, pop)
          if (pop > 0 && !popped) {
            popped = true
            impact(tmp.set(to.x, H * 0.55, to.z), 0.8)
          }
        }
      }

      if (pillar) {
        // fogo/luz: coluna sobe do alvo; vento: o tornado viaja até o alvo e cresce; cura: espiral fina
        const tw = id === "wind"
        const t0 = tw ? L0 : id === "holy" ? L1 - 0.06 : L1
        const vis = t >= t0 && t < END
        on(pillar.mesh, vis)
        if (vis) {
          if (tw) {
            const u = ease(go)
            path(u, 0, tmp)
            pillar.mesh.position.set(tmp.x - to.x, 0, tmp.z - to.z)
            // a peça é filha do alvo (girada pelo yaw): volta ao espaço dela
            const c = Math.cos(-yaw)
            const sn = Math.sin(-yaw)
            const x = pillar.mesh.position.x
            const z = pillar.mesh.position.z
            pillar.mesh.position.set(x * c + z * sn, 0, -x * sn + z * c)
            pillar.mesh.rotation.y += dt * 9
            const big = 1 + 0.8 * easeOut(after)
            pillar.mesh.scaling.set(s * big, H * (1.3 + 0.6 * after), s * big)
            pillar.m.set(time, u, 1 - fade, fade)
            if (t >= L1) doHit()
          } else {
            const u = easeOut(seg(t, t0, t0 + 0.16))
            pillar.mesh.position.set(0, 0, 0)
            pillar.mesh.rotation.y += dt * (id === "heal" ? 4 : 1.5)
            const w = id === "holy" ? 1.4 : id === "heal" ? 1.6 : 1.8
            pillar.mesh.scaling.set(w * s * (1 - 0.4 * fade), H * (id === "holy" ? 5 : 2.6) * u, w * s * (1 - 0.4 * fade))
            pillar.m.set(time, u, 1 - fade, fade)
          }
        }
      }

      if (sigil) {
        const vis = t >= L0 && t < END
        on(sigil.mesh, vis)
        if (vis) {
          const u = easeOut(seg(t, L0, L1 - 0.1))
          sigil.mesh.scaling.setAll(3.6 * s)
          sigil.mesh.rotation.y += dt * 0.6
          sigil.m.gain(2 + (hit ? 1.4 * (1 - seg(t, L1, L1 + 0.25)) : 0))
          sigil.m.set(time, 0.05 + 0.95 * u, 1 - fade, fade * 0.9)
        }
        beams.forEach((b, i) => {
          const t0 = L0 + 0.12 + i * 0.04
          const vis2 = t >= t0 && t < END
          on(b.mesh, vis2)
          if (!vis2) return
          const a = (i / 5) * Math.PI * 2
          const drop = easeOut(seg(t, t0, t0 + 0.14))
          b.mesh.position.set(Math.sin(a) * 1.45 * s, H * 6 * (1 - drop), Math.cos(a) * 1.45 * s)
          b.mesh.scaling.set(s, H * 6, s)
          b.m.set(time, drop, 1 - fade, fade)
        })
        if (t >= L1 - 0.06) doHit()
      }

      if (spirals.length) {
        spirals.forEach((sp, i) => {
          const vis = t >= L1 && t < END
          on(sp.mesh, vis)
          if (!vis) return
          const u = seg(t, L1 + i * 0.05, END)
          sp.mesh.position.set(0, H * (0.1 + 1.6 * easeOut(u)), 0)
          sp.mesh.rotation.set(0.12 * (i - 1), (i * Math.PI * 2) / 3 + t * 7, 0)
          sp.mesh.scaling.setAll((1.4 - 0.7 * u) * s)
          sp.m.set(time, u, 1 - fade, fade * 0.7, Math.min(1, u * 3), 0.7)
        })
      }

      if (shards.length) {
        // cristais brotam um atrás do outro no caminho e se desfazem; a coroa abre no alvo
        // um espinho: brota passando do ponto, clarão de nascença no material, pisca na ponta, afunda ao sumir
        const grow = (i: number, sh: (typeof shards)[number], core: (typeof shardCores)[number], t0: number, life: number, h: number, w: number) => {
          const vis = t >= t0 && t < t0 + life
          on(sh.mesh, vis)
          if (core) on(core.mesh, vis)
          if (!vis) return
          const gu = seg(t, t0, t0 + 0.11)
          const g = backOut(gu)
          const die = seg(t, t0 + life * 0.5, t0 + life)
          sh.mesh.position.y -= h * 0.35 * ease(die)
          sh.mesh.scaling.set(w, Math.max(0.001, h * g), w)
          sh.m.gain(0.85 + 1.4 * (1 - seg(t, t0, t0 + 0.18)))
          sh.m.set(time, gu, 1, die * 0.9)
          if (core) {
            core.mesh.position.copyFrom(sh.mesh.position)
            core.mesh.rotation.copyFrom(sh.mesh.rotation)
            core.mesh.scaling.set(w, Math.max(0.001, h * g * 0.94), w)
            core.m.set(time, gu, 1 - die, die)
          }
          if (born[i] === 0) {
            born[i] = 1
            sh.mesh.computeWorldMatrix(true)
            sparks.fire(sh.mesh.getAbsolutePosition(), 5)
          }
          if (born[i] === 1 && gu >= 1 && twinkle) {
            born[i] = 2
            // ponta do espinho (com a inclinação) = (0, 1, 0) da malha no mundo
            sh.mesh.computeWorldMatrix(true)
            twinkle.fire(Vector3.TransformCoordinatesFromFloatsToRef(0, 1, 0, sh.mesh.getWorldMatrix(), tmp2), 1)
          }
        }
        shards.forEach((sh, i) => {
          const u = (i + 1) / (shards.length + 1)
          const side = (i % 2 ? 1 : -1) * (0.22 + 0.35 * hr(i, 1)) * s
          path(u, 0, tmp)
          sh.mesh.position.set(tmp.x + dir.z * side, 0, tmp.z - dir.x * side)
          // inclina para fora do caminho (leque), cada um com a sua torção
          const lean = (0.2 + 0.3 * hr(i, 2)) * (i % 2 ? -1 : 1)
          sh.mesh.rotation.set(0.15 * (hr(i, 3) - 0.5), yaw + (hr(i, 4) - 0.5) * 0.8, 0)
          sh.mesh.rotation.z = lean
          const w = s * (0.6 + 0.5 * u) * (0.8 + 0.4 * hr(i, 5))
          const h = H * (0.38 + 0.6 * u) * (0.75 + 0.5 * hr(i, 6))
          grow(i, sh, shardCores[i], L0 + (L1 - L0) * u * 0.94, 0.46, h, w)
        })
        crown.forEach((c, i) => {
          const a = (i / crown.length) * Math.PI * 2 + hr(i, 7) * 0.3
          const r = (0.8 + 0.35 * hr(i, 8)) * s
          c.mesh.position.set(Math.sin(a) * r, 0, Math.cos(a) * r)
          // abre para fora do alvo, como uma flor de cristal
          const out = 0.18 + 0.2 * hr(i, 9)
          c.mesh.rotation.set(Math.cos(a) * out, 0, -Math.sin(a) * out)
          const w = s * (0.9 + 0.4 * hr(i, 11))
          const h = H * (0.85 + 0.5 * hr(i, 12))
          grow(nShard + i, c, crownCores[i], L1 + 0.025 * (i % 3), END - L1 - 0.03, h, w)
        })
        if (fissure && fissureGlow) {
          // rachadura acesa no chão: vai na frente dos espinhos, de quem lança até o alvo
          const vis = t >= L0 && t < END
          on(fissure.mesh, vis)
          on(fissureGlow.mesh, vis)
          if (vis) {
            const draw = easeOut(seg(t, L0, L1))
            for (const [p, wd, al] of [[fissure, 0.9, 1], [fissureGlow, 3.4, 0.55]] as const) {
              p.mesh.position.set(from.x + dir.x * 0.5 * s, 0.035, from.z + dir.z * 0.5 * s)
              p.mesh.rotation.set(0, yaw, 0)
              p.mesh.scaling.set(wd * s, 1, Math.max(0.01, (dist - 0.5 * s) * draw))
              p.m.set(time, draw, al * (1 - fade), fade * 0.8)
            }
          }
        }
        if (t >= L1) doHit()
      }

      if (lane && laneEdge) {
        // a esteira: desenha de quem lança até o alvo e corre (textura rolando para a frente)
        const vis = t >= L0 && t < END
        on(lane.mesh, vis)
        on(laneEdge.mesh, vis)
        if (vis) {
          const draw = easeOut(seg(t, L0, L0 + 0.16))
          for (const [p, w] of [[lane, 1.8], [laneEdge, 3]] as const) {
            p.mesh.position.set(from.x + dir.x * 0.4 * s, 0.05, from.z + dir.z * 0.4 * s)
            p.mesh.rotation.set(0, yaw, 0)
            p.mesh.scaling.set(w * s, 1, dist - 0.4 * s)
            p.m.set(time, draw, (p === lane ? 1 : 0.55) * (1 - fade), fade * 0.8, draw, 0)
          }
        }
        // as raposas: saem uma a uma, saltando pela esteira, e estouram em choque no alvo
        // em fila: uma sai a cada ~0,05 s e cruza a esteira em 0,16 s (três no ar, espaçadas)
        const travel = 0.16
        foxes.forEach((f, i) => {
          const t0 = L0 + 0.06 + i * ((L1 - L0 - travel - 0.04) / Math.max(1, foxes.length - 1))
          const u = seg(t, t0, t0 + travel)
          const vis = t >= t0 && u < 1
          on(f.mesh, vis)
          // choque só em uma a cada duas (raio em todas virava uma nuvem branca)
          const bi = i % 2 === 0 ? i / 2 : -1
          const b = bi >= 0 && bi < bolts.length ? bolts[bi] : null
          if (b) on(b.mesh, vis)
          if (u >= 1 && !foxHit[i]) {
            foxHit[i] = true
            impact(tmp.set(to.x, H * 0.45, to.z), 0.45)
            ctx.shake(0.25)
          }
          if (!vis) return
          // três trilhas (esquerda, meio, direita) que fecham no alvo
          const lat = ([-1, 1, 0][i % 3]) * 0.9 * s * (1 - u * 0.85)
          const hop = Math.abs(Math.sin(Math.PI * 2 * u)) * 0.6 * s
          path(u, H * 0.4 + hop, tmp)
          tmp.x += dir.z * lat
          tmp.z -= dir.x * lat
          f.mesh.position.copyFrom(tmp)
          f.mesh.rotation.set(0, Math.atan2(-dir.z, dir.x), (Math.cos(Math.PI * 2 * u) * 0.3) * (Math.sin(Math.PI * 2 * u) > 0 ? 1 : -1))
          const sz = (1.5 + 0.3 * u) * s
          f.mesh.scaling.set(sz * 2, sz, 1)
          f.m.set(time, u, Math.min(1, u * 8), 0)
          if (b && bi >= 0) {
            // o choque estala da raposa até a esteira, atrás dela
            tmp2.set(tmp.x - dir.x * 0.6 * s, 0.05, tmp.z - dir.z * 0.6 * s)
            boltPoints(tmp, tmp2, 10, 0.18 * s, boltPts[bi])
            b.update(boltPts[bi], ctx.eye(), 1)
          }
        })
        if (t >= L1) doHit()
      }

      if (bRoot && bShell && bCore && muzzle) {
        // carga na mão (L0 → B1), o feixe estica até o alvo (B1 → B2), segura grosso enquanto a aparição sobe e afina no fim
        const B1 = L0 + 0.12
        const B2 = B1 + 0.08
        const B3 = 0.7
        const hp = ctx.hand?.()
        if (hp) bFrom.copyFrom(hp)
        else bFrom.set(from.x + dir.x * 0.45 * H, H * 0.6, from.z + dir.z * 0.45 * H)
        bTo.set(to.x, H * 0.45, to.z)
        const W = 0.2 * H
        const out = seg(t, B3, END)
        const vis = t >= L0 && t < END
        on(muzzle.mesh, vis)
        if (vis) {
          muzzle.mesh.position.copyFrom(bFrom)
          muzzle.mesh.scaling.setAll(W * 5 * (0.35 + 0.75 * easeOut(seg(t, L0, B1)) + 0.12 * Math.sin(time * 40)) * (1 - out))
          muzzle.m.set(time, 1, 1 - out, 0)
        }
        const firing = t >= B1 && t < END
        for (const p of [bShell, bCore, bSpiral]) if (p) on(p.mesh, firing)
        if (firing) {
          bDir.copyFrom(bTo).subtractInPlace(bFrom)
          const len = Math.max(0.5, bDir.length())
          bDir.scaleInPlace(1 / len)
          Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, bDir, bRoot.rotationQuaternion!)
          bRoot.position.copyFrom(bFrom)
          const reach = ease(seg(t, B1, B2))
          const thick = (1 - 0.85 * out) * (1 + 0.08 * Math.sin(time * 55))
          bShell.mesh.scaling.set(W * thick, len * reach, W * thick)
          bShell.m.set(time, reach, 1 - out, out * 0.8)
          bCore.mesh.scaling.set(W * 0.5 * thick, len * reach, W * 0.5 * thick)
          bCore.m.set(time, reach, 1 - out, out * 0.6)
          if (bSpiral) {
            bSpiral.mesh.scaling.set(W * 1.3 * thick, len * reach, W * 1.3 * thick)
            bSpiral.m.set(time, reach, 0.9 * (1 - out), out)
          }
          // chegou: explode no alvo e segue estourando enquanto o feixe segura
          if (t >= B2 && !hit) {
            hit = true
            impact(tmp.set(to.x, bTo.y, to.z), 1.1)
            ctx.shake(0.8)
            bPulse = t
          } else if (hit && t < B3 && t - bPulse >= 0.12) {
            bPulse = t
            impact(tmp.set(to.x, bTo.y, to.z), 0.55)
            ctx.shake(0.25)
          }
        }
      }

      if (t >= END) {
        hideAll()
        live = false
        return false
      }
      return true
    },
  }
}

/**
 * Quem tem golpe de abertura no Máximo (08/12): os deuses, os Vampiros e as Raposas (e as linhas de corpo
 * dos dois clãs). Elemento pela personalidade; cor própria onde o elemento puro brigaria com o personagem.
 */
export const OPENERS: Record<string, OpenerSpec> = {
  // Raposas
  raposa: { id: "foxes" }, // a Esteira das Raposas de Choque
  line_manopla: { id: "beam", ramp: ["#0c1a02", "#7dff5a", "#f4ffe8"] }, // 08/12: canhão de energia da mão (verde da caldeira)
  line_bruxa: { id: "heal" },
  // Vampiros
  vampiro: { id: "dark", ramp: ["#1e0204", "#e0182c", "#ffd6d6"] },
  line_brasa: { id: "beam", ramp: ["#16021e", "#b33cff", "#f6e0ff"] }, // 08/12: canhão de energia da mão, roxo
  line_rochedo: { id: "shards", ramp: ["#1a0606", "#d8402a", "#ffd0b8"] },
  // deuses
  aurion: { id: "holy" },
  morkhan: { id: "dark" },
  kragor: { id: "shards" },
  zephyra: { id: "elec" },
  maru: { id: "ice" },
  iris: { id: "shield", ramp: ["#120a2e", "#b07aff", "#f6eeff"] },
  noctis: { id: "slash", ramp: ["#060a24", "#7aa8ff", "#f0f4ff"] },
  aeryn: { id: "wind" },
  varkos: { id: "fire" },
}

/** Nomes do golpe (a ficha mostra; i18n quando entrar na UI). */
export const OPENER_NAMES: Record<OpenerId, string> = {
  foxes: "Esteira das Raposas de Choque",
  fire: "Erupção de Fogo",
  ice: "Trilha de Gelo",
  dark: "Vórtice das Trevas",
  elec: "Raio do Céu",
  wind: "Tornado",
  holy: "Luz Divina",
  heal: "Espiral da Seiva",
  shield: "Prisão de Cristal",
  slash: "Corte de Energia",
  shards: "Trilha de Lascas",
  beam: "Canhão de Energia",
}
