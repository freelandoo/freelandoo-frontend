// features/meu-mundo/engine/cena-codigo/grama.ts — GRAMA EM TUFOS com vento (02/12, pedido do Alex pelo vídeo de
// referência: "matos, gramas, bem poucos polígonos, bem leve").
//
// Como no vídeo: muitos tufos baixos e simples, não lâmina por lâmina. Um TUFO = 7 lâminas, cada lâmina 1
// triângulo (7 tri). Todos os tufos são UMA malha com instâncias finas (`thinInstance`): 1 chamada de desenho.
//
//  • Só perto da câmera: o chão é dividido em células de 8 m; as células dentro do raio entram no buffer
//    (refeito quando a câmera anda 1,5 m). Na borda do raio o tufo ENCOLHE até sumir (sem "pipocar").
//  • Onde nasce e de que cor: a cena diz (`cena.grama.peso` / `cena.grama.cor`, gravados no `montar`). A cor da
//    instância (atributo `mmCor`) é a do chão naquele ponto — o tufo tem a cor do chão (o pé um pouco mais escuro; sem ponta clara).
//  • Vento no shader (plugin no StandardMaterial): a ponta balança pela altura², em onda que corre pelo mundo.
//  • Mesma luz e névoa do chão (StandardMaterial com cor por vértice, quase sem brilho).
//
// Custo medido na Floresta-1 (02/12): baixo ~1,9 mil tufos (13 mil tri, 0,3 MB na GPU), médio ~5,7 mil (40 mil
// tri, 0,75 MB), alto ~12 mil (84 mil tri, 1,5 MB); 1 chamada. Refazer o buffer ao andar 1,5 m: 0,7 / 1,5 /
// 2,8 ms; célula nova ~0,4 ms (calculada na 1ª vez que entra no raio e guardada; as longe saem do cache).

import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase"
import type { Material } from "@babylonjs/core/Materials/material"
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines"
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer"
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import "@babylonjs/core/Meshes/thinInstanceMesh"
import type { QualityTier } from "../quality"
import type { Cena } from "./kit-cena"

/** De onde a grama sai: uma cena do kit (`Cena`) ou qualquer chão que diga onde nasce, a cor e a altura do chão (o bairro). */
export interface FonteGrama {
  name: string
  grama: Cena["grama"]
  height: (x: number, z: number) => number
}

/** Raio (m) e espaçamento da grade de tufos (m) por nível de qualidade. */
const NIVEL: Record<QualityTier, { r: number; passo: number }> = {
  low: { r: 14, passo: 0.7 },
  mid: { r: 20, passo: 0.55 },
  high: { r: 28, passo: 0.48 },
}
const CEL = 8
const FLOATS = 20 // matriz 16 + cor 4

/** Sorteio estável por ponto. */
function hash(x: number, z: number, k: number) {
  const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453
  return s - Math.floor(s)
}

/** O tufo: 7 lâminas (1 triângulo cada) abertas em leque, altura 1 (a instância escala). */
function tufo(): VertexData {
  const pos: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = []
  const N = 7
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 2) * 0.4
    const off = i === 0 ? 0 : 0.07 + 0.05 * (i % 3)
    const bx = Math.cos(a) * off, bz = Math.sin(a) * off
    // lâmina: base larga perpendicular à direção, ponta inclinada para fora
    const w = 0.05 + 0.015 * (i % 2)
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w
    const h = i === 0 ? 1 : 0.62 + 0.12 * ((i * 5) % 4)
    const lean = i === 0 ? 0.08 : 0.24 + 0.06 * (i % 3)
    const b = pos.length / 3
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean)
    // a COR DO CHÃO (pedido do Alex, 02/12: "da cor do chão, não brancas"): pé um pouco mais escuro, ponta igual ao chão
    // (2ª correção, 02/12: no jogo o tufo, de normal para cima, pega luz cheia e o chão tem o contato assado: ainda lia
    // claro/"branco" — escurecido para 0,62 → 0,86, e a `tinta` da cena tira o azul da luz)
    col.push(0.62, 0.62, 0.62, 1, 0.62, 0.62, 0.62, 1, 0.86, 0.86, 0.86, 1)
    for (let k = 0; k < 3; k++) nor.push(0, 1, 0) // normal para cima: a mesma luz do chão
    idx.push(b, b + 1, b + 2)
  }
  const v = new VertexData()
  v.positions = pos
  v.colors = col
  v.normals = nor
  v.indices = idx
  return v
}

/** Vento e encolhimento na borda do raio, no mundo (depois da matriz da instância). */
class GramaPlugin extends MaterialPluginBase {
  tempo = 0
  raio = 20
  olho: [number, number] = [0, 0]
  forca = 1

  constructor(material: Material) {
    super(material, "MmGrama", 210, { MMGRAMA: false })
    this._enable(true)
  }
  getClassName() {
    return "MmGramaPlugin"
  }
  override isCompatible(lang: ShaderLanguage) {
    return lang === ShaderLanguage.GLSL
  }
  prepareDefines(defines: MaterialDefines) {
    defines["MMGRAMA"] = true
  }
  getUniforms() {
    return {
      ubo: [
        { name: "mmGrTempo", size: 1, type: "float" },
        { name: "mmGrRaio", size: 1, type: "float" },
        { name: "mmGrForca", size: 1, type: "float" },
        { name: "mmGrOlho", size: 2, type: "vec2" },
      ],
      vertex: "uniform float mmGrTempo;\nuniform float mmGrRaio;\nuniform float mmGrForca;\nuniform vec2 mmGrOlho;",
    }
  }
  bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat("mmGrTempo", this.tempo)
    ubo.updateFloat("mmGrRaio", this.raio)
    ubo.updateFloat("mmGrForca", this.forca)
    ubo.updateFloat2("mmGrOlho", this.olho[0], this.olho[1])
  }
  // A COR DO CHÃO de cada tufo vem num atributo próprio da instância (`mmCor`, 04/12), pelo mesmo caminho da
  // matriz: no jogo a cor de instância do Babylon ("color") não chegava ao tufo e a grama saía da cor da tinta
  // (bege na Floresta), enquanto a vitrine pintava certo. Atributo nosso = o tufo sempre tem a cor do chão.
  getAttributes(attributes: string[]) {
    attributes.push("mmCor")
  }
  getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType === "fragment")
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: "varying vec3 vMmCor;",
        CUSTOM_FRAGMENT_UPDATE_DIFFUSE: "diffuseColor.rgb *= vMmCor;",
      }
    if (shaderType !== "vertex") return null
    return {
      CUSTOM_VERTEX_DEFINITIONS: "attribute vec4 mmCor;\nvarying vec3 vMmCor;",
      CUSTOM_VERTEX_MAIN_END: "vMmCor = mmCor.rgb;",
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
        vec3 mmBase = finalWorld[3].xyz;
        float mmH = positionUpdated.y;
        // some na borda do raio: a lâmina desce para o pé do tufo
        float mmS = smoothstep(mmGrRaio, mmGrRaio * 0.72, distance(mmBase.xz, mmGrOlho));
        worldPos.xyz = mmBase + (worldPos.xyz - mmBase) * mmS;
        // vento: rajada que corre pelo mundo + tremida curta; a ponta anda mais (altura²)
        float mmPh = dot(mmBase.xz, vec2(0.13, 0.09));
        float mmG = sin(mmGrTempo * 1.1 - mmPh) * 0.5 + 0.5;
        float mmT = sin(mmGrTempo * 4.3 + mmPh * 7.0) * 0.35;
        float mmB = (0.1 + 0.16 * mmG + 0.05 * mmT) * mmH * (worldPos.y - mmBase.y) * mmGrForca;
        worldPos.xz += vec2(0.8, 0.6) * mmB;
        worldPos.y -= abs(mmB) * 0.25;`,
    }
  }
}

export class Grama {
  readonly mesh: Mesh
  private readonly mat: StandardMaterial
  private readonly plugin: GramaPlugin
  private readonly cel = new Map<string, Float32Array>()
  private buf: Float32Array
  private mBuf = new Float32Array(0)
  private cBuf = new Float32Array(0)
  private cap: number
  private ultimo = { x: 1e9, z: 1e9 }
  private obs: Observer<Scene> | null = null
  private r: number
  private passo: number
  /** Tufos no buffer agora (medida). */
  count = 0

  constructor(
    private readonly scene: Scene,
    private readonly cena: FonteGrama,
    tier: QualityTier,
  ) {
    const n = NIVEL[tier]
    this.r = n.r
    this.passo = n.passo
    this.mesh = new Mesh(`cena-${cena.name}-grama`, scene)
    tufo().applyToMesh(this.mesh, false)
    this.mesh.isPickable = false
    this.mesh.alwaysSelectAsActiveMesh = true // as instâncias cobrem o raio todo; a caixa da malha base é de 1 tufo
    const mat = (this.mat = new StandardMaterial(`cena-${cena.name}-grama`, scene))
    const tn = cena.grama?.tinta ?? [1, 1, 1]
    mat.diffuseColor = new Color3(tn[0], tn[1], tn[2])
    mat.specularColor = new Color3(0, 0, 0)
    mat.backFaceCulling = false
    this.plugin = new GramaPlugin(mat)
    this.plugin.raio = this.r
    this.mesh.material = mat
    this.cap = Math.ceil(((Math.PI * (this.r + CEL * 1.5) ** 2) / (this.passo * this.passo)) * 0.9)
    this.buf = new Float32Array(this.cap * FLOATS)
    this.aplicar(0)
    const t0 = performance.now()
    this.obs = scene.onBeforeRenderObservable.add(() => {
      const cam = scene.activeCamera
      if (!cam) return
      const p = cam.globalPosition
      this.plugin.tempo = (performance.now() - t0) / 1000
      this.plugin.olho = [p.x, p.z]
      if (Math.hypot(p.x - this.ultimo.x, p.z - this.ultimo.z) > 1.5) this.montar(p.x, p.z)
    })
  }

  /** Tufos de uma célula (calculados uma vez): matriz (giro + escala + chão) e cor do chão. */
  private celula(ix: number, iz: number): Float32Array {
    const k = `${ix},${iz}`
    let a = this.cel.get(k)
    if (a) return a
    const G = this.cena.grama!
    const alt = G.altura ?? 0.55
    const out: number[] = []
    const x0 = ix * CEL, z0 = iz * CEL, s = this.passo
    for (let gz = 0; gz < CEL / s; gz++)
      for (let gx = 0; gx < CEL / s; gx++) {
        const x = x0 + (gx + hash(gx + ix * 31, gz, 1)) * s
        const z = z0 + (gz + hash(gx, gz + iz * 31, 2)) * s
        const w = G.peso(x, z)
        if (w <= 0 || hash(x, z, 3) > w) continue
        const y = this.cena.height(x, z)
        const rot = hash(x, z, 4) * Math.PI * 2
        const sc = alt * (0.6 + 0.7 * hash(x, z, 5)) * (0.55 + 0.45 * w)
        const lg = sc * (0.8 + 0.5 * hash(x, z, 6))
        const c = Math.cos(rot), sn = Math.sin(rot)
        const col = G.cor(x, z)
        const v = 0.9 + 0.12 * hash(x, z, 7)
        // matriz coluna (Babylon): giro em y, escala lg (largura) × sc (altura)
        out.push(c * lg, 0, -sn * lg, 0, 0, sc, 0, 0, sn * lg, 0, c * lg, 0, x, y - 0.02, z, 1, col[0] * v, col[1] * v, col[2] * v, 1)
      }
    a = new Float32Array(out)
    this.cel.set(k, a)
    return a
  }

  private montar(cx: number, cz: number) {
    this.ultimo = { x: cx, z: cz }
    const R = this.r + 2
    const i0 = Math.floor((cx - R) / CEL), i1 = Math.floor((cx + R) / CEL)
    const j0 = Math.floor((cz - R) / CEL), j1 = Math.floor((cz + R) / CEL)
    let n = 0
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        // célula inteira fora do raio: pula
        const nx = Math.max(i * CEL, Math.min(cx, (i + 1) * CEL)), nz = Math.max(j * CEL, Math.min(cz, (j + 1) * CEL))
        if (Math.hypot(nx - cx, nz - cz) > R) continue
        const a = this.celula(i, j)
        const m = a.length / FLOATS
        if (n + m > this.cap) this.crescer(n + m)
        this.buf.set(a, n * FLOATS)
        n += m
      }
    this.aplicar(n)
    // cache: as células longe (fora de 3 raios) saem quando passa de 160
    if (this.cel.size > 160)
      for (const k of [...this.cel.keys()]) {
        const [i, j] = k.split(",").map(Number)
        if (Math.hypot((i + 0.5) * CEL - cx, (j + 0.5) * CEL - cz) > this.r * 3) this.cel.delete(k)
      }
  }

  private crescer(min: number) {
    this.cap = Math.ceil(min * 1.3)
    const b = new Float32Array(this.cap * FLOATS)
    b.set(this.buf)
    this.buf = b
  }

  /** Sobe o buffer: matriz e cor em dois buffers do tamanho da capacidade; `thinInstanceCount` = tufos de agora. */
  private aplicar(n: number) {
    this.count = n
    if (this.mBuf.length !== this.cap * 16) {
      this.mBuf = new Float32Array(this.cap * 16)
      this.cBuf = new Float32Array(this.cap * 4)
      this.mesh.thinInstanceSetBuffer("matrix", this.mBuf, 16, false)
      this.mesh.thinInstanceSetBuffer("mmCor", this.cBuf, 4, false)
    }
    const b = this.buf, m = this.mBuf, c = this.cBuf
    for (let i = 0; i < n; i++) {
      const o = i * FLOATS
      for (let k = 0; k < 16; k++) m[i * 16 + k] = b[o + k]
      for (let k = 0; k < 4; k++) c[i * 4 + k] = b[o + 16 + k]
    }
    this.mesh.thinInstanceBufferUpdated("matrix")
    this.mesh.thinInstanceBufferUpdated("mmCor")
    this.mesh.thinInstanceCount = n
    this.mesh.setEnabled(n > 0)
  }

  /** Troca a tinta (multiplica a cor): o bairro tira o azul do luar à noite para o musgo seguir verde. */
  tingir(r: number, g: number, b: number) {
    this.mat.diffuseColor.set(r, g, b)
  }

  /** Triângulos desenhados agora (medida). */
  get tris() {
    return this.count * 7
  }

  dispose() {
    if (this.obs) this.scene.onBeforeRenderObservable.remove(this.obs)
    this.mesh.dispose()
    this.mat.dispose()
  }
}

/** Grama da cena, se a cena tiver (`cena.grama`). */
export function gramaDaCena(scene: Scene, cena: FonteGrama, tier: QualityTier): Grama | null {
  return cena.grama ? new Grama(scene, cena, tier) : null
}
