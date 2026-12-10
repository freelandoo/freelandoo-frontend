// features/meu-mundo/engine/center-mobs.ts — monstros das invasões na rua (mm3d-48b).
//
// A sala (centro ou bairro) manda a lista inteira ("mobs": [id, tipo, x, z,
// rumo]) a cada 0,5 s enquanto houver monstro; aqui cada um vira o boneco da
// Arena das Lâminas (laminas/engine/monster-view.ts) e anda suave entre as
// posições. mm3d-57b: SEM portal aos pés (pedido do Alex) — o monstro anda
// solto, de noite, e quem ele encara é perseguido (a sala decide e manda
// "mcatch"); embaixo dele, só uma LUZ roxa no chão. Chegar perto ainda dá "Lutar" (Interactable "monster"); quem
// decide se o monstro sai é a sala.

import type { Scene } from "@babylonjs/core/scene"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder"
import { CreateDisc } from "@babylonjs/core/Meshes/Builders/discBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { MonsterModel } from "../laminas/engine/monster-view"
import type { ShadowCaster } from "./char-shadows"
import { MOB_KINDS, type MobKind } from "../laminas/sim/fight"
import type { Interactable } from "../types"
import { GodFigure } from "./god-view"
import { MobTrack } from "./mob-track"
import type { LookPoint } from "./head-look"
import { godIdOf, type GodId } from "../laminas/sim/fight"

/** Lore v2 N4: o deus solto na rua (a sala manda "gods": [deus, x, z, rumo, modo]). */
interface GodView {
  fig: GodFigure
  x: number
  z: number
  facing: number
  tx: number
  tz: number
  tf: number
  speed: number
  mode: number
  seen: number
}

// 2026-11-03: o Golem de Pedra (`stone`) também anda na rua
type MobKindCity = MobKind
const KINDS = new Set<MobKindCity>(MOB_KINDS)
/** Raio de "Lutar" (m). */
const REACH = 3.4
/** mm3d-60o: altura da placa do nível (um pouco acima da cabeça; o monstro na rua tem o tamanho da luta). */
const LEVEL_Y: Record<MobKindCity, number> = { cavaleiro: 2.7, wolf: 3.1, ciborgue: 3.3, garras: 2.7, brute: 4.7, stone: 4.6 }

/** Placa "Nv. N" em cima do monstro: grafite com a borda roxa da luz dele, sempre virada para a câmera. */
function levelTag(scene: Scene, id: number, level: number) {
  const W = 256
  const H = 96
  const tex = new DynamicTexture(`mm-mob-lv-${id}`, { width: W, height: H }, scene, false)
  tex.hasAlpha = true
  const g = tex.getContext() as unknown as CanvasRenderingContext2D
  g.clearRect(0, 0, W, H)
  const text = `Nv. ${level}`
  g.font = "900 54px system-ui, -apple-system, Segoe UI, sans-serif"
  const w = Math.min(W - 8, g.measureText(text).width + 44)
  const x = (W - w) / 2
  g.fillStyle = "rgba(14,10,22,0.86)"
  g.fillRect(x, 12, w, 72)
  g.strokeStyle = "#B66BFF"
  g.lineWidth = 5
  g.strokeRect(x + 2.5, 14.5, w - 5, 67)
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillStyle = "#000"
  g.fillText(text, W / 2 - 3, 52, W - 30)
  g.fillStyle = "#FFFFFF"
  g.fillText(text, W / 2, 49, W - 30)
  tex.update(true)
  const mat = new StandardMaterial(`mm-mob-lv-mat-${id}`, scene)
  mat.diffuseTexture = tex
  mat.emissiveColor = new Color3(1, 1, 1)
  mat.disableLighting = true
  mat.useAlphaFromDiffuseTexture = true
  mat.backFaceCulling = false
  const plane = CreatePlane(`mm-mob-lv-${id}`, { width: 1.5, height: 0.56 }, scene)
  plane.material = mat
  plane.billboardMode = 7
  plane.isPickable = false
  return {
    mesh: plane,
    level,
    dispose() {
      plane.dispose()
      mat.dispose()
      tex.dispose()
    },
  }
}
type LevelTag = ReturnType<typeof levelTag>

interface View {
  id: number
  kind: MobKindCity
  model: MonsterModel
  glow: Mesh
  tag: LevelTag | null
  /** Lore v2 B5: a posição entre pacotes (velocidade medida, sem andar aos trancos). */
  track: MobTrack
  seen: number
}

export class CenterMobs {
  private readonly views = new Map<number, View>()
  private readonly gods = new Map<GodId, GodView>()
  private godStamp = 0
  private enabled = true
  private time = 0
  private stamp = 0
  private readonly glowMat: StandardMaterial
  private readonly glowTex: DynamicTexture

  constructor(private readonly scene: Scene) {
    // Luz roxa no chão: degradê redondo que some na borda (sem anel, sem peça).
    this.glowTex = new DynamicTexture("mm-mob-glow", { width: 128, height: 128 }, scene, false)
    const g = this.glowTex.getContext() as CanvasRenderingContext2D
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, "rgba(200,130,255,0.75)")
    gr.addColorStop(0.5, "rgba(150,60,255,0.4)")
    gr.addColorStop(1, "rgba(120,40,255,0)")
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
    this.glowTex.hasAlpha = true
    this.glowTex.update()
    this.glowMat = new StandardMaterial("mm-mob-glow", scene)
    this.glowMat.diffuseTexture = this.glowTex
    this.glowMat.useAlphaFromDiffuseTexture = true
    this.glowMat.emissiveColor = new Color3(1, 1, 1)
    this.glowMat.disableLighting = true
    this.glowMat.disableDepthWrite = true
  }

  /** Lista nova da sala: [id, tipo, x, z, rumo, nível]. */
  set(list: unknown) {
    if (!Array.isArray(list)) return
    const stamp = ++this.stamp
    for (const row of list) {
      if (!Array.isArray(row) || row.length < 5) continue
      const [id, kind, x, z, f, lvRaw] = row as [number, string, number, number, number, number?]
      const level = Number.isFinite(lvRaw) && (lvRaw as number) > 0 ? Math.round(lvRaw as number) : 0
      if (!KINDS.has(kind as MobKindCity) || ![id, x, z, f].every(Number.isFinite)) continue
      let v = this.views.get(id)
      if (!v) {
        const model = new MonsterModel(this.scene, kind as MobKindCity)
        const glow = CreateDisc(`mm-mob-glow-${id}`, { radius: 2.4, tessellation: 32 }, this.scene)
        glow.rotation.x = Math.PI / 2
        glow.material = this.glowMat
        glow.isPickable = false
        v = { id, kind: kind as MobKindCity, model, glow, tag: null, track: new MobTrack(performance.now() / 1000, x, z, f), seen: stamp }
        this.views.set(id, v)
      }
      // placa do nível (refeita só se o nível mudar; sala antiga sem nível = sem placa)
      if (level && (!v.tag || v.tag.level !== level)) {
        v.tag?.dispose()
        v.tag = levelTag(this.scene, id, level)
        v.tag.mesh.setEnabled(this.tagsOn)
      }
      v.track.push(performance.now() / 1000, x, z, f)
      v.seen = stamp
    }
    for (const [id, v] of this.views) {
      if (v.seen === stamp) continue
      v.model.dispose()
      v.glow.dispose()
      v.tag?.dispose()
      this.views.delete(id)
    }
  }

  /** N4: lista nova dos deuses soltos nesta sala: [deus, x, z, rumo, modo (0 anda, 1 caça, 2 luta)]. */
  setGods(list: unknown) {
    if (!Array.isArray(list)) return
    const stamp = ++this.godStamp
    for (const row of list) {
      if (!Array.isArray(row) || row.length < 4) continue
      const god = godIdOf(row[0])
      const [x, z, f, mode] = [Number(row[1]), Number(row[2]), Number(row[3]), Number(row[4] ?? 0)]
      if (!god || ![x, z, f].every(Number.isFinite)) continue
      let v = this.gods.get(god)
      if (!v) {
        const fig = new GodFigure(this.scene, god)
        fig.setVisible(this.enabled)
        fig.setTagVisible(this.enabled && this.tagsOn)
        v = { fig, x, z, facing: f, tx: x, tz: z, tf: f, speed: 0, mode, seen: stamp }
        this.gods.set(god, v)
      }
      v.tx = x
      v.tz = z
      v.tf = f
      v.mode = mode
      v.seen = stamp
    }
    for (const [god, v] of this.gods) {
      if (v.seen === stamp) continue
      v.fig.dispose()
      this.gods.delete(god)
    }
  }

  /** N4: deuses na sala agora (para o personagem comentar e para conferência). */
  godsSeen(x: number, z: number) {
    return [...this.gods.entries()].map(([god, v]) => ({ god, mode: v.mode, d: Math.hypot(v.x - x, v.z - z) }))
  }

  update(dt: number) {
    this.time += dt
    for (const v of this.gods.values()) {
      // o deus corre a 4,4 m/s: segue a posição da sala mais de perto que os monstros
      const k = Math.min(1, dt * 6)
      const nx = v.x + (v.tx - v.x) * k
      const nz = v.z + (v.tz - v.z) * k
      v.speed += (Math.hypot(nx - v.x, nz - v.z) / Math.max(dt, 1e-3) - v.speed) * Math.min(1, dt * 6)
      v.x = nx
      v.z = nz
      v.facing += Math.atan2(Math.sin(v.tf - v.facing), Math.cos(v.tf - v.facing)) * k
      v.fig.update(dt, v.x, v.z, v.facing, v.mode === 2 ? 0 : v.speed)
    }
    const now = performance.now() / 1000
    for (const v of this.views.values()) {
      const tr = v.track
      tr.update(now, dt)
      v.model.update(dt, { x: tr.x, y: 0, z: tr.z, facing: tr.facing, state: "chase", t: this.time, warn: 0, speed: tr.speed, calm: true })
      v.glow.position.set(tr.x, 0.05, tr.z)
      v.tag?.mesh.position.set(tr.x, LEVEL_Y[v.kind], tr.z)
      const pulse = 1 + Math.sin(this.time * 2.5 + v.id) * 0.07
      v.glow.scaling.set(pulse, pulse, 1)
    }
  }

  /** Onde cada monstro está agora (para o personagem comentar quem vê: banter.ts). */
  seen(x: number, z: number) {
    return [...this.views.values()].map((v) => ({ id: v.id, kind: v.kind as string, d: Math.hypot(v.track.x - x, v.track.z - z) }))
  }

  /** O monstro mais perto (o guia: "tem um monstro ali, vamos lá"). */
  nearest(x: number, z: number): { id: number; x: number; z: number; d: number } | null {
    let best: { id: number; x: number; z: number; d: number } | null = null
    for (const v of this.views.values()) {
      const d = Math.hypot(v.track.x - x, v.track.z - z)
      if (!best || d < best.d) best = { id: v.id, x: v.track.x, z: v.track.z, d }
    }
    return best
  }

  /** 01/12 (guia): onde está o monstro `id` agora. */
  posOf(id: number): { x: number; z: number } | null {
    const v = this.views.get(id)
    return v ? { x: v.track.x, z: v.track.z } : null
  }

  /** 09/12 (head-look.ts): para onde os personagens olham — a cabeça de cada monstro e deus solto. */
  lookPoints(): LookPoint[] {
    if (!this.enabled) return []
    const out: LookPoint[] = []
    for (const v of this.views.values()) out.push({ key: v, x: v.track.x, z: v.track.z, y: LEVEL_Y[v.kind] - 0.7, monster: true })
    for (const g of this.gods.values()) out.push({ key: g, x: g.x, z: g.z, y: 3, monster: true })
    return out
  }

  /** Quem pode lançar sombra real (char-shadows.ts escolhe os perto do jogador). */
  shadowCasters(): ShadowCaster[] {
    return [...this.views.values()].map((v) => ({ root: v.model.shadowRoot, x: v.track.x, z: v.track.z, setContact: (on: boolean) => v.model.setContact(on) }))
  }

  /** "Lutar": um por monstro. */
  interactables(): Interactable[] {
    const out: Interactable[] = []
    for (const v of this.views.values()) out.push({ kind: "monster", id: `mob-${v.id}`, x: v.track.x, z: v.track.z, radius: REACH, mobId: v.id, mobKind: v.kind })
    return out
  }

  /** Painel aberto por cima (STATUS, loja…): a placa "Nv. N" atravessava o vidro do painel. */
  private tagsOn = true
  setTagsVisible(on: boolean) {
    this.tagsOn = on
    for (const v of this.views.values()) v.tag?.mesh.setEnabled(on)
    for (const v of this.gods.values()) v.fig.setTagVisible(on && this.enabled)
  }

  /** Pausa o desenho (um minijogo cobre a tela). */
  setEnabled(on: boolean) {
    this.enabled = on
    for (const v of this.gods.values()) {
      v.fig.setVisible(on)
      v.fig.setTagVisible(on && this.tagsOn)
    }
    for (const v of this.views.values()) {
      v.model.setVisible(on)
      v.glow.setEnabled(on)
      v.tag?.mesh.setEnabled(on && this.tagsOn)
    }
  }

  dispose() {
    for (const v of this.views.values()) {
      v.model.dispose()
      v.glow.dispose()
      v.tag?.dispose()
    }
    this.views.clear()
    for (const v of this.gods.values()) v.fig.dispose()
    this.gods.clear()
    this.glowMat.dispose()
    this.glowTex.dispose()
  }
}
