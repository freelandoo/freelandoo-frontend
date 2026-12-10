// Rabo vivo (10/12, Alex sobre o Brasa adulto pairando: "consegue fazer o rabo dele ficar com idle? se mexendo devagar?
// mexe um pouco, para e mexe depois?").
//
// Para corpos com ossos `Tail1…TailN` (filhos do mixamorig:Hips, rotação de repouso identidade: eixos do modelo,
// x = lado, y = cima, z = frente; pipeline/rigging/add_tail_chain.py). Nenhum clipe anima esses ossos: depois das
// animações, cada quadro, a rotação deles é escrita aqui (absoluta, não acumula).
//
//  - idle sorteado: parado 2–6 s → balança 2–4 s (entra e sai suave) → parado…; lado a lado com um pouco de
//    sobe-desce, onda da base para a ponta (atraso de fase), amplitude crescendo até a ponta. PRNG por instância:
//    dois Brasas nunca mexem juntos, e cada balanço sai um pouco diferente (ritmo, força, lado que começa).
//  - mola: a velocidade e a aceleração do quadril (no referencial dele, então já inclui o passo do clipe) puxam o
//    rabo para trás e para fora da curva; cada osso segue o anterior com uma mola mais mole, e a ponta chega
//    atrasada (chicote). Andando, o idle some suave.
// Só rotação local; nunca posição, colisão ou regra.
import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"

/** Corpos com rabo vivo (precisam dos ossos Tail* no GLB). */
export const TAIL_SWAY_BODIES: ReadonlySet<string> = new Set(["vampiro_brasa"])

/** Ajuste do movimento (graus, segundos, Hz). */
export const TAIL = {
  rest: [1.5, 4.5] as const,
  sway: [3, 5] as const,
  hz: [0.45, 0.7] as const,
  /** amplitude lado a lado por osso: da base até a ponta (graus), × sorteio 0,75–1,15 */
  side: [3.5, 9.5] as const,
  /** sobe-desce (fração do lado a lado) */
  lift: 0.35,
  /** atraso de fase entre ossos vizinhos (rad) */
  lag: 0.6,
  /** mola: rad de inclinação total para trás por m/s e por m/s² (frente), e de lado (para fora da curva) */
  back: { v: 0.07, a: 0.025, max: 0.55 },
  out: { v: 0.08, a: 0.035, max: 0.45 },
  /** frequência da mola da base e da ponta (Hz) e amortecimento */
  spring: [2.2, 1.1] as const,
  damp: 0.45,
  /** velocidade (m/s) a partir da qual o idle some */
  still: [0.15, 0.6] as const,
}

const deg = Math.PI / 180

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Ossos `Tail1…TailN` debaixo de `root`, na ordem da base para a ponta (vazio = corpo sem rabo). */
export function findTailBones(root: TransformNode): TransformNode[] {
  return (root.getDescendants(false) as TransformNode[])
    .filter((n) => /^Tail\d+$/.test(n.name))
    .sort((a, b) => Number(a.name.slice(4)) - Number(b.name.slice(4)))
}

/**
 * Velocidade e aceleração do quadril no referencial dele (m/s, m/s²; x lado, y cima, z frente). As duas são medidas
 * no MUNDO e só depois giradas para o quadril: derivada no referencial que gira junto perderia a curva. Também usada
 * pelas asas (engine/wing-flap.ts).
 */
export class HipMotion {
  private prev: Vector3 | null = null
  private readonly velW = Vector3.Zero()
  private readonly accW = Vector3.Zero()
  readonly vel = Vector3.Zero()
  readonly acc = Vector3.Zero()
  private readonly inv = new Matrix()

  constructor(readonly hips: TransformNode) {}

  /** Recomeça (corpo voltou a ficar vivo): a próxima medida não vira um salto. */
  reset() {
    this.prev = null
  }

  update(dt: number) {
    const p = this.hips.getAbsolutePosition().clone()
    if (!this.prev || dt <= 0) {
      this.prev = p
      this.velW.setAll(0)
      this.accW.setAll(0)
      this.vel.setAll(0)
      this.acc.setAll(0)
      return
    }
    const vw = p.subtract(this.prev).scaleInPlace(1 / dt)
    this.prev = p
    // passa-baixa: a velocidade vem de diferença de posição (tremida), a aceleração mais ainda
    const aw = vw.subtract(this.velW).scaleInPlace(1 / dt)
    this.velW.addInPlace(vw.subtractInPlace(this.velW).scaleInPlace(1 - Math.exp(-dt / 0.06)))
    this.accW.addInPlace(aw.subtractInPlace(this.accW).scaleInPlace(1 - Math.exp(-dt / 0.12)))
    const W = this.hips.getWorldMatrix()
    const s = Vector3.TransformNormal(Vector3.RightReadOnly, W).length() || 1
    W.invertToRef(this.inv)
    Vector3.TransformNormalToRef(this.velW, this.inv, this.vel)
    this.vel.scaleInPlace(s)
    Vector3.TransformNormalToRef(this.accW, this.inv, this.acc)
    this.acc.scaleInPlace(s)
  }
}

export class TailSway {
  private readonly rnd: () => number
  private readonly obs: Observer<Scene>
  private readonly n: number
  // máquina do idle
  private swaying = false
  private left: number
  private dur = 1
  private hz = 0.5
  private amp = 1
  private sign = 1
  private phase0 = 0
  private t = 0
  private idleGain = 1
  // mola (por osso: ângulo e velocidade, para trás = x e de lado = z)
  private readonly pitch: number[]
  private readonly pitchV: number[]
  private readonly side: number[]
  private readonly sideV: number[]
  // movimento do quadril
  private readonly m: HipMotion
  private get vel() {
    return this.m.vel
  }
  private get acc() {
    return this.m.acc
  }
  private readonly q = new Quaternion()
  /** Parâmetro de prova (harness): ângulos fixos por osso em graus, no lugar do movimento. */
  manual: { x: number; z: number }[] | null = null

  constructor(
    private readonly bones: TransformNode[],
    private readonly hips: TransformNode,
    /** false = longe/fora da tela/descartado: não mexe (a pose fica) e a mola recomeça ao voltar. */
    private readonly live: () => boolean,
    seed = Math.floor(Math.random() * 2 ** 32),
  ) {
    this.n = bones.length
    this.rnd = mulberry32(seed)
    this.m = new HipMotion(hips)
    this.pitch = new Array(this.n).fill(0)
    this.pitchV = new Array(this.n).fill(0)
    this.side = new Array(this.n).fill(0)
    this.sideV = new Array(this.n).fill(0)
    for (const b of bones) if (!b.rotationQuaternion) b.rotationQuaternion = Quaternion.Identity()
    // começa parado por um tempo sorteado (cada instância numa fase diferente)
    this.left = this.pick(TAIL.rest) * this.rnd()
    this.obs = hips.getScene().onAfterAnimationsObservable.add(() => this.step())
  }

  private pick(r: readonly [number, number]) {
    return r[0] + (r[1] - r[0]) * this.rnd()
  }

  private nextState() {
    this.swaying = !this.swaying
    this.t = 0
    if (this.swaying) {
      this.dur = this.pick(TAIL.sway)
      this.hz = this.pick(TAIL.hz)
      this.amp = 0.75 + 0.4 * this.rnd()
      this.sign = this.rnd() < 0.5 ? -1 : 1
      this.phase0 = this.rnd() * 0.6
      this.left = this.dur
    } else this.left = this.pick(TAIL.rest)
  }

  private step() {
    if (!this.live()) {
      this.m.reset()
      return
    }
    const scene = this.hips.getScene()
    // relógio das animações: com o tempo fixo do Babylon (harness), 16 ms por quadro
    const dt = Math.min(0.05, scene.useConstantAnimationDeltaTime ? 0.016 : scene.getEngine().getDeltaTime() / 1000)
    if (this.manual) {
      this.bones.forEach((b, k) => {
        const m = this.manual![k] ?? { x: 0, z: 0 }
        Quaternion.FromEulerAnglesToRef(m.x * deg, 0, m.z * deg, b.rotationQuaternion!)
      })
      return
    }
    this.m.update(dt)
    // idle: some quando o corpo anda
    const speed = Math.hypot(this.vel.x, this.vel.z)
    const want = 1 - smooth(TAIL.still[0], TAIL.still[1], speed)
    this.idleGain += (want - this.idleGain) * (1 - Math.exp(-dt * (want > this.idleGain ? 1.2 : 3)))
    this.left -= dt
    this.t += dt
    if (this.left <= 0) this.nextState()
    const u = this.swaying ? Math.min(1, this.t / this.dur) : 0
    const env = this.swaying ? Math.sin(Math.PI * u) ** 2 * this.amp * this.idleGain : 0
    // alvo da mola (rad, total do rabo): para trás com a velocidade/aceleração para a frente; para fora da curva
    const back = Math.max(-0.15, Math.min(TAIL.back.max, TAIL.back.v * this.vel.z + TAIL.back.a * this.acc.z - 0.01 * this.acc.y))
    const out = Math.max(-TAIL.out.max, Math.min(TAIL.out.max, -(TAIL.out.v * this.vel.x + TAIL.out.a * this.acc.x)))
    const w = 2 * Math.PI * this.hz
    for (let k = 0; k < this.n; k++) {
      const f = this.n > 1 ? k / (this.n - 1) : 0
      // mola: cada osso persegue a parte dele do alvo, mais mole perto da ponta (chega atrasado)
      const om = 2 * Math.PI * (TAIL.spring[0] + (TAIL.spring[1] - TAIL.spring[0]) * f)
      const tp = back / this.n
      const ts = out / this.n
      const sub = dt > 1 / 45 ? 2 : 1
      for (let i = 0; i < sub; i++) {
        const h = dt / sub
        this.pitchV[k] += (om * om * (tp - this.pitch[k]) - 2 * TAIL.damp * om * this.pitchV[k]) * h
        this.pitch[k] += this.pitchV[k] * h
        this.sideV[k] += (om * om * (ts - this.side[k]) - 2 * TAIL.damp * om * this.sideV[k]) * h
        this.side[k] += this.sideV[k] * h
      }
      // idle: onda com atraso da base para a ponta
      const a = (TAIL.side[0] + (TAIL.side[1] - TAIL.side[0]) * f) * deg * env
      const ph = w * this.t - k * TAIL.lag + this.phase0
      const z = this.sign * a * Math.sin(ph)
      const x = a * TAIL.lift * Math.sin(2 * ph + 0.8)
      Quaternion.FromEulerAnglesToRef(this.pitch[k] + x, 0, this.side[k] + z, this.q)
      this.bones[k].rotationQuaternion!.copyFrom(this.q)
    }
  }

  dispose() {
    this.obs.remove()
  }
}
