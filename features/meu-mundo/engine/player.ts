// features/meu-mundo/engine/player.ts
//
// Personagens do bairro.
//
//  - `Character`: o corpo visível (avatar animado + sombra falsa + etiqueta),
//    com troca de corpo SEM recarregar o bairro: o corpo novo é carregado
//    antes de o anterior sair, e se o novo falhar o antigo fica. 02/12 (Alex:
//    "tira esse boneco do código"): sem boneco provisório — enquanto o avatar
//    não chega, só a sombra; quem entra numa cena espera o avatar na tela de
//    carregamento.
//  - `LocalPlayer`: o personagem de quem joga. Move-se NA HORA com a mesma
//    regra do servidor (motion.ts) e converge suavemente para a posição que o
//    servidor confirmou — sem teleporte, sem velocidade arbitrária.
//  - `RemotePlayer`: outro morador. Interpola a posição recebida da sala.

import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import type { Scene } from "@babylonjs/core/scene"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { Plane } from "@babylonjs/core/Maths/math.plane"
import type { Camera } from "@babylonjs/core/Cameras/camera"
import type { QualityProfile } from "./quality"
import { type Box2 } from "./collision"
import { RemoteWalker, type WalkerPose } from "./remote-walker"
import { SpeechBubble } from "./speech-bubble"
import { NpcBang } from "./npc-bang"
import { AvatarLibrary, AvatarRig, makeNameTag, makeShadow, newHolder, type BoxeBase, type BoxeClip, type GincanaPose, type IdleStyle, type PlacePose } from "./avatars"
import { myIdle, onMyIdle } from "./my-idle"
import { lerpAngle, step, type Body, type Intent, type MotionProfile, type MoveState } from "./motion"
import type { BodyId } from "../types"
import { bodyHeight, myHeight, onMyHeight } from "../heights"
import { WalkReconciler } from "./walk-sync"
import { airPose, Hop } from "./jump"
import { parseEmote } from "./anim-machine"

/** Nome 30 cm acima da cabeça; balão de fala 82 cm (era 2,1 e 2,62 com 1,8 m). */
const TAG_ABOVE = 0.3
const BUBBLE_ABOVE = 0.82

let seq = 0

export class Character {
  readonly holder: TransformNode
  /** Escala da altura de agora (2026-11-02): o modelo fica aqui dentro; nome e balão ficam no holder. */
  private readonly sizer: TransformNode
  /** Altura de agora (m); 0 = a do modelo. */
  private heightNow = 0
  private unsubHeight: (() => void) | null = null
  private unsubIdle: (() => void) | null = null
  /** 02/12: qual parado (personalidade, triste, velho); null = o de sempre com variações. */
  private idle: IdleStyle | null = null
  private rig: AvatarRig | null = null
  private readonly shadow: InstancedMesh
  private tag: { mesh: Mesh; dispose: () => void } | null = null
  /** Balão de fala (mm3d-32): criado só na primeira fala. */
  private bubble: SpeechBubble | null = null
  private loadToken = 0
  private disposed = false
  /** 02/12: o primeiro avatar terminou (carregou ou falhou) — a cena só abre depois disto. */
  readonly firstLoad: Promise<void>
  body: BodyId
  /** Cores (mm3d-36): código look da sala ("" = textura original). */
  look = ""
  move: MoveState = 0
  speed = 0
  /** Ritmo < 1 (cansado/exausto, mm3d-13): poses curvadas. */
  tired = false
  /** Indisposto (mm3d-28, `sk` da sala): pose de quem passa mal; vence o cansado. */
  unwell = false
  /** Pedido de quem chama (carro, outro andar). */
  private shown = true
  /** Além do corte de distância (mm3d-19). */
  private culled = false
  /** Selecionado por quem joga (mm3d-31): a cápsula do destaque toma o lugar do nome. */
  private tagHidden = false
  /** 02/12: o "!" amarelo de conversa nova (só NPC). */
  private bang: NpcBang | null = null
  private tagNear = true
  /** Disco de contato ligado (some quando o personagem lança sombra real, `char-shadows.ts`). */
  private contact = true

  constructor(
    private readonly scene: Scene,
    private readonly lib: AvatarLibrary,
    mats: { shadow: StandardMaterial },
    body: BodyId,
    name: string | null,
    mine: boolean,
    look = "",
  ) {
    const id = ++seq
    this.holder = newHolder(scene, `mm-char-${id}`)
    this.sizer = new TransformNode(`mm-char-size-${id}`, scene)
    this.sizer.parent = this.holder
    this.shadow = makeShadow(scene, mats.shadow, `mm-char-shadow-${id}`)
    if (name) {
      this.tag = makeNameTag(scene, name, mine)
      this.tag.mesh.parent = this.holder
      this.tag.mesh.position.y = bodyHeight(body) + TAG_ABOVE
    }
    this.body = body
    this.look = look
    // O meu personagem: a minha altura de agora, em qualquer cena (heights.ts).
    if (mine) {
      this.heightNow = myHeight()
      this.unsubHeight = onMyHeight(() => this.setHeight(myHeight()))
      this.idle = myIdle()
      this.unsubIdle = onMyIdle(() => this.setIdleStyle(myIdle()))
    }
    this.applyHeight()
    this.firstLoad = this.setBody(body, true)
  }

  /** Qual parado este personagem usa (o meu vem da loja my-idle; NPC velho = IdleOld). */
  setIdleStyle(style: IdleStyle | null) {
    this.idle = style
    if (this.rig) this.rig.idleStyle = style
  }

  /** O corpo toca os parados de verdade (quem soma respiração por código pula). */
  get realIdle() {
    return !!this.rig?.hasIdles
  }

  /** Altura de agora (m); quem cresce (jovem/adulto das classes) chega aqui pela sala. */
  get height() {
    return this.heightNow > 0 ? this.heightNow : bodyHeight(this.body)
  }

  setHeight(h: number) {
    const v = h > 0 ? h : 0
    if (Math.abs(v - this.heightNow) < 0.005) return
    this.heightNow = v
    this.applyHeight()
  }

  /** O modelo escala para a altura de agora; nome e balão vão para cima da cabeça. */
  private applyHeight() {
    this.sizer.scaling.setAll(this.heightNow > 0 ? this.heightNow / bodyHeight(this.body) : 1)
    if (this.tag) this.tag.mesh.position.y = this.height + TAG_ABOVE
    this.bang?.setY(this.bangY())
    this.bubble?.setY(this.height + BUBBLE_ABOVE)
  }

  /** Troca o corpo (e/ou as cores) preservando posição, orientação e movimento. */
  async setBody(body: BodyId, force = false, look = this.look) {
    if (!force && body === this.body && look === this.look && this.rig) return
    this.body = body
    // Nome, balão e escala acompanham a altura (a do modelo muda com o corpo).
    this.applyHeight()
    this.look = look
    const token = ++this.loadToken
    let next: AvatarRig
    try {
      next = await this.lib.create(body, look)
    } catch (err) {
      if (!this.disposed) console.warn("[meu-mundo] avatar não carregou", body, err)
      return
    }
    if (this.disposed || token !== this.loadToken) {
      next.dispose()
      return
    }
    next.setParent(this.sizer)
    next.pose = this.pose
    next.boxe = this.boxeBase
    next.fightHover = this.fightHover
    next.gincana = this.gincanaPose
    next.idleStyle = this.idle
    next.update(0, this.move, this.speed, this.tired, this.unwell)
    if (this.parked) next.setFrozen(true)
    if (this.gripFn) next.setGrips(this.gripFn)
    const prev = this.rig
    this.rig = next
    prev?.dispose()
  }

  /** Cores novas (mm3d-36): recria o avatar com a textura pintada. */
  setLook(look: string) {
    return this.setBody(this.body, false, look)
  }

  /** `groundY`: chão sob quem está no ar (Paint, mm3d-35); sem chão embaixo, a sombra some na névoa. */
  place(x: number, z: number, facing: number, y = 0, groundY = y) {
    this.holder.position.set(x, y, z)
    this.holder.rotation.y = facing
    this.shadow.position.set(x, (Number.isFinite(groundY) ? groundY : y - 400) + 0.09, z)
  }

  /**
   * Pendura o personagem (e a sombra) num nó: o Rolê Noturno 2.0 põe o jogador
   * no referencial da pista (curva, subida, loop) e usa place() em coordenadas
   * locais. null solta de volta no mundo.
   */
  attach(node: TransformNode | null) {
    this.holder.parent = node
    this.shadow.parent = node
  }

  /** Paint (mm3d-35): no ar (pose do pulo) e soco. */
  setAir(on: boolean) {
    if (this.rig) this.rig.air = on
  }

  punch() {
    this.rig?.punch()
  }

  /** Pulou (Paint): 0 parado/à frente, 1 de lado, 2 o segundo pulo. */
  jump(kind: 0 | 1 | 2) {
    this.rig?.jump(kind)
  }

  /** Fase do voo do Paint (0 saída, 0,5 alto, 1 chegando ao chão). */
  setAirPhase(p: number) {
    this.rig?.setAirPhase(p)
  }

  /** Atividade num prédio (mm3d-37b): o clipe do aparelho em laço; null = normal. */
  setPose(pose: PlacePose | null) {
    this.pose = pose
    if (this.rig) this.rig.pose = pose
  }
  private pose: PlacePose | null = null

  /** Arena de Boxe (mm3d-43): pose-base da luta (null = locomoção normal). */
  setBoxe(base: BoxeBase | null) {
    this.boxeBase = base
    if (this.rig) this.rig.boxe = base
  }
  private boxeBase: BoxeBase | null = null

  /** Luta: o voador paira (AvatarRig.fightHover). */
  setFightHover(on: boolean) {
    this.fightHover = on
    if (this.rig) this.rig.fightHover = on
  }
  private fightHover = false

  /** Caído no último quadro (queda/morte): camadas que somam rotação nos ossos devem parar. */
  get boxeHolding() {
    return !!this.rig?.holding
  }

  /** Golpe/reação/queda de uma vez, do trecho from–to do clipe, em `dur` s (ver AvatarRig.boxeAct). */
  boxeAct(clip: BoxeClip, dur: number, from = 0, to = 1, hold = false) {
    return this.rig?.boxeAct(clip, dur, from, to, hold) ?? false
  }

  hasClip(clip: string) {
    return this.rig?.hasClip(clip) ?? false
  }

  boxeClear() {
    this.rig?.boxeClear()
  }

  /** Golpe/reação tocando por cima da base (mm3d-58: os ajustes de IK só valem na base). */
  /** Ritmo de um clipe base em laço (monstro andando na guarda). */
  setClipRate(clip: BoxeClip | BoxeBase, rate: number) {
    this.rig?.setClipRate(clip, rate)
  }

  get boxeBusy() {
    return this.rig?.boxeBusy ?? false
  }

  /** Andando na guarda (mm3d-45): m/s no referencial do corpo (frente, direita). */
  setBoxeMove(fwd: number, side: number) {
    if (this.rig) this.rig.boxeMove = { fwd, side }
  }

  /** Gincana (mm3d-47): estado do corpo da prova (null = locomoção normal). */
  setGincana(p: GincanaPose | null) {
    this.gincanaPose = p
    if (this.rig) this.rig.gincana = p
  }
  private gincanaPose: GincanaPose | null = null

  /** Locomoção armada do Paint (m/s no referencial do corpo); null = normal. */
  setPaintMove(fwd: number, side: number, firing: boolean) {
    if (this.rig) this.rig.paint = { fwd, side, firing }
  }

  /** Posição de mundo de um osso, com a cadeia recalculada AGORA (depois de place). */
  bonePosition(name: string): Vector3 | null {
    const n = this.rig?.node(name)
    if (!n) return null
    const chain = []
    for (let p: TransformNode | null = n; p; p = p.parent as TransformNode | null) chain.push(p)
    for (let i = chain.length - 1; i >= 0; i--) chain[i].computeWorldMatrix(true)
    return n.getAbsolutePosition().clone()
  }

  /** Nó do esqueleto pelo nome (ex.: "mixamorig:RightHand"); null sem avatar. */
  bone(name: string) {
    return this.rig?.node(name) ?? null
  }

  /** 09/12 (head-look.ts): o corpo de agora — muda quando troca de corpo (os ossos são achados de novo). */
  get rigKey(): unknown {
    return this.rig
  }

  /**
   * 09/12 (head-look.ts): a cabeça pode virar sozinha? Só parado/andando/montado/voando; golpe, pose de
   * aparelho, luta, emote e minijogo ficam com o clipe inteiro.
   */
  get lookFree() {
    const r = this.rig
    if (!r || r.isFrozen || !this.shown || this.culled || this.parked || this.boxeBase || this.pose) return false
    return r.layer === "ground" || r.layer === "ride" || r.layer === "fly"
  }

  /** O corpo de verdade (com esqueleto) já chegou? */
  get loaded() {
    return !!this.rig
  }

  /** Guardado para reusar (monstro fora de vista no Domínio): escondido e com a animação parada. */
  private parked = false
  setParked(on: boolean) {
    this.parked = on
    this.setVisible(!on)
    this.rig?.setFrozen(on)
  }

  /** Esconde (outro andar) sem descartar. */
  setVisible(v: boolean) {
    this.shown = v
    this.syncEnabled()
  }

  private syncEnabled() {
    const on = this.shown && !this.culled
    this.holder.setEnabled(on)
    this.shadow.setEnabled(on && this.contact)
  }

  /** Liga/desliga só o disco de contato (a sombra real do perfil alto toma o lugar dele). */
  setContact(on: boolean) {
    if (this.contact === on) return
    this.contact = on
    this.syncEnabled()
  }

  /**
   * Detalhe pela distância à câmera (mm3d-19), para os OUTROS jogadores:
   * além do corte some e não anima; fora da tela fica com a pose parada (não
   * é desenhado mesmo); o nome só aparece de perto. A malha leve é trocada
   * pelo próprio Babylon (nível de LOD), na distância do perfil.
   */
  applyDistance(d: number, planes: Plane[], q: QualityProfile) {
    const culled = d > q.avatarCut
    if (culled !== this.culled) {
      this.culled = culled
      this.syncEnabled()
    }
    this.tagNear = d <= q.tagCut
    if (this.tag) this.tag.mesh.setEnabled(this.tagNear && !this.tagHidden)
    this.tickBubble()
    if (!this.rig) return
    this.rig.setLodDistance(q.avatarLod)
    this.rig.setFrozen(culled || !this.rig.inFrustum(planes))
  }

  /** 02/12: nome em cima do NPC (amarelo) — troca o texto quando o idioma muda. */
  setNpcTag(text: string | null) {
    this.tag?.dispose()
    this.tag = null
    if (!text) return
    this.tag = makeNameTag(this.scene, text, false, true)
    this.tag.mesh.parent = this.holder
    this.tag.mesh.position.y = this.height + TAG_ABOVE
    this.tag.mesh.setEnabled(this.tagNear && !this.tagHidden)
  }

  private bangY() {
    return this.height + TAG_ABOVE + (this.tag ? 0.62 : 0.45)
  }

  /** 02/12: acende/apaga o "!" amarelo de conversa nova (npc-marks.ts). */
  setMark(on: boolean) {
    if (!on && !this.bang) return
    if (!this.bang) this.bang = new NpcBang(this.scene, this.holder, this.bangY())
    this.bang.set(on)
  }

  /** Esconde o nome comum enquanto o destaque de seleção mostra o dele (player-select.ts). */
  setTagHidden(on: boolean) {
    this.tagHidden = on
    if (this.tag) this.tag.mesh.setEnabled(this.tagNear && !on)
  }

  /**
   * Fala do chat (mm3d-32) num balão sobre a cabeça. O balão continua com o
   * boneco selecionado (é fala, não nome) e segue o corte de distância do nome.
   */
  say(text: string) {
    if (this.disposed) return
    // 08/12 (máquina de animações): "/dançar", "/acenar"... = emote, sem balão. O chat já chega a quem está perto,
    // então todos veem o mesmo gesto (anim-machine.ts EMOTES).
    const em = parseEmote(text)
    if (em) {
      void this.rig?.emote(em.clip, em.loop)
      return
    }
    this.bubble ??= new SpeechBubble(this.scene, this.holder, this.height + BUBBLE_ABOVE)
    this.bubble.say(text)
    this.tickBubble()
  }

  /** Apaga o balão vencido; cena sem corte de distância (casa) chama no laço. */
  tickBubble() {
    this.bubble?.tick(this.tagNear)
  }

  /** Com balão no ar (conferência). */
  get speaking() {
    return !!this.bubble?.active()
  }

  /** Animando agora (conferência). */
  get animating() {
    return !!this.rig && !this.rig.isFrozen && this.shown && !this.culled
  }

  /** Desenhado com a malha leve por esta câmera (conferência). */
  usingLod(cam: Camera) {
    if (!this.rig || !this.shown || this.culled) return false
    return Math.hypot(this.holder.position.x - cam.globalPosition.x, this.holder.position.z - cam.globalPosition.z) > this.rig.lodDistance
  }

  /** 07/12: pés que encostaram no chão desde a última chamada (AvatarRig.takeFootfalls; sem corpo = 0). */
  takeFootfalls() {
    return this.rig?.takeFootfalls() ?? 0
  }

  animate(dt: number, move: MoveState, speed: number) {
    this.move = move
    this.speed = speed
    this.rig?.update(dt, move, speed, this.tired, this.unwell)
  }

  /** Malhas do corpo agora (vazio antes de carregar). */
  get bodyMeshes() {
    return this.rig?.root.getChildMeshes(false) ?? []
  }

  get hasAvatar() {
    return !!this.rig
  }

  /**
   * Tamanho em que o veículo vai (2026-11-21): a escala do esqueleto (classes
   * e deuses) vezes a altura de agora. A pose de pedalar é do corpo de 1,8 m.
   */
  get rideScale() {
    return (this.rig?.skeletonScale ?? 1) * this.sizer.scaling.y
  }

  private gripFn: (() => [Vector3, Vector3] | null) | null = null

  /** Mãos no guidão: punhos no mundo a cada quadro (null = solta). */
  setGrips(fn: (() => [Vector3, Vector3] | null) | null) {
    if (fn === this.gripFn) return
    this.gripFn = fn
    this.rig?.setGrips(fn)
  }

  /** Ângulo da pedivela de quem pedala (mm3d-14); 0 sem avatar. */
  get crank() {
    return this.rig?.crank ?? 0
  }

  /** Tornozelos no mundo [esquerdo, direito] (patins); null sem avatar. */
  feetWorld() {
    return this.rig?.feetWorld() ?? [null, null]
  }

  /**
   * Tornozelos no referencial do próprio personagem (x, altura, frente), do
   * último quadro desenhado — pose e referencial do MESMO quadro, então não
   * atrasa quando o personagem anda (mm3d-23: a bota dos patins ficava para
   * trás nas curvas porque a posição de mundo era do quadro anterior).
   */
  feetLocal(): (Vector3 | null)[] {
    const world = this.rig?.feetWorld()
    if (!world) return [null, null]
    const inv = this.holder.getWorldMatrix().clone().invert()
    return world.map((p) => (p ? Vector3.TransformCoordinates(p, inv) : null))
  }

  /** Tornozelo acima da sola em pé (m). */
  get ankleRest() {
    return this.rig?.ankleRest ?? 0.148
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.loadToken++
    this.unsubHeight?.()
    this.unsubHeight = null
    this.unsubIdle?.()
    this.unsubIdle = null
    this.rig?.dispose()
    this.rig = null
    this.tag?.dispose()
    this.bang?.dispose()
    this.bubble?.dispose()
    this.bubble = null
    this.shadow.dispose()
    this.holder.dispose()
  }
}

/** O personagem de quem joga: predição local + correção suave. */
export class LocalPlayer {
  readonly body: Body
  readonly char: Character
  move: MoveState = 0
  private visualFacing: number
  /** Última posição da sala ainda não comparada (walk-sync.ts). */
  private server: { x: number; z: number; facing: number } | null = null
  private readonly recon = new WalkReconciler()
  /** Relógio próprio (s) — o passado guardado anda por ele. */
  private clock = 0
  /** Pulo de desenho (02/12): a sala não sabe da altura; os outros veem pela mensagem "jump". */
  readonly hop = new Hop()

  constructor(char: Character, x: number, z: number, facing: number) {
    this.char = char
    this.body = { x, z, vx: 0, vz: 0, facing }
    this.visualFacing = facing
    char.place(x, z, facing)
  }

  get x() {
    return this.body.x
  }
  /** Rumo desenhado (rad, 0 = norte) — o mapa (mm3d-60r) mostra a seta por ele. */
  get heading() {
    return this.visualFacing
  }
  get z() {
    return this.body.z
  }

  private lastServer: { x: number; z: number } | null = null
  private staleServer: { x: number; z: number } | null = null

  teleport(x: number, z: number, facing: number) {
    Object.assign(this.body, { x, z, vx: 0, vz: 0, facing })
    this.visualFacing = facing
    // A mensagem do teleporte chega ANTES do estado novo da sala: até ele
    // chegar, a posição do servidor que o laço repassa ainda é a de antes
    // (ao descer do veículo, a do motorista, no meio do carro) — e puxava o
    // personagem de volta para dentro do carro, onde ficava preso (mm3d-24).
    this.staleServer = this.lastServer
    this.server = null
    this.recon.reset()
    this.landHop()
    this.char.place(x, z, facing)
  }

  /** Pula (só a pé, quem chama confere); false se já está no ar. */
  jump() {
    return this.hop.start()
  }

  /** Volta ao chão na hora (teleporte, montou num veículo). */
  landHop() {
    if (this.hop.air) this.char.setAir(false)
    this.hop.reset()
  }

  /** Distância entre o previsto e a sala no último estado comparado (m). */
  get serverError() {
    return this.recon.err
  }

  /** Posição confirmada pelo servidor (chega ~10×/s). Ignora a de antes do último teleporte. */
  setServer(x: number, z: number, facing = this.body.facing) {
    const old = this.staleServer
    if (old && old.x === x && old.z === z) return
    this.staleServer = null
    this.lastServer = { x, z }
    this.server = { x, z, facing }
  }

  update(
    dt: number,
    intent: Intent,
    boxes: Box2[],
    limit: number,
    speeds: { walk: number; run: number },
    shape: MotionProfile | null = null,
  ) {
    this.move = step(this.body, intent, dt, boxes, limit, speeds, shape)
    this.clock += dt
    // A sala está no NOSSO passado (atraso da rede): compara com o ponto do
    // passado mais parecido e corrige só a diferença real, aos poucos
    // (walk-sync.ts). Antes comparava com a posição de agora e puxava para
    // trás quem corria com a rede oscilando.
    if (this.server) {
      const s = this.server
      this.server = null
      this.recon.observe(this.body, s.x, s.z, s.facing)
    }
    this.recon.apply(this.body, dt)
    this.recon.record(this.body, this.clock * 1000)
    this.visualFacing = lerpAngle(this.visualFacing, this.body.facing, 1 - Math.exp(-12 * dt))
    const wasAir = this.hop.air
    this.hop.step(dt)
    airPose(this.char, this.hop.air, this.hop.vy, wasAir)
    this.char.place(this.body.x, this.body.z, this.visualFacing, this.hop.y, 0)
    this.char.animate(dt, this.move, Math.hypot(this.body.vx, this.body.vz))
  }

  dispose() {
    this.char.dispose()
  }
}

/** Outro morador: interpola o estado recebido da sala. */
export class RemotePlayer {
  /** Id do veículo em que está montado (bike, skate, patins); 0 = a pé ou no carro. */
  car = 0
  /** Nome que a sala mostra (mm3d-31: cápsula do destaque e cabeçalho do card). */
  name = ""
  x: number
  z: number
  facing: number
  private tMove: MoveState = 0
  /** B5: o estado do instante desenhado (null = a linha do tempo ainda não tem). */
  private drawMove: MoveState | null = null
  y = 0
  private lastX: number
  private lastZ: number
  private speed = 0
  // mm3d-27: linha do tempo dos estados da sala (remote-walker.ts), no lugar
  // de perseguir o último ponto (anda-e-freia a cada pacote).
  private readonly track = new RemoteWalker()
  private readonly at: WalkerPose = { x: 0, z: 0, y: 0, facing: 0 }
  /** Pulo que a sala avisou (mensagem "jump", 02/12): só desenho. */
  private readonly hop = new Hop()

  constructor(readonly char: Character, x: number, z: number, facing: number) {
    this.x = this.lastX = x
    this.z = this.lastZ = z
    this.facing = facing
    this.track.push(performance.now() / 1000, x, z, facing)
    char.place(x, z, facing)
  }

  /** A sala avisou que ele pulou. */
  jump() {
    if (!this.car) this.hop.start()
  }

  setTarget(x: number, z: number, facing: number, move: MoveState, y = 0) {
    this.tMove = move
    this.track.push(performance.now() / 1000, x, z, facing, y, move)
  }

  update(dt: number) {
    if (this.track.pose(performance.now() / 1000, this.at)) {
      this.x = this.at.x
      this.z = this.at.z
      this.y = this.at.y
      this.facing = this.at.facing
      // Lore v2 B5: o corpo é desenhado ~150 ms no passado; o clipe vinha do pacote MAIS NOVO e
      // começava a andar antes do corpo sair (e parava antes dele parar: o pé escorregava)
      if (this.at.move !== undefined && this.at.move >= 0) this.drawMove = this.at.move as MoveState
    }
    const inst = dt > 0 ? Math.hypot(this.x - this.lastX, this.z - this.lastZ) / dt : 0
    this.speed += (inst - this.speed) * (1 - Math.exp(-8 * dt))
    this.lastX = this.x
    this.lastZ = this.z
    const wasAir = this.hop.air
    this.hop.step(dt)
    airPose(this.char, this.hop.air, this.hop.vy, wasAir)
    this.char.place(this.x, this.z, this.facing, this.y + this.hop.y, this.y)
    this.char.animate(dt, this.drawMove ?? this.tMove, this.speed)
  }

  dispose() {
    this.char.dispose()
  }
}
