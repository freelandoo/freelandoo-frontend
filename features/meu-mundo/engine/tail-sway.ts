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
  /** amortecimento da base e da ponta (ponta mais solta = estala no chicote) */
  damp: [0.55, 0.42] as const,
  /** inércia herdada do pai (0 = molas soltas, 1 = cada osso tenta manter o ângulo no mundo quando o pai gira) */
  inertia: 0.8,
  /** teto por osso (graus); para a frente (rumo às pernas) bem menos, senão a ponta do chicote entra na perna */
  maxDeg: 35,
  fwdDeg: 16,
  /**
   * Chicotada sozinha (só parado): a base ergue o rabo, segura e desce rápido; a ponta, mais mole e com inércia,
   * atrasa, passa do ponto e estala sozinha pela física. Sem intenção de golpe: alto, mas lento na subida.
   */
  flick: {
    every: [7, 15] as const,
    /** graus por osso da base no topo (× sorteio 0,75–1,15); vai diminuindo até a ponta */
    lift: 24,
    up: [0.55, 0.85] as const,
    hold: [0.15, 0.45] as const,
    down: [0.13, 0.2] as const,
    /** passa do zero para baixo na descida (fração) e volta em `settle` s */
    under: 0.12,
    settle: 0.35,
    /** puxão de lado na descida (fração da subida) */
    side: 0.3,
  },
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
  // chicotada: 0 nada · 1 sobe · 2 segura · 3 desce · 4 assenta
  private fStage = 0
  private fT = 0
  private fDur = 1
  private fIn: number
  private fAmp = 1
  private fSide = 1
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
    this.fIn = 2 + this.pick(TAIL.flick.every) * this.rnd()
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

  /** Nível da chicotada agora (1 = no alto; negativo = passou para baixo) e o puxão de lado. */
  private flick(dt: number): { lv: number; sd: number } {
    const F = TAIL.flick
    if (this.fStage === 0) {
      this.fIn -= dt
      if (this.fIn > 0) return { lv: 0, sd: 0 }
      // só com o corpo parado; senão tenta de novo daqui a pouco
      if (this.idleGain < 0.7) {
        this.fIn = 1
        return { lv: 0, sd: 0 }
      }
      this.fStage = 1
      this.fT = 0
      this.fDur = this.pick(F.up)
      this.fAmp = 0.75 + 0.4 * this.rnd()
      this.fSide = this.rnd() < 0.5 ? -1 : 1
    }
    this.fT += dt
    if (this.fT >= this.fDur) {
      this.fT -= this.fDur
      this.fStage++
      this.fDur = this.fStage === 2 ? this.pick(F.hold) : this.fStage === 3 ? this.pick(F.down) : F.settle
      if (this.fStage > 4) {
        this.fStage = 0
        this.fIn = this.pick(F.every)
        return { lv: 0, sd: 0 }
      }
    }
    const u = Math.min(1, this.fT / this.fDur)
    const a = this.fAmp * this.idleGain
    if (this.fStage === 1) return { lv: a * smooth(0, 1, u), sd: 0 }
    if (this.fStage === 2) return { lv: a, sd: 0 }
    // descida rápida (acelera até o fim) e passa do zero
    if (this.fStage === 3) return { lv: a * (1 - (1 + F.under) * u * u), sd: a * F.side * Math.sin(Math.PI * u) * this.fSide }
    return { lv: -a * F.under * (1 - smooth(0, 1, u)), sd: 0 }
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
    const fl = this.flick(dt)
    // corrente de molas com inércia: quando o pai gira, o filho tenta manter o ângulo no mundo (fica para trás e
    // depois passa do ponto) — é o que faz a onda correr até a ponta e estalar como chicote
    const sub = Math.max(2, Math.ceil(dt / 0.006))
    const h = dt / sub
    const lim = TAIL.maxDeg * deg
    const fwd = -TAIL.fwdDeg * deg
    for (let i = 0; i < sub; i++) {
      let pAcc = 0
      let sAcc = 0
      for (let k = 0; k < this.n; k++) {
        const f = this.n > 1 ? k / (this.n - 1) : 0
        const om = 2 * Math.PI * (TAIL.spring[0] + (TAIL.spring[1] - TAIL.spring[0]) * f)
        const z = TAIL.damp[0] + (TAIL.damp[1] - TAIL.damp[0]) * f
        // a chicotada só empurra a base (até ~metade do rabo); o resto vem pela inércia
        const wf = Math.max(0, 1 - 1.6 * f)
        const tp = back / this.n + fl.lv * TAIL.flick.lift * deg * wf
        const ts = out / this.n + fl.sd * TAIL.flick.lift * deg * wf
        const ap = om * om * (tp - this.pitch[k]) - 2 * z * om * this.pitchV[k] - TAIL.inertia * pAcc
        const as = om * om * (ts - this.side[k]) - 2 * z * om * this.sideV[k] - TAIL.inertia * sAcc
        this.pitchV[k] += ap * h
        this.pitch[k] += this.pitchV[k] * h
        // batente: perde a velocidade que empurra contra ele (não quica)
        if (this.pitch[k] > lim || this.pitch[k] < fwd) {
          this.pitch[k] = Math.max(fwd, Math.min(lim, this.pitch[k]))
          this.pitchV[k] *= -0.1
        }
        this.sideV[k] += as * h
        this.side[k] += this.sideV[k] * h
        if (Math.abs(this.side[k]) > lim) {
          this.side[k] = Math.sign(this.side[k]) * lim
          this.sideV[k] *= -0.1
        }
        pAcc += ap
        sAcc += as
      }
    }
    for (let k = 0; k < this.n; k++) {
      const f = this.n > 1 ? k / (this.n - 1) : 0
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
