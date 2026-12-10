// Asas batendo (10/12, Alex sobre o Brasa adulto pairando: "elas não param, mas batem bem devagar, e às vezes um pouco
// mais rápido e quando acelera mais rápido ainda, mas mesmo o mais rápido de todo não é tão rápido assim").
//
// Para corpos com ossos `WingL1…3` / `WingR1…3` (filhos do mixamorig:Spine2, rotação GLOBAL de repouso = eixos do modelo:
// x lado, y cima, z frente; pipeline/rigging/add_wing_chain.py). Nenhum clipe anima esses ossos: depois das animações,
// cada quadro, a rotação deles é escrita aqui (repouso × batida, absoluta, não acumula).
//
//  - frequência: base sorteada por instância (~0,45 Hz: quase uma batida a cada 2 s) + de vez em quando uma rajada
//    sorteada (+30–60% por 2–5 s, entra e sai suave) + andar/acelerar (velocidade e aceleração para a frente do
//    quadril, medidas como no rabo), com TETO baixo (~1,0–1,2 Hz). A frequência persegue o alvo devagar e a FASE é
//    integrada (fase += f·dt): mudar de ritmo nunca dá tranco.
//  - forma: em volta do eixo da frente (z) na raiz, a descida leva 40% do ciclo e a subida 60%; um pouco para a frente
//    na descida e para trás na subida; os ossos 2 e 3 vêm atrasados e a ponta dobra para baixo na subida. As duas asas
//    juntas, espelhadas. Mais aberta (amplitude maior) quando bate mais rápido.
//  - `bob()`: sobe-desce do corpo no ritmo da batida (o pairar do avatars.ts usa no lugar do seno fixo).
// Só rotação local; nunca posição, colisão ou regra.
import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { HipMotion, mulberry32 } from "./tail-sway"

/** Corpos com asas batendo (precisam dos ossos Wing* no GLB). */
export const WING_FLAP_BODIES: ReadonlySet<string> = new Set([
  "vampiro_brasa",
  // 10/12 (Alex: "faça todos que tem asas mexer assim"): GLB com nome novo em clan-lines.ts LINE_GLB_TAG
  "vampira_brasa", "vampiro_brasa_jovem", "vampira_brasa_jovem",
  "vampiro_rochedo_jovem", "vampira_rochedo_jovem", "vampiro_rochedo", "vampira_rochedo",
  "aeryn", "aeryn_jovem",
  "mon_abutre", "mon_condor", "mon_corvo", "mon_gaviao", "mon_pardal",
])

/**
 * Ajuste por corpo (só forma da batida; o resto é o `WING`). A asa do Brasa nasce em pé e bate para baixo e para fora;
 * a do Aeryn adulto e a dos pássaros que a usam como capa nascem CAÍDAS atrás das costas: com o centro do Brasa
 * (−19° na ponta) as penas de baixo entram nas pernas. Nelas a batida abre para fora (centro positivo) e quase não dobra.
 */
export type WingTune = { amp?: readonly number[]; center?: readonly number[]; fold?: readonly number[]; sweep?: number }
export const WING_BODY: Readonly<Record<string, WingTune>> = {
  aeryn: { amp: [7, 4, 3], center: [7, 3, 2], fold: [0, 2, 3], sweep: 4 },
  aeryn_jovem: { amp: [9, 5, 4], center: [6, 3, 2], fold: [0, 3, 4] },
  // pássaros: a asa guarda parte do peso do braço (add_wing_chain --keep k: 0,3; condor 0,5) e bate k a menos —
  // amplitude e centro divididos por (1 − k). Abutre e corvo têm asa caída (como o Aeryn); gavião e pardal, para fora.
  mon_abutre: { amp: [10, 6, 4], center: [10, 4, 3], fold: [0, 3, 4], sweep: 6 },
  mon_corvo: { amp: [10, 6, 4], center: [10, 4, 3], fold: [0, 3, 4], sweep: 6 },
  mon_condor: { amp: [16, 9, 7], center: [-4, -2, 0], fold: [0, 6, 10], sweep: 8 },
  mon_gaviao: { amp: [15, 8, 7], center: [-14, -7, -6], fold: [0, 7, 12], sweep: 8 },
  mon_pardal: { amp: [15, 8, 7], center: [-14, -7, -6], fold: [0, 7, 12], sweep: 8 },
}

/** Ajuste do movimento (Hz, s, graus). */
export const WING = {
  /** frequência de base, sorteada por instância */
  base: [0.4, 0.5] as const,
  /** teto, sorteado por instância ("nem o mais rápido é tão rápido") */
  max: [1.0, 1.2] as const,
  /** calmaria entre rajadas, duração da rajada e quanto ela acelera (fração da base) */
  calm: [5, 12] as const,
  gust: [2, 5] as const,
  boost: [0.3, 0.6] as const,
  /** andar: Hz por m/s; acelerar: Hz por m/s² (só para a frente) */
  perSpeed: 0.08,
  perAccel: 0.12,
  /** constante de tempo (s) da frequência subindo e descendo */
  rise: 0.7,
  fall: 1.6,
  /** fração do ciclo na descida */
  down: 0.4,
  /**
   * amplitude e centro por osso (graus, em volta do eixo da frente). As asas do Brasa já nascem em pé: no alto da batida
   * a asa volta quase ao desenho (soma dos centros + amplitudes ≈ +2°; mais que isso as pontas se cruzam por cima da
   * cabeça) e a batida larga é para baixo e para fora (≈ −40° na ponta).
   */
  amp: [11, 6, 5] as const,
  center: [-10, -5, -4] as const,
  /** quanto abre a mais batendo no teto (fração) */
  ampFast: 0.35,
  /** frente/trás na raiz (graus; frente na descida) */
  sweep: 6,
  /** atraso de fase dos ossos 2 e 3 (fração do ciclo) e dobra da ponta na subida (graus) */
  lag: [0, 0.08, 0.16] as const,
  fold: [0, 5, 9] as const,
  /** sobe-desce do pairar no ritmo da batida (fração do HOVER_BOB.amp; 1 = igual ao seno fixo) */
  bob: 1,
}

const deg = Math.PI / 180

/** Ossos das asas (esquerda e direita, da raiz para a ponta); null = corpo sem asas com osso. */
export function findWingBones(root: TransformNode): { L: TransformNode[]; R: TransformNode[] } | null {
  const all = root.getDescendants(false) as TransformNode[]
  const side = (s: "L" | "R") =>
    all.filter((n) => new RegExp(`^Wing${s}\\d+$`).test(n.name)).sort((a, b) => Number(a.name.slice(5)) - Number(b.name.slice(5)))
  const L = side("L"),
    R = side("R")
  return L.length && L.length === R.length ? { L, R } : null
}

/**
 * Forma da batida no ciclo u ∈ [0,1): +1 em cima, −1 embaixo. A descida (0…down) é mais curta, então mais rápida e
 * forte; a subida (down…1) mais lenta. Derivada zero nos dois extremos (sem quina).
 */
export function flapShape(u: number, down = WING.down): number {
  u -= Math.floor(u)
  return u < down ? Math.cos((Math.PI * u) / down) : -Math.cos((Math.PI * (u - down)) / (1 - down))
}

/** 0…1 só na subida (pico no meio dela): a ponta dobra para baixo enquanto a base sobe. */
function upness(u: number, down = WING.down): number {
  u -= Math.floor(u)
  return u < down ? 0 : Math.sin((Math.PI * (u - down)) / (1 - down))
}

export class WingFlap {
  private readonly rnd: () => number
  private readonly obs: Observer<Scene>
  private readonly m: HipMotion
  private readonly rest: Quaternion[][]
  private readonly qa = new Quaternion()
  private readonly qb = new Quaternion()
  readonly base: number
  readonly max: number
  private readonly amp: readonly number[]
  private readonly center: readonly number[]
  private readonly fold: readonly number[]
  private readonly sweep: number
  /** fase em ciclos (integrada) */
  phase: number
  /** frequência atual (Hz), já suavizada, e o alvo dela */
  hz: number
  target: number
  // rajadas
  gusting = false
  private left: number
  private dur = 1
  private boost = 0
  private t = 0
  gustEnv = 0
  /** Último ângulo escrito por osso da asa esquerda, em graus em volta da frente (harness/gráfico). */
  readonly angles: number[] = []
  /** Parâmetro de prova (harness): ângulos fixos por osso em graus ({z, x}), no lugar da batida. */
  manual: { x: number; z: number }[] | null = null

  constructor(
    private readonly bones: { L: TransformNode[]; R: TransformNode[] },
    hips: TransformNode,
    /** false = longe/fora da tela/descartado: não mexe (a pose fica) e a medida do quadril recomeça ao voltar. */
    private readonly live: () => boolean,
    seed = Math.floor(Math.random() * 2 ** 32),
    /** corpo (ajuste em WING_BODY) */
    body = "",
  ) {
    this.rnd = mulberry32(seed)
    const tune = WING_BODY[body] ?? {}
    this.amp = tune.amp ?? WING.amp
    this.center = tune.center ?? WING.center
    this.fold = tune.fold ?? WING.fold
    this.sweep = tune.sweep ?? WING.sweep
    this.m = new HipMotion(hips)
    for (const b of [...bones.L, ...bones.R]) if (!b.rotationQuaternion) b.rotationQuaternion = Quaternion.Identity()
    this.rest = [bones.L, bones.R].map((s) => s.map((b) => b.rotationQuaternion!.clone()))
    this.base = this.pick(WING.base)
    this.max = this.pick(WING.max)
    this.hz = this.target = this.base
    this.phase = this.rnd()
    this.left = this.pick(WING.calm) * this.rnd()
    this.obs = hips.getScene().onAfterAnimationsObservable.add(() => this.step())
  }

  private pick(r: readonly [number, number]) {
    return r[0] + (r[1] - r[0]) * this.rnd()
  }

  /** Sobe-desce do corpo pairando, −1…+1: sobe logo depois da descida da asa (o empurrão), desce na subida. */
  bob(): number {
    return -flapShape(this.phase - 0.15)
  }

  /** 0 = batida de base, 1 = no teto. */
  get drive(): number {
    return Math.min(1, Math.max(0, (this.hz - this.base) / Math.max(0.05, this.max - this.base)))
  }

  private step() {
    if (!this.live()) {
      this.m.reset()
      return
    }
    const scene = this.m.hips.getScene()
    // relógio das animações: com o tempo fixo do Babylon (harness), 16 ms por quadro
    const dt = Math.min(0.05, scene.useConstantAnimationDeltaTime ? 0.016 : scene.getEngine().getDeltaTime() / 1000)
    if (this.manual) {
      ;(["L", "R"] as const).forEach((s, si) =>
        this.bones[s].forEach((b, k) => {
          const mm = this.manual![k] ?? { x: 0, z: 0 }
          this.write(b, this.rest[si][k], (si ? -1 : 1) * mm.z * deg, mm.x * deg)
        }),
      )
      return
    }
    this.m.update(dt)
    // rajada: calmaria → rajada (envelope sen², entra e sai suave) → calmaria…
    this.left -= dt
    this.t += dt
    if (this.left <= 0) {
      this.gusting = !this.gusting
      this.t = 0
      if (this.gusting) {
        this.dur = this.left = this.pick(WING.gust)
        this.boost = this.pick(WING.boost)
      } else this.left = this.pick(WING.calm)
    }
    this.gustEnv = this.gusting ? Math.sin(Math.PI * Math.min(1, this.t / this.dur)) ** 2 : 0
    const speed = Math.hypot(this.m.vel.x, this.m.vel.z)
    const accel = Math.max(0, this.m.acc.z)
    this.target = Math.min(this.max, this.base * (1 + this.boost * this.gustEnv) + WING.perSpeed * speed + WING.perAccel * accel)
    const tau = this.target > this.hz ? WING.rise : WING.fall
    this.hz += (this.target - this.hz) * (1 - Math.exp(-dt / tau))
    this.phase += this.hz * dt
    if (this.phase > 1e4) this.phase -= Math.floor(this.phase)
    const open = 1 + WING.ampFast * this.drive
    const n = this.bones.L.length
    for (let k = 0; k < n; k++) {
      const u = this.phase - (WING.lag[k] ?? WING.lag[WING.lag.length - 1])
      const a = (this.amp[k] ?? this.amp[this.amp.length - 1]) * open
      const z = a * flapShape(u) + ((this.center[k] ?? 0) - (this.fold[k] ?? 0) * upness(u)) * open
      // frente na descida (x negativo leva a asa para a frente), para trás na subida
      const x = k === 0 ? this.sweep * flapShape(u) : 0
      this.angles[k] = z
      this.write(this.bones.L[k], this.rest[0][k], z * deg, x * deg)
      this.write(this.bones.R[k], this.rest[1][k], -z * deg, x * deg)
    }
  }

  /** rotação local = repouso × (z em volta da frente) × (x em volta do lado), nos eixos do modelo */
  private write(b: TransformNode, rest: Quaternion, z: number, x: number) {
    Quaternion.RotationAxisToRef(Vector3.Forward(false), z, this.qa)
    Quaternion.RotationAxisToRef(Vector3.Right(), x, this.qb)
    this.qa.multiplyInPlace(this.qb)
    rest.multiplyToRef(this.qa, b.rotationQuaternion!)
  }

  dispose() {
    this.obs.remove()
  }
}
