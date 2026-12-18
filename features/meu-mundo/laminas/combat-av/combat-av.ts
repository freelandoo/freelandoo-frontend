// features/meu-mundo/laminas/combat-av/combat-av.ts — o motor ÚNICO de corpo + efeito + som (piloto Combat AV, 07/12).
//
// Um poder é uma FICHA (SkillAv) com marcas no tempo. As marcas vêm dos EVENTOS DA REGRA
// (sim/fight.ts, re-simulada pelo servidor) — nunca de um relógio próprio:
//
//   cast    a regra aceitou a habilidade (evento "skill")       → gesto começa, carga, som de preparo
//   spawn   o projétil nasceu ("wave")                          → forma principal aparece, laço de viagem
//   track   o projétil andou (cada quadro, posição da regra)    → a forma segue
//   impact  acertou/acabou ("waveEnd", fim da investida)        → impacto, transiente do som
//   hit     o escudo levou golpe                                → reação local
//   end     a regra encerrou ("shieldEnd") ou o efeito se apagou → dissipação, rabo do som
//
// O Poder Máximo usa as mesmas marcas por dentro de um AbilityScript (director.ts): o relógio do
// diretor É o `p.t` da regra, então o impacto desenhado cai no passo do dano, com câmera lenta.
//
// Para cada marca a ficha diz: qual trecho de clipe o corpo toca (o jogo chama hero.boxeAct),
// que pose procedural soma (motion.ts), que camadas de som tocam (sfx-layers.ts) e o que o
// efeito faz (kits/*). Tudo nasce no warm(); stopAll() corta corpo, efeito e som no mesmo quadro.
//
// 07/12 (elenco): todo corpo fora do ringue tem ficha — à mão (Zephyra, Golem) ou montada pela
// receita da família + arquétipo (family/kit.ts). Slot sem clipe/som carregado cai no antigo.

import type { Scene } from "@babylonjs/core/scene"
import type { Observer } from "@babylonjs/core/Misc/observable"
import type { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import type { CamKey, TimeKey } from "../abilities/director"
import type { QualityTier } from "../../engine/quality"
import { SfxLayers, type SfxCue } from "./sfx-layers"
import { MotionLayer, type MotionProfile, type PoseKey } from "./motion"

export type AvSlot = "slash" | "dash" | "shield" | "ult"
export type AvMark = "cast" | "spawn" | "impact" | "hit" | "end"

export interface MarkArgs {
  /** Onde (mundo). cast = pés de quem lança; spawn/impact = o projétil; hit = ponto atingido. */
  at: Vector3
  /** Direção (rad, eixo do jogo). */
  facing: number
  /** Mão que lança, se o corpo já carregou (cast). */
  hand?: Vector3 | null
  /** Alvo mais perto no leque à frente (cast do Poder), para o efeito cair NELE; sem = à frente na distância de sempre. */
  aim?: Vector3 | null
  /** Id do projétil (Corte), para seguir mais de um. */
  id?: number
}

/** O efeito de UMA habilidade de um personagem (kits/*.ts). Nasce no warm, vive para sempre. */
export interface SkillFx {
  mark(m: AvMark, a: MarkArgs): void
  track?(id: number, at: Vector3): void
  /** Um quadro; false = nada mais no ar. */
  step(dt: number): boolean
  /** Relógio da REGRA (`p.t` do Poder, pelo diretor): quem tem linha do tempo longa anda por ele (câmera lenta não dessincroniza). */
  clock?(t: number): void
  stop(): void
  dispose(): void
  /** Peças que chegam por arquivo (load-model.ts): o warm espera (máx. 8 s) para o 1º golpe não sair sem elas. */
  ready?: Promise<unknown>
}

export interface ClipSeg {
  clip: string
  from: number
  to: number
  /** Segundos do trecho, quando não é a duração inteira da regra (golpe que bate no FIM do clipe: toca curto e volta à guarda). */
  dur?: number
}

/** De onde vem o movimento do corpo: biblioteca Mixamo (de sempre) ou clipes do Kimodo (gerados offline, 07/12). */
export type BodySource = "mixamo" | "kimodo"

export interface SkillAv {
  /** Nome que o jogador vê é o do registry; aqui só a apresentação. */
  slot: AvSlot
  /** Trecho de clipe que o corpo toca na marca cast (biblioteca inteira; a regra dá a duração). */
  body?: ClipSeg
  /** O mesmo gesto em clipe do Kimodo (anim-kimodo-*.glb). */
  kimodo?: ClipSeg
  /** A pose procedural soma também sobre o clipe do Kimodo (clipe com direção travada, que perdeu a torção). Sem isto, só no Mixamo. */
  kimodoPose?: boolean
  /** Pose somada por cima, no relógio da habilidade (0 = cast). */
  pose?: PoseKey[]
  /** Camadas de som por marca. */
  sfx: Partial<Record<AvMark, SfxCue[]>>
  /** Laços que a marca end (ou impact) desliga. */
  loops?: string[]
  /** Monta o efeito (no warm). */
  fx: (ctx: AvContext) => SkillFx
  /**
   * Diretor Cinematográfico (07/12): a ficha é DONA do Poder inteiro — o grande final antigo
   * (signature-fx, coluna, círculo no chão, quadro de anime tingindo a tela) não toca; a câmera
   * vem daqui (AbilityDirector, mistura sobre a câmera do jogo; o "calmo" zera).
   */
  own?: { camera: CamKey[]; time?: TimeKey[]; closeUntil?: number }
  /** 18/12: o Corte recebe a marca "hit" (ponto do adversário) quando a onda acerta alguém — a onda segue até o fim do alcance. */
  hitMark?: boolean
  /** Show na luta: o número do dano sai em parcelas (efeito que acerta várias vezes) — espera, intervalo e quantas. Só na tela. */
  drip?: { wait: number; every: number; parts: number }
}

export interface AvContext {
  scene: Scene
  tier: QualityTier
  /** Câmera ativa (fitas que viram de frente, clarões). */
  eye: () => Vector3
  /** Tranco de câmera e parada no impacto (o jogo dá; o Studio simula). Respeitam o "calmo". */
  shake: (n: number) => void
  hitStop: (s: number) => void
  /** Altura do corpo (m): escudo, aura e rastro acompanham o tamanho (1,5 m do Suricato a 4 m do Golem). */
  bodyHeight: () => number
  /** 08/12: de onde sai o poder de quem lança com as MÃOS (Brasa, Manopla), a cada quadro; sem = à frente do peito. */
  hand?: () => Vector3 | null
  /** 17/12: posição de um osso de quem lança (mão erguida do Poder do vampiro). */
  bone?: (name: string) => Vector3 | null
  /** Malhas do corpo de quem lança (duplo/estátua da pose de agora). Sem = o efeito usa um cartão. */
  body?: () => AbstractMesh[]
  /** Escurece o fundo (1 = normal). Sem = não escurece. */
  dim?: (k: number) => void
  /**
   * Golem: leva as duas pedras dos ombros (os anciãos, float-stones.ts) para `a` e `b`; null = de volta.
   * true = o jogo moveu as dele (o efeito não desenha cópia).
   */
  elders?: (a: Vector3 | null, b: Vector3 | null, grow?: number) => boolean
  /**
   * 08/12: o efeito é do INIMIGO (o monstro na luta). O Máximo encolhe o escudo (3× de um corpo de 4 m punha a
   * câmera de quem joga dentro de uma placa) e não escurece o mundo.
   */
  foe?: boolean
}

export interface AvKit {
  id: string
  /** Corpos que usam esta ficha. */
  bodies: string[]
  profile: MotionProfile
  /** Conjunto de clipes do corpo na luta (guarda, vitória, golpes básicos) — substitui o do boxe. */
  moves?: { guard: string; win: string }
  /** Guarda em clipe do Kimodo (laço), quando o corpo vem do Kimodo. */
  kimodoMoves?: { guard: string }
  skills: Partial<Record<AvSlot, SkillAv>>
  /** Todas as camadas de som (para baixar no warm). */
  sounds: string[]
  /** Texturas que o kit carrega (para o Studio mostrar). */
  textures: string[]
}

interface Live {
  slot: AvSlot
  fx: SkillFx
  clock: number
  on: boolean
}

export class CombatAv {
  readonly sfx = new SfxLayers()
  readonly motion: MotionLayer
  private live = new Map<AvSlot, Live>()
  private obs: Observer<Scene> | null = null
  private disposed = false
  /** Combat Studio: multiplica o dt dos efeitos (0 = pausa). */
  speed = 1
  /** Origem do movimento do corpo (o Studio compara; o jogo decide pela aprovação do Alex). */
  bodySource: BodySource = "mixamo"
  /** O clipe existe no corpo? (arquivo do Kimodo não baixou = cai no trecho Mixamo ou no gesto antigo). */
  clipOk: (clip: string) => boolean = () => true

  constructor(
    readonly kit: AvKit,
    private readonly ctx: AvContext,
  ) {
    this.motion = new MotionLayer(ctx.scene, kit.profile, ctx.tier)
  }

  has(slot: AvSlot) {
    return !!this.kit.skills[slot]
  }

  body(slot: AvSlot): ClipSeg | null {
    const s = this.kit.skills[slot]
    if (this.bodySource === "kimodo" && s?.kimodo && this.clipOk(s.kimodo.clip)) return s.kimodo
    return s?.body && this.clipOk(s.body.clip) ? s.body : null
  }

  /** A ficha tem som carregado para esta marca? Sem = o jogo toca o som antigo (família sem banco ainda). */
  hasSound(slot: AvSlot, m: AvMark) {
    return (this.kit.skills[slot]?.sfx[m] ?? []).some((c) => this.sfx.has(c.id))
  }

  /** Clipe de guarda (laço) na origem escolhida. */
  guard(): string | null {
    if (this.bodySource === "kimodo" && this.kit.kimodoMoves && this.clipOk(this.kit.kimodoMoves.guard)) return this.kit.kimodoMoves.guard
    return this.kit.moves?.guard ?? null
  }

  /** Monta todos os efeitos e baixa os sons (tela de versus: há tempo). */
  async warm() {
    const scene = this.ctx.scene
    const mats0 = new Set(scene.materials)
    const tex0 = new Set(scene.textures)
    for (const [slot, s] of Object.entries(this.kit.skills) as [AvSlot, SkillAv][]) {
      if (this.live.has(slot)) continue
      try {
        this.live.set(slot, { slot, fx: s.fx(this.ctx), clock: 0, on: false })
      } catch (err) {
        console.warn("[meu-mundo] combat-av não montou", this.kit.id, slot, err)
      }
    }
    // Prova de 07/12: sem isto o PRIMEIRO golpe saía invisível (textura ainda baixando = material
    // "não pronto" = o Babylon pula a malha). Espera as texturas do kit e compila cada material
    // na malha dele antes da luta começar (máx. 8 s; se faltar, o golpe só sai sem aquela camada).
    const until = (p: Promise<unknown>) => Promise.race([p, new Promise((r) => setTimeout(r, 8000))])
    await until(Promise.all([...this.live.values()].map((l) => l.fx.ready?.catch(() => undefined))))
    const texs = scene.textures.filter((t) => !tex0.has(t) && !t.isReady())
    const mats = scene.materials.filter((m) => !mats0.has(m))
    await Promise.all([
      until(Promise.all(texs.map((t) => new Promise<void>((r) => (t.isReady() ? r() : (t as { onLoadObservable?: { addOnce: (f: () => void) => void } }).onLoadObservable?.addOnce(() => r()) ?? r()))))),
      this.sfx.warm(this.kit.sounds),
    ])
    await until(
      Promise.all(
        mats.map((m) => {
          const mesh = scene.meshes.find((x) => x.material === m)
          // malha com instâncias (lascas) compila a variante instanciada: é a que desenha
          return mesh ? m.forceCompilationAsync(mesh, { useInstances: (mesh as { hasInstances?: boolean }).hasInstances === true }).catch(() => undefined) : undefined
        }),
      ),
    )
  }

  /** Uma marca da regra chegou. */
  mark(slot: AvSlot, m: AvMark, a: MarkArgs) {
    if (this.disposed) return
    const s = this.kit.skills[slot]
    const l = this.live.get(slot)
    if (!s || !l) return
    if (m === "cast") {
      l.clock = 0
      if (s.pose && !(this.bodySource === "kimodo" && s.kimodo && !s.kimodoPose && this.clipOk(s.kimodo.clip))) this.motion.playPose(s.pose, () => l.clock)
    }
    for (const c of s.sfx[m] ?? []) this.sfx.play(c)
    if ((m === "impact" || m === "end") && s.loops) for (const id of s.loops) this.sfx.stopLoop(id, m === "impact" ? 0.06 : 0.3)
    try {
      l.fx.mark(m, a)
    } catch (err) {
      console.warn("[meu-mundo] combat-av marca falhou", slot, m, err)
    }
    l.on = true
    this.listen()
  }

  /** A ficha é dona do Poder (ver SkillAv.own). */
  owns(slot: AvSlot) {
    return !!this.kit.skills[slot]?.own && this.live.has(slot)
  }

  /** Relógio da regra para quem tem linha do tempo (o diretor chama a cada quadro). */
  clock(slot: AvSlot, t: number) {
    try {
      this.live.get(slot)?.fx.clock?.(t)
    } catch (err) {
      console.warn("[meu-mundo] combat-av relógio falhou", slot, err)
    }
  }

  track(slot: AvSlot, id: number, at: Vector3) {
    this.live.get(slot)?.fx.track?.(id, at)
  }

  private listen() {
    if (this.obs) return
    this.obs = this.ctx.scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.05, this.ctx.scene.getEngine().getDeltaTime() / 1000) * this.speed
      let any = false
      for (const l of this.live.values()) {
        if (!l.on) continue
        l.clock += dt
        try {
          l.on = l.fx.step(dt)
        } catch (err) {
          console.warn("[meu-mundo] combat-av parou", l.slot, err)
          l.fx.stop()
          l.on = false
        }
        any ||= l.on
      }
      if (!any && this.obs) {
        this.ctx.scene.onBeforeRenderObservable.remove(this.obs)
        this.obs = null
      }
    })
  }

  /** Corta tudo no mesmo quadro: efeito, som e pose (golpe cancelado, morte, fim de luta). */
  stopAll() {
    for (const l of this.live.values()) {
      l.fx.stop()
      l.on = false
    }
    this.sfx.stopAll()
    this.motion.stopPose()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stopAll()
    if (this.obs) this.ctx.scene.onBeforeRenderObservable.remove(this.obs)
    this.obs = null
    for (const l of this.live.values()) l.fx.dispose()
    this.live.clear()
    this.sfx.dispose()
    this.motion.dispose()
  }
}
