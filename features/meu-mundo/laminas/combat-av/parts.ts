// features/meu-mundo/laminas/combat-av/parts.ts — peças comuns dos kits (texturas, partículas) (piloto Combat AV, 07/12).

import type { Scene } from "@babylonjs/core/scene"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem"
import "@babylonjs/core/Particles/particleSystemComponent"
import { Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { QualityTier } from "../../engine/quality"

export const TEX_BASE = "/meu-mundo/laminas/av/tex/"

/** Textura de máscara (512; 256 no low). Repetível em U para as fitas. */
export function avTex(scene: Scene, id: string, tier: QualityTier, wrap = false) {
  const t = new Texture(`${TEX_BASE}${id}${tier === "low" ? "-256" : ""}.webp`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
  t.wrapU = wrap ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE
  t.wrapV = Texture.CLAMP_ADDRESSMODE
  return t
}

/** Quantas partículas cada nível desenha (a coreografia é a mesma; o low tem menos grãos). */
export const PARTICLE_K: Record<QualityTier, number> = { low: 0.45, mid: 0.8, high: 1 }

const c4 = (h: string, a = 1) => {
  const n = parseInt(h.slice(1), 16)
  return new Color4(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a)
}

export interface BurstOpts {
  tex: Texture
  cap: number
  /** Cores do nascimento e do fim (hex). */
  from: string
  to: string
  size: [number, number]
  life: [number, number]
  speed: [number, number]
  gravity?: number
  /** Fumaça (alfa) em vez de aditivo. */
  smoke?: boolean
  /** Cone: abre num semi-espaço para cima. */
  up?: boolean
  spin?: number
  /** Alonga na direção da velocidade (faíscas). */
  stretch?: boolean
}

/** Sistema de estouro reaproveitado: `fire(at, n)` emite n grãos de uma vez. */
export class Burst {
  readonly ps: ParticleSystem
  constructor(scene: Scene, name: string, tier: QualityTier, o: BurstOpts) {
    const cap = Math.max(4, Math.round(o.cap * PARTICLE_K[tier]))
    const ps = new ParticleSystem(name, cap, scene)
    ps.particleTexture = o.tex
    ps.emitter = Vector3.Zero()
    ps.minEmitBox = ps.maxEmitBox = Vector3.Zero()
    ps.color1 = c4(o.from)
    ps.color2 = c4(o.from, 0.85)
    ps.colorDead = c4(o.to, 0)
    ps.minSize = o.size[0]
    ps.maxSize = o.size[1]
    ps.minLifeTime = o.life[0]
    ps.maxLifeTime = o.life[1]
    ps.minEmitPower = o.speed[0]
    ps.maxEmitPower = o.speed[1]
    ps.gravity = new Vector3(0, o.gravity ?? 0, 0)
    ps.direction1 = o.up ? new Vector3(-1, 0.4, -1) : new Vector3(-1, -1, -1)
    ps.direction2 = new Vector3(1, 1, 1)
    ps.minAngularSpeed = -(o.spin ?? 0)
    ps.maxAngularSpeed = o.spin ?? 0
    ps.blendMode = o.smoke ? ParticleSystem.BLENDMODE_STANDARD : ParticleSystem.BLENDMODE_ADD
    if (o.stretch) ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED
    ps.emitRate = 0
    ps.manualEmitCount = 0
    ps.updateSpeed = 1 / 60
    ps.preventAutoStart = true
    this.ps = ps
    this.cap = cap
  }
  private readonly cap: number
  private started = false
  /** Calado pela idade do show (growth.ts): fire não solta nada. */
  muted = false

  fire(at: Vector3, n: number) {
    if (this.muted) return
    const ps = this.ps
    ;(ps.emitter as Vector3).copyFrom(at)
    ps.manualEmitCount = Math.min(this.cap, Math.max(1, Math.round(n * (this.cap / Math.max(1, this.cap)))))
    if (!this.started) {
      ps.start()
      this.started = true
    }
  }

  stop() {
    this.ps.reset()
    this.ps.manualEmitCount = 0
  }

  dispose() {
    this.ps.dispose(false)
  }
}
