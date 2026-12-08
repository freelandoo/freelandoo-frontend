// features/meu-mundo/laminas/combat-av/motion.ts — identidade do CORPO por cima dos clipes (piloto Combat AV, 07/12).
//
// O problema medido na auditoria: todo corpo usa a mesma biblioteca de clipes ("sergio") e a
// mesma mistura de 0,1 s; a Zephyra lutava com o boxe. Aqui entram duas coisas, sem clipe novo:
//  1. o CONJUNTO de clipes de cada personagem (kits/*.ts escolhem da biblioteca inteira, que é
//     clonada sob demanda no mesmo esqueleto Mixamo — avatars.ts `lazy`);
//  2. uma CAMADA PROCEDURAL somada depois das animações (o mesmo gancho que o jogo já usa para
//     abrir os braços e plantar os pés, `onAfterAnimationsObservable`): respiração no ritmo da
//     criatura, peso que inclina na aceleração, cabeça que segue o alvo com limite, e a POSE DO
//     GOLPE — chaves de tronco/peito/cabeça que andam no relógio da timeline do poder, então o
//     gesto, o efeito e o som caem no mesmo instante mesmo em câmera lenta.
//
// Só gira ossos que existem (Mixamo de 41: quadril, 3 da coluna, pescoço, cabeça, ombros).
// Nada aqui muda posição, alcance ou colisão: é só a pose desenhada.

import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { QualityTier } from "../../engine/quality"

const D = Math.PI / 180

/** Graus em torno dos eixos LOCAIS do osso Mixamo: x = curva p/ frente, y = torção, z = lado. */
export type Deg3 = [number, number, number]

export interface PoseKey {
  /** Segundos desde o início do golpe, no relógio da timeline. */
  t: number
  spine?: Deg3
  chest?: Deg3
  head?: Deg3
  /** Ombros [esquerdo, direito]: só z (sobe/desce). */
  shrug?: [number, number]
}

export interface MotionProfile {
  id: string
  /** Respiração: ciclos por segundo, graus no peito, graus de ombro. Em luta multiplica por `combatK`. */
  breath: { rate: number; chest: number; shoulder: number; combatK: number }
  /** Balanço de descanso (graus de lado no quadril e período em s). */
  sway: { deg: number; period: number }
  /** Inclina na aceleração (graus por m/s²) e teto. Pesado inclina pouco e demora a voltar. */
  lean: { k: number; max: number; settle: number }
  /** Cabeça para o alvo: limite de giro e de inclinação (graus) e rapidez (1/s). */
  look: { yaw: number; pitch: number; speed: number }
  /** Postura base somada sempre (graus): o "jeito de ficar de pé". */
  stance: { spine: Deg3; chest: Deg3; head: Deg3 }
}

export interface MotionInput {
  /** m/s no chão (para a aceleração). */
  vx: number
  vz: number
  /** Para onde o corpo olha (rad, mesmo eixo do jogo). */
  facing: number
  /** Alvo no mundo (cabeça segue), ou null. */
  target: Vector3 | null
  combat: boolean
  /**
   * 08/12 (Alex: "depois que perdem, ficam com a parte de cima da cintura girando"): caído/morto, o clipe fica
   * PAUSADO no último quadro e não reescreve os ossos — somar rotação a cada quadro acumulava e o tronco girava.
   * true = a camada não toca em nada.
   */
  still?: boolean
}

type Bones = { hips: TransformNode; spine: TransformNode; chest: TransformNode; neck: TransformNode; head: TransformNode; lsh: TransformNode | null; rsh: TransformNode | null }

const ease = (u: number) => u * u * (3 - 2 * u)

function samplePose(keys: PoseKey[], t: number, pick: (k: PoseKey) => Deg3 | undefined): Deg3 {
  let a: PoseKey | null = null
  let b: PoseKey | null = null
  for (const k of keys) {
    if (!pick(k)) continue
    if (k.t <= t) a = k
    else {
      b = k
      break
    }
  }
  const va = (a && pick(a)) ?? [0, 0, 0]
  if (!b) return a ? va : [0, 0, 0]
  const vb = pick(b)!
  if (!a) return vb.map((x) => x * ease(Math.min(1, t / Math.max(1e-3, b!.t)))) as Deg3
  const u = ease(Math.min(1, (t - a.t) / Math.max(1e-3, b.t - a.t)))
  return [va[0] + (vb[0] - va[0]) * u, va[1] + (vb[1] - va[1]) * u, va[2] + (vb[2] - va[2]) * u]
}

const q = new Quaternion()
function addRot(n: TransformNode, d: Deg3, k = 1) {
  if (!n.rotationQuaternion || (d[0] === 0 && d[1] === 0 && d[2] === 0)) return
  Quaternion.RotationYawPitchRollToRef(d[1] * D * k, d[0] * D * k, d[2] * D * k, q)
  n.rotationQuaternion.multiplyInPlace(q)
}

export class MotionLayer {
  private bones: Bones | null = null
  private obs: Observer<Scene> | null = null
  private t = 0
  private input: MotionInput = { vx: 0, vz: 0, facing: 0, target: null, combat: true }
  private lastV = { x: 0, z: 0 }
  private leanNow: Deg3 = [0, 0, 0]
  private lookNow = { yaw: 0, pitch: 0 }
  private pose: { keys: PoseKey[]; clock: () => number; until: number } | null = null
  /** Combat Studio: liga/desliga cada parte. */
  readonly on = { breath: true, sway: true, lean: true, look: true, pose: true, stance: true }

  constructor(
    private readonly scene: Scene,
    readonly profile: MotionProfile,
    private readonly tier: QualityTier,
  ) {}

  /** Liga aos ossos (chamar quando o corpo carregar). Sem os ossos = não faz nada. */
  bind(bone: (name: string) => TransformNode | null) {
    const b = (n: string) => bone(`mixamorig:${n}`)
    const need = { hips: b("Hips"), spine: b("Spine"), chest: b("Spine2"), neck: b("Neck"), head: b("Head") }
    if (Object.values(need).some((n) => !n?.rotationQuaternion)) return false
    this.bones = { ...(need as Omit<Bones, "lsh" | "rsh">), lsh: b("LeftShoulder"), rsh: b("RightShoulder") }
    this.obs ??= this.scene.onAfterAnimationsObservable.add(() => this.apply())
    return true
  }

  feed(i: MotionInput) {
    this.input = i
  }

  /** Toca uma pose de golpe; `clock` = segundos desde o início, no relógio da timeline. */
  playPose(keys: PoseKey[], clock: () => number) {
    if (!keys.length) return
    this.pose = { keys, clock, until: keys[keys.length - 1].t }
  }

  stopPose() {
    this.pose = null
  }

  private apply() {
    const B = this.bones
    if (!B) return
    const dt = Math.min(0.05, this.scene.getEngine().getDeltaTime() / 1000)
    this.t += dt
    const P = this.profile
    const i = this.input
    if (i.still) return
    const lowTier = this.tier === "low"

    // postura própria (sempre, inclusive no low: é a identidade)
    if (this.on.stance) {
      addRot(B.spine, P.stance.spine)
      addRot(B.chest, P.stance.chest)
      addRot(B.head, P.stance.head)
    }

    // respiração: peito e ombros no ritmo da criatura (luta = mais curta e mais forte)
    if (this.on.breath) {
      const k = i.combat ? P.breath.combatK : 1
      const s = Math.sin(this.t * Math.PI * 2 * P.breath.rate * k)
      addRot(B.chest, [-s * P.breath.chest * k, 0, 0])
      if (B.lsh && B.rsh) {
        addRot(B.lsh, [0, 0, s * P.breath.shoulder])
        addRot(B.rsh, [0, 0, -s * P.breath.shoulder])
      }
    }

    // balanço de descanso (só parado)
    const speed = Math.hypot(i.vx, i.vz)
    if (this.on.sway && speed < 0.3) {
      const s = Math.sin((this.t * Math.PI * 2) / P.sway.period)
      addRot(B.spine, [0, s * P.sway.deg * 0.4, s * P.sway.deg])
    }

    if (!lowTier && this.on.lean) {
      // peso: a aceleração no referencial do corpo vira inclinação (frente/lado), com mola
      const ax = (i.vx - this.lastV.x) / Math.max(1e-3, dt)
      const az = (i.vz - this.lastV.z) / Math.max(1e-3, dt)
      const c = Math.cos(i.facing)
      const sn = Math.sin(i.facing)
      const fwd = ax * sn + az * c
      const side = ax * c - az * sn
      const want: Deg3 = [Math.max(-P.lean.max, Math.min(P.lean.max, fwd * P.lean.k)), 0, Math.max(-P.lean.max, Math.min(P.lean.max, -side * P.lean.k))]
      const kk = 1 - Math.exp(-P.lean.settle * dt)
      for (let j = 0; j < 3; j++) this.leanNow[j] += (want[j] - this.leanNow[j]) * kk
      addRot(B.spine, this.leanNow)
    }
    this.lastV = { x: i.vx, z: i.vz }

    if (!lowTier && this.on.look) {
      // cabeça segue o alvo dentro do limite; volta devagar quando não há alvo
      let yaw = 0
      let pitch = 0
      if (i.target) {
        const h = B.head.getAbsolutePosition()
        const dx = i.target.x - h.x
        const dz = i.target.z - h.z
        let a = Math.atan2(dx, dz) - i.facing
        a = Math.atan2(Math.sin(a), Math.cos(a))
        yaw = Math.max(-P.look.yaw, Math.min(P.look.yaw, a / D))
        pitch = Math.max(-P.look.pitch, Math.min(P.look.pitch, (Math.atan2(h.y - i.target.y, Math.hypot(dx, dz)) / D) * 0.6))
      }
      const kk = 1 - Math.exp(-P.look.speed * dt)
      this.lookNow.yaw += (yaw - this.lookNow.yaw) * kk
      this.lookNow.pitch += (pitch - this.lookNow.pitch) * kk
      addRot(B.neck, [this.lookNow.pitch * 0.4, this.lookNow.yaw * 0.4, 0])
      addRot(B.head, [this.lookNow.pitch * 0.6, this.lookNow.yaw * 0.6, 0])
    }

    // pose do golpe: no relógio da timeline (câmera lenta e hitStop entram sozinhos)
    if (this.pose && this.on.pose) {
      const t = this.pose.clock()
      if (t > this.pose.until + 0.05) this.pose = null
      else {
        const k = this.pose.keys
        addRot(B.spine, samplePose(k, t, (x) => x.spine))
        addRot(B.chest, samplePose(k, t, (x) => x.chest))
        addRot(B.head, samplePose(k, t, (x) => x.head))
        if (B.lsh && B.rsh) {
          const sh = samplePose(k, t, (x) => (x.shrug ? [x.shrug[0], x.shrug[1], 0] : undefined))
          addRot(B.lsh, [0, 0, sh[0]])
          addRot(B.rsh, [0, 0, -sh[1]])
        }
      }
    }
  }

  dispose() {
    if (this.obs) this.scene.onAfterAnimationsObservable.remove(this.obs)
    this.obs = null
    this.bones = null
    this.pose = null
  }
}

/**
 * Mola para peça solta que segue o corpo com atraso (as pedras do Golem): posição alvo do
 * dono → posição desenhada com inércia e amortecimento. Barato (3 números por peça).
 */
export class Spring3 {
  readonly pos = new Vector3()
  private vel = new Vector3()
  constructor(
    private readonly stiff = 40,
    private readonly damp = 9,
  ) {}
  reset(p: Vector3) {
    this.pos.copyFrom(p)
    this.vel.setAll(0)
  }
  step(target: Vector3, dt: number) {
    const ax = (target.x - this.pos.x) * this.stiff - this.vel.x * this.damp
    const ay = (target.y - this.pos.y) * this.stiff - this.vel.y * this.damp
    const az = (target.z - this.pos.z) * this.stiff - this.vel.z * this.damp
    this.vel.x += ax * dt
    this.vel.y += ay * dt
    this.vel.z += az * dt
    this.pos.x += this.vel.x * dt
    this.pos.y += this.vel.y * dt
    this.pos.z += this.vel.z * dt
    return this.pos
  }
  kick(v: Vector3) {
    this.vel.addInPlace(v)
  }
}
