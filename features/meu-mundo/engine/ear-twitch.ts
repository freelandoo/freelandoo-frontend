// Orelhas mexendo (10/12, Alex: "a orelha mexer rapidinho, assim, dá 3 mexidinhas rapidinho e parar por algum tempo,
// depois dá 3 mexidinhas").
//
// Para corpos com ossos `EarL1/EarL2` e `EarR1/EarR2` (L = lado esquerdo do personagem; EarX1 filho do mixamorig:Head na
// base da orelha, EarX2 no meio dela; pipeline/rigging/add_ear_bone.py). O EarX1 já nasce com o frame da orelha:
// y local = da base para a ponta, x local = eixo "para trás" (girar +x leva a ponta para trás), z = x × y. Nenhum
// clipe anima esses ossos: depois das animações, cada quadro, a rotação deles é escrita aqui (repouso × giro, absoluta).
//
//  - rajada: 3 mexidinhas rápidas (0,10–0,14 s cada, giro curto para trás e um pouco para fora, e volta) → pausa
//    sorteada 3–7 s → nova rajada. As duas orelhas juntas na maioria das vezes, às vezes só uma (≈25%).
//  - mola em cima do alvo (a orelha passa um tiquinho do zero e assenta, não para seco); a metade de fora (EarX2)
//    segue a de dentro com uma mola mais mole (chega atrasada, a ponta "chicoteia" de leve).
//  - PRNG por instância: dois personagens iguais lado a lado não mexem juntos.
// Só rotação local; nunca posição, colisão ou regra. Longe/fora da tela (live() = false) não mexe.
import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { mulberry32 } from "./tail-sway"

/**
 * Ajuste por corpo. As orelhas ligam sozinhas em qualquer corpo cujo GLB tem ossos Ear*; aqui só o jeito de cada um.
 *  - amp: × giro (graus); out: fração do giro que vai para fora (orelha em pé de raposa abre um pouco; orelha de lado,
 *    de elfo/morcego, quase só vai para trás); speed: × velocidade da mexidinha (maior = mais rápida);
 *    tip: × quanto a metade de fora segue (orelha longa e mole = mais).
 */
export type EarTune = { amp?: number; out?: number; speed?: number; tip?: number }

export const EAR_BODY: Readonly<Record<string, EarTune>> = {}

/** Ajuste do movimento (graus, segundos, Hz). */
export const EAR = {
  twitches: 3,
  /** duração de cada mexidinha (s) e o intervalo entre elas */
  dur: [0.1, 0.14] as const,
  gap: [0.02, 0.07] as const,
  /** giro para trás no alto da mexidinha (graus), × sorteio por mexidinha */
  deg: [12, 20] as const,
  /** fração do giro que vai para fora */
  out: 0.35,
  /** pausa entre rajadas (s) */
  pause: [3, 7] as const,
  /** chance de a rajada ser de uma orelha só */
  solo: 0.25,
  /** atraso máximo entre as duas orelhas na mesma rajada (s) */
  skew: 0.035,
  /** mola da base (segue o alvo) e da metade de fora (segue a base) */
  spring: { hz: 11, damp: 0.42 },
  tip: { hz: 7, damp: 0.3, follow: 0.55 },
  maxDeg: 32,
}

const deg = Math.PI / 180
type Side = "L" | "R"

/** Ossos de orelha debaixo de `root` (null = corpo sem orelha). Cada lado: [EarX1, EarX2]. */
export function findEarBones(root: TransformNode): Partial<Record<Side, [TransformNode, TransformNode]>> | null {
  const by = new Map<string, TransformNode>()
  for (const n of root.getDescendants(false) as TransformNode[]) if (/^Ear[LR][12]$/.test(n.name)) by.set(n.name, n)
  const out: Partial<Record<Side, [TransformNode, TransformNode]>> = {}
  for (const s of ["L", "R"] as const) {
    const a = by.get(`Ear${s}1`), b = by.get(`Ear${s}2`)
    if (a && b) out[s] = [a, b]
  }
  return out.L || out.R ? out : null
}

type EarState = {
  bones: [TransformNode, TransformNode]
  rest: [Quaternion, Quaternion]
  /** alvo (rad) e mola da base: para trás (p) e para fora (o); metade de fora: t */
  p: number
  pv: number
  o: number
  ov: number
  t: number
  tv: number
  /** a rajada desta orelha começa depois deste atraso (s); false = fica parada nesta rajada */
  delay: number
  on: boolean
  sign: number
}

export class EarTwitch {
  private readonly rnd: () => number
  private readonly obs: Observer<Scene>
  private readonly ears: EarState[] = []
  private readonly tune: EarTune
  /** "pausa" ou "rajada" */
  state: "pausa" | "rajada" = "pausa"
  left: number
  private bt = 0
  /** agenda da rajada: [início, duração, amplitude (rad)] por mexidinha */
  private plan: [number, number, number][] = []
  private readonly q = new Quaternion()
  private readonly q2 = new Quaternion()
  /** Parâmetro de prova (harness): giro fixo por lado em graus (para trás, para fora), no lugar do movimento. */
  manual: Partial<Record<Side, { p: number; o: number; t?: number }>> | null = null
  /** Prova (harness): força a próxima rajada agora. */
  kick() {
    this.left = 0
  }

  constructor(
    bones: Partial<Record<Side, [TransformNode, TransformNode]>>,
    private readonly head: TransformNode,
    private readonly live: () => boolean,
    seed = Math.floor(Math.random() * 2 ** 32),
    body = "",
  ) {
    this.tune = EAR_BODY[body] ?? {}
    for (const s of ["L", "R"] as const) {
      const b = bones[s]
      if (!b) continue
      for (const n of b) if (!n.rotationQuaternion) n.rotationQuaternion = Quaternion.FromEulerVector(n.rotation)
      this.ears.push({
        bones: b,
        rest: [b[0].rotationQuaternion!.clone(), b[1].rotationQuaternion!.clone()],
        p: 0, pv: 0, o: 0, ov: 0, t: 0, tv: 0, delay: 0, on: true,
        sign: s === "L" ? 1 : -1,
      })
    }
    this.rnd = mulberry32(seed)
    this.left = this.pick(EAR.pause) * this.rnd()
    this.obs = head.getScene().onAfterAnimationsObservable.add(() => this.step())
  }

  private pick(r: readonly [number, number]) {
    return r[0] + (r[1] - r[0]) * this.rnd()
  }

  private startBurst() {
    this.state = "rajada"
    this.bt = 0
    this.plan = []
    const sp = this.tune.speed ?? 1
    let at = 0
    for (let k = 0; k < EAR.twitches; k++) {
      const d = this.pick(EAR.dur) / sp
      this.plan.push([at, d, this.pick(EAR.deg) * (this.tune.amp ?? 1) * deg])
      at += d + this.pick(EAR.gap) / sp
    }
    this.left = at + 0.25 // deixa a mola assentar antes da pausa
    const solo = this.ears.length > 1 && this.rnd() < EAR.solo ? Math.floor(this.rnd() * this.ears.length) : -1
    for (let i = 0; i < this.ears.length; i++) {
      this.ears[i].on = solo < 0 || solo === i
      this.ears[i].delay = solo < 0 ? this.rnd() * EAR.skew : 0
    }
  }

  /** alvo "para trás" (rad) no tempo `u` da rajada */
  private target(u: number) {
    for (const [a, d, amp] of this.plan) {
      if (u >= a && u < a + d) return amp * Math.sin((Math.PI * (u - a)) / d)
    }
    return 0
  }

  private step() {
    if (!this.live()) {
      for (const e of this.ears) e.pv = e.ov = e.tv = 0
      return
    }
    const scene = this.head.getScene()
    const dt = Math.min(0.05, scene.useConstantAnimationDeltaTime ? 0.016 : scene.getEngine().getDeltaTime() / 1000)
    if (this.manual) {
      for (const e of this.ears) {
        const m = this.manual[e.sign > 0 ? "L" : "R"] ?? { p: 0, o: 0 }
        this.apply(e, m.p * deg, m.o * deg * e.sign, (m.t ?? 0) * deg)
      }
      return
    }
    this.left -= dt
    if (this.state === "rajada") this.bt += dt
    if (this.left <= 0) {
      if (this.state === "pausa") this.startBurst()
      else {
        this.state = "pausa"
        this.left = this.pick(EAR.pause)
      }
    }
    const out = this.tune.out ?? EAR.out
    const lim = EAR.maxDeg * deg
    const sub = Math.max(2, Math.ceil(dt / 0.004))
    const h = dt / sub
    const w1 = 2 * Math.PI * EAR.spring.hz
    const z1 = EAR.spring.damp
    const w2 = 2 * Math.PI * EAR.tip.hz
    const z2 = EAR.tip.damp
    const fol = EAR.tip.follow * (this.tune.tip ?? 1)
    for (const e of this.ears) {
      for (let i = 0; i < sub; i++) {
        const u = this.bt - dt + (i + 1) * h - e.delay
        const tp = this.state === "rajada" && e.on ? this.target(u) : 0
        e.pv += (w1 * w1 * (tp - e.p) - 2 * z1 * w1 * e.pv) * h
        e.p += e.pv * h
        e.ov += (w1 * w1 * (tp * out * e.sign - e.o) - 2 * z1 * w1 * e.ov) * h
        e.o += e.ov * h
        e.tv += (w2 * w2 * (fol * e.p - e.t) - 2 * z2 * w2 * e.tv) * h
        e.t += e.tv * h
      }
      e.p = Math.max(-lim, Math.min(lim, e.p))
      e.o = Math.max(-lim, Math.min(lim, e.o))
      e.t = Math.max(-lim, Math.min(lim, e.t))
      // para fora: no frame da orelha, girar +z leva a ponta para +x do personagem (fora na L, dentro na R: e.sign)
      this.apply(e, e.p, e.o, e.t)
    }
  }

  private apply(e: EarState, p: number, o: number, t: number) {
    const [b1, b2] = e.bones
    Quaternion.RotationYawPitchRollToRef(0, p, o, this.q)
    e.rest[0].multiplyToRef(this.q, b1.rotationQuaternion!)
    Quaternion.RotationAxisToRef(Vector3.RightReadOnly as Vector3, t, this.q2)
    e.rest[1].multiplyToRef(this.q2, b2.rotationQuaternion!)
  }

  dispose() {
    this.head.getScene().onAfterAnimationsObservable.remove(this.obs)
  }
}
