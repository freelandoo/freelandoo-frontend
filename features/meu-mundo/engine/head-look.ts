// features/meu-mundo/engine/head-look.ts — 09/12: a cabeça olha sozinha para quem passa.
//
// Alex: "a cabeça dos personagens olhe para os monstros que tiver, sozinho … alguns personagens que passar por
// perto, ele olhar automático, virar mesmo o pescoço, olhar um pouco, direcionado e seguir olhando conforme eles
// movimentam."
//
// Uma camada só por cena, depois das animações (`onAfterAnimationsObservable`), que SOMA um giro pequeno ao
// Neck e ao Head do clipe (Mixamo). É o mesmo jeito do olhar da luta (laminas/combat-av/motion.ts: 40% no
// pescoço, 60% na cabeça), mas aqui quem escolhe o alvo é o próprio personagem:
//  - alvo = alguém perto e NA FRENTE (monstro vale mais e é visto de mais longe); nunca para trás;
//  - fica num alvo alguns segundos e segue olhando enquanto ele anda; pessoa: depois de um tempo pode
//    desviar o olhar (descansa no neutro) ou passar para outra; monstro: não larga enquanto estiver à vista;
//  - sem ninguém, volta devagar ao neutro;
//  - só com o corpo livre (parado, andando, montado, voando): golpe, pose de aparelho, luta, emote e minijogo
//    não recebem nada (Character.lookFree), e a soma some na hora para não brigar com o clipe;
//  - barato: cada um pensa no alvo 2–3 vezes por segundo (escalonado), longe da câmera ninguém olha.

import type { Observer } from "@babylonjs/core/Misc/observable"
import type { Scene } from "@babylonjs/core/scene"
import { Quaternion } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { Character } from "./player"

/** Um ponto que dá para olhar: x/z no chão, y = altura dos olhos (m). `key` estável entre quadros. */
export interface LookPoint {
  key: unknown
  x: number
  z: number
  y: number
  monster?: boolean
}

const D = Math.PI / 180
/** Alcance (m): pessoa e monstro. */
const RANGE_PERSON = 7
const RANGE_MONSTER = 13
/**
 * Cone para ESCOLHER (meio ângulo) e para LARGAR (passou disto = ficou para trás). Pessoa: 80° (quem está
 * ombro a ombro, a 90°, não vira alvo — senão a fila fica se encarando); monstro: 100°.
 */
const PICK_CONE = 80 * D
const PICK_CONE_MONSTER = 100 * D
const DROP_CONE = 115 * D
/** Limites do giro somado (pescoço + cabeça juntos). */
const MAX_YAW = 62 * D
const MAX_PITCH = 22 * D
/** Partes do giro: pescoço / cabeça. */
const NECK_K = 0.4
const HEAD_K = 0.6
/** Rapidez da virada (1/s) e teto de velocidade angular (rad/s): calmo, sem estalo. */
const TURN_RATE = 4
const MAX_SPEED = 2.6
/** Volta ao neutro um pouco mais devagar. */
const REST_RATE = 2.2
/** Pensa no alvo a cada THINK s (com sorteio para não pensarem juntos). */
const THINK = 0.4
/** Tempo olhando uma pessoa antes de poder trocar (s, sorteado entre os dois). */
const DWELL: [number, number] = [2.5, 6]
/** Depois de olhar uma pessoa, chance de desviar o olhar um pouco (s de descanso). */
const REST_CHANCE = 0.35
const REST: [number, number] = [1.2, 3]
/** Mais longe que isto da câmera ninguém percebe o pescoço: não olha (m). */
const CAM_FAR = 28
/** Altura dos olhos ÷ altura do corpo. */
const EYE = 0.92
/**
 * Sentido do giro nos eixos LOCAIS do osso (Mixamo vindo do glTF): conferido no harness pela folha de fotos
 * (alvo à direita → o rosto vira para a direita; alvo alto → o queixo sobe).
 */
const YAW_SIGN = -1
const PITCH_SIGN = -1

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, m: number) => (v > m ? m : v < -m ? -m : v)
const rnd = (r: [number, number]) => r[0] + Math.random() * (r[1] - r[0])

interface Watcher {
  char: Character
  rig: unknown
  neck: TransformNode | null
  head: TransformNode | null
  target: unknown
  held: number
  dwell: number
  rest: number
  think: number
  yaw: number
  pitch: number
  /** Somar neste quadro (corpo livre e perto da câmera). */
  on: boolean
}

const _q = new Quaternion()

export class HeadLook {
  private readonly list: Watcher[] = []
  private readonly where = new Map<unknown, LookPoint>()
  private readonly pts: LookPoint[] = []
  private obs: Observer<Scene> | null
  /** Conferência (harness): quantos somaram no último quadro. */
  active = 0

  constructor(private readonly scene: Scene) {
    this.obs = scene.onAfterAnimationsObservable.add(() => this.apply())
  }

  /** Passa a olhar (e a ser olhado). */
  watch(char: Character) {
    if (this.list.some((w) => w.char === char)) return
    this.list.push({ char, rig: null, neck: null, head: null, target: null, held: 0, dwell: rnd(DWELL), rest: 0, think: Math.random() * THINK, yaw: 0, pitch: 0, on: false })
  }

  unwatch(char: Character) {
    const i = this.list.findIndex((w) => w.char === char)
    if (i >= 0) this.list.splice(i, 1)
  }

  /** Alvo atual de um personagem (conferência). */
  targetOf(char: Character) {
    const w = this.list.find((x) => x.char === char)
    return w?.target ? this.where.get(w.target) ?? null : null
  }

  /**
   * Por quadro, ANTES do render: `extra` = outros pontos (monstros, deuses); os personagens vigiados já entram
   * sozinhos. `cam` = posição da câmera (corte de distância).
   */
  update(dt: number, extra: readonly LookPoint[], cam: { x: number; z: number }) {
    const pts = this.pts
    pts.length = 0
    this.where.clear()
    for (const w of this.list) {
      const c = w.char
      if (!c.hasAvatar || !c.holder.isEnabled()) continue
      const p = c.holder.position
      const pt: LookPoint = { key: c, x: p.x, z: p.z, y: p.y + c.height * EYE }
      pts.push(pt)
      this.where.set(c, pt)
    }
    for (const e of extra) {
      pts.push(e)
      this.where.set(e.key, e)
    }
    let active = 0
    for (const w of this.list) {
      const c = w.char
      const me = this.where.get(c)
      w.on = false
      if (!me || !c.lookFree || Math.hypot(me.x - cam.x, me.z - cam.z) > CAM_FAR) {
        // golpe, pose, luta ou longe: some na hora (nada de somar por cima de outro clipe)
        w.yaw = 0
        w.pitch = 0
        w.target = null
        continue
      }
      const facing = c.holder.rotation.y
      // ── pensa no alvo de vez em quando ──
      w.think -= dt
      w.held += dt
      if (w.rest > 0) w.rest -= dt
      let tgt = w.target ? this.where.get(w.target) ?? null : null
      if (tgt && !this.valid(me, facing, tgt, DROP_CONE)) tgt = null
      if (w.think <= 0) {
        w.think = THINK * (0.75 + Math.random() * 0.5)
        const best = this.pick(me, facing, tgt)
        if (!tgt) {
          if (best && (w.rest <= 0 || best.monster)) tgt = best
        } else if (best && best !== tgt) {
          // monstro chegando: troca já; entre pessoas, só depois de olhar um tempo
          if ((best.monster && !tgt.monster) || w.held > w.dwell) tgt = best
        } else if (!tgt.monster && w.held > w.dwell && Math.random() < REST_CHANCE) {
          // "olhar um pouco": desvia o olhar e descansa
          tgt = null
          w.rest = rnd(REST)
        }
      }
      if ((tgt?.key ?? null) !== w.target) {
        w.target = tgt?.key ?? null
        w.held = 0
        w.dwell = rnd(DWELL)
      }
      // ── vira devagar para o alvo (que anda: a conta é a cada quadro) ──
      let yaw = 0
      let pitch = 0
      if (tgt) {
        const dx = tgt.x - me.x
        const dz = tgt.z - me.z
        yaw = clamp(wrap(Math.atan2(dx, dz) - facing), MAX_YAW)
        pitch = clamp(Math.atan2(tgt.y - me.y, Math.max(0.5, Math.hypot(dx, dz))), MAX_PITCH)
      }
      const k = 1 - Math.exp(-(tgt ? TURN_RATE : REST_RATE) * dt)
      const step = MAX_SPEED * dt
      w.yaw += clamp((yaw - w.yaw) * k, step)
      w.pitch += clamp((pitch - w.pitch) * k, step)
      if (Math.abs(w.yaw) + Math.abs(w.pitch) > 0.002) {
        w.on = true
        active++
      }
    }
    this.active = active
  }

  private valid(me: LookPoint, facing: number, p: LookPoint, cone: number) {
    const dx = p.x - me.x
    const dz = p.z - me.z
    const d2 = dx * dx + dz * dz
    const r = p.monster ? RANGE_MONSTER : RANGE_PERSON
    if (d2 > r * r || d2 < 0.36) return false
    return Math.abs(wrap(Math.atan2(dx, dz) - facing)) <= (p.monster ? Math.max(cone, PICK_CONE_MONSTER) : cone)
  }

  /** O melhor alvo agora: perto e de frente; monstro na frente da fila; o de agora tem preferência. */
  private pick(me: LookPoint, facing: number, cur: LookPoint | null) {
    let best: LookPoint | null = null
    let bestScore = Infinity
    for (const p of this.pts) {
      if (p === me) continue
      if (!this.valid(me, facing, p, PICK_CONE)) continue
      const dx = p.x - me.x
      const dz = p.z - me.z
      const r = p.monster ? RANGE_MONSTER : RANGE_PERSON
      const ang = Math.abs(wrap(Math.atan2(dx, dz) - facing))
      const s = Math.hypot(dx, dz) / r + (ang / PICK_CONE_MONSTER) * 0.6 - (p.monster ? 0.8 : 0) - (p === cur ? 0.35 : 0)
      if (s < bestScore) {
        bestScore = s
        best = p
      }
    }
    return best
  }

  private apply() {
    for (const w of this.list) {
      if (!w.on) continue
      const c = w.char
      const rig = c.rigKey
      if (rig !== w.rig) {
        // corpo trocou (ou chegou): acha os ossos de novo, uma vez
        w.rig = rig
        w.neck = c.bone("mixamorig:Neck")
        w.head = c.bone("mixamorig:Head")
      }
      this.add(w.neck, w.yaw * NECK_K, w.pitch * NECK_K)
      this.add(w.head, w.yaw * HEAD_K, w.pitch * HEAD_K)
    }
  }

  private add(n: TransformNode | null, yaw: number, pitch: number) {
    if (!n?.rotationQuaternion) return
    Quaternion.RotationYawPitchRollToRef(yaw * YAW_SIGN, pitch * PITCH_SIGN, 0, _q)
    n.rotationQuaternion.multiplyInPlace(_q)
  }

  dispose() {
    if (this.obs) this.scene.onAfterAnimationsObservable.remove(this.obs)
    this.obs = null
    this.list.length = 0
    this.where.clear()
  }
}
